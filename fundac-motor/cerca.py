"""Cerca digital: só uma conta sobre a posição que a IA já calcula.

Regras (etapa 2):
  - Conta como dentro quando os PÉS da pessoa (ou a base do veículo) estão na área:
    o ponto do meio da borda de baixo da caixa. Cabeça ou braço por cima não contam.
  - Um alerta por pessoa em cada entrada. Enquanto ela continua dentro, o mesmo alerta é atualizado.
  - A IA perdeu a pessoa por até 3 s e achou de novo perto do mesmo lugar: mesma entrada.
  - Borda: para entrar, os pés precisam estar dentro; para sair, precisam ficar fora além de
    uma pequena tolerância (proporcional ao tamanho da pessoa) por 1 s. Quem volta em até 8 s
    reabre a mesma entrada, sem alerta novo. Assim quem fica parado na borda não gera entra-e-sai.
  - Só conta no horário ativo (horário de Recife, inclusive virando a noite). Quem já estava
    dentro quando o horário começa passa a contar nesse momento e também gera alerta.
  - Tempo mínimo dentro (padrão 2 s) antes do alerta.
  - zerar(): quando o vídeo de teste recomeça, tudo é esquecido (o corte não vira alerta).
"""

from __future__ import annotations

import datetime as dt
import math
from dataclasses import dataclass, field
from zoneinfo import ZoneInfo

import cv2
import numpy as np

FUSO = ZoneInfo("America/Recife")
PERDA_MAX_S = 3.0      # sumiu da IA por até 3 s: ainda é a mesma entrada
SAIDA_S = 1.0          # fora (além da tolerância) por 1 s = saiu
REABRIR_S = 8.0        # voltou para a área em até 8 s: mesma entrada
ATUALIZAR_S = 5.0      # atualiza o alerta aberto a cada 5 s
TOLERANCIA = 0.10      # tolerância da borda: 10% da altura da caixa (mínimo 3 px)
VERMELHO_S = 0.6       # a área fica vermelha até 0,6 s depois do último pé dentro
VEICULOS = {2, 3, 4, 6, 8}
BORDA_BAIXO = 0.985    # caixa encostada na borda de baixo = pés fora da imagem (não conta)


def alvo_ok(alvo: str, classe: int) -> bool:
    return alvo == "ambos" or (alvo == "pessoa" and classe == 1) or (alvo == "veiculo" and classe in VEICULOS)


def no_horario(a: dict, ts: float) -> bool:
    """Dias (0 = domingo) e faixa de horário no fuso de Recife. Faixa que vira a noite
    (ex.: 22:00 às 05:00) vale da noite até a manhã seguinte; a manhã conta para o dia em que começou."""
    agora = dt.datetime.fromtimestamp(ts, FUSO)
    ini, fim = a.get("inicio"), a.get("fim")
    dias = a.get("dias") or [0, 1, 2, 3, 4, 5, 6]
    dia = (agora.weekday() + 1) % 7
    if ini is None or fim is None or ini == fim:
        return dia in dias
    t = agora.time()
    if ini < fim:
        return dia in dias and ini <= t < fim
    if t >= ini:
        return dia in dias
    if t < fim:
        return ((dia - 1) % 7) in dias  # madrugada: pertence à noite anterior
    return False


@dataclass
class Entrada:
    area_id: int
    tid: int
    classe: int
    inicio: float                  # primeiro quadro com os pés dentro (no horário)
    video_s: float | None          # posição no vídeo de teste quando entrou
    ultimo_dentro: float
    ultimo_visto: float
    pe: tuple[float, float]
    altura: float
    caixa: tuple[float, float, float, float]
    confianca: float = 0.0
    fora_desde: float | None = None
    alertada: bool = False
    alerta_id: int | None = None   # preenchido quando o banco grava
    ultima_atualizacao: float = 0.0
    fechada_em: float | None = None
    tempo_dentro: float = 0.0      # tempo com os pés DE FATO dentro (a tolerância da borda não conta)
    ultimo_passo: float | None = None
    extra: dict = field(default_factory=dict)

    @property
    def duracao(self) -> float:
        return max(0.0, self.ultimo_dentro - self.inicio)


@dataclass
class Evento:
    tipo: str          # "novo" | "atualizar" | "fim"
    area: dict
    entrada: Entrada


class CercaCamera:
    def __init__(self) -> None:
        self.abertas: dict[int, list[Entrada]] = {}
        self.recentes: dict[int, list[Entrada]] = {}
        self.assinatura: dict[int, tuple] = {}
        self.tids_vistos: set[int] = set()

    def zerar(self) -> list[Evento]:
        """Esquece todas as entradas (vídeo recomeçou, câmera reconectou, área mudou)."""
        eventos = [Evento("fim", e.extra["area"], e) for lst in self.abertas.values() for e in lst if e.alertada]
        self.abertas.clear()
        self.recentes.clear()
        self.tids_vistos.clear()
        return eventos

    def _fechar(self, aid: int, e: Entrada, ts: float, eventos: list[Evento], area: dict) -> None:
        e.fechada_em = ts
        if e.alertada:
            eventos.append(Evento("fim", area, e))
        self.recentes.setdefault(aid, []).append(e)

    def passo(self, areas: list[dict], dets: list[tuple], w: int, h: int, ts: float, video_s: float | None) -> tuple[list[Evento], dict[int, str], set[int]]:
        """dets: (tid, classe, x1, y1, x2, y2, confiança). Devolve eventos, estado de cada área
        ('normal' | 'dentro' | 'inativa') e os índices das detecções com os pés dentro de área ativa."""
        eventos: list[Evento] = []
        estados: dict[int, str] = {}
        dentro_idx: set[int] = set()
        ids_atuais = {d[0] for d in dets}
        novos = ids_atuais - self.tids_vistos   # números que a IA acabou de criar neste quadro
        self.tids_vistos |= ids_atuais
        if len(self.tids_vistos) > 20000:
            self.tids_vistos = set(ids_atuais)
        vivas = set()
        for a in areas:
            aid = a["id"]
            vivas.add(aid)
            assin = (tuple(map(tuple, a["poligono"])), a["alvo"], float(a.get("tempo_min") or 2))
            if self.assinatura.get(aid) != assin:  # área nova ou redesenhada: começa do zero
                for e in self.abertas.pop(aid, []):
                    if e.alertada:
                        eventos.append(Evento("fim", a, e))
                self.recentes.pop(aid, None)
                self.assinatura[aid] = assin
            abertas = self.abertas.setdefault(aid, [])
            if not a.get("ativa", True) or not no_horario(a, ts):
                for e in abertas:
                    self._fechar(aid, e, ts, eventos, a)
                abertas.clear()
                self.recentes.pop(aid, None)
                estados[aid] = "inativa"
                continue
            pts = np.array(a["poligono"], np.float32) * np.array([w, h], np.float32)
            minimo = float(a.get("tempo_min") or 2.0)
            por_tid = {e.tid: e for e in abertas}
            recentes = [e for e in self.recentes.get(aid, []) if ts - e.fechada_em <= REABRIR_S]  # type: ignore[operator]
            self.recentes[aid] = recentes
            for i, (tid, classe, x1, y1, x2, y2, conf) in enumerate(dets):
                if not alvo_ok(a["alvo"], classe):
                    continue
                if y2 >= h * BORDA_BAIXO:  # cortado na borda de baixo: os pés não aparecem
                    continue
                pe = ((x1 + x2) / 2.0, float(y2))
                alt = max(1.0, float(y2 - y1))
                tol = max(3.0, TOLERANCIA * alt)
                d = cv2.pointPolygonTest(pts, pe, True)
                e = por_tid.get(tid)
                if e is None:
                    if d < 0:
                        continue
                    e = self._religar(abertas, recentes, tid, classe, ids_atuais, pe, alt, ts) if tid in novos else None
                    if e is None:
                        e = Entrada(aid, tid, classe, ts, video_s, ts, ts, pe, alt, (x1, y1, x2, y2), conf)
                        e.extra["area"] = a
                        abertas.append(e)
                    elif e.fechada_em is not None:  # voltou logo: reabre a mesma entrada
                        recentes.remove(e)
                        e.fechada_em = None
                        e.tid = tid
                        if not e.alertada:  # ainda não tinha alerta: o tempo mínimo recomeça
                            e.inicio, e.video_s, e.tempo_dentro, e.ultimo_passo = ts, video_s, 0.0, None
                        abertas.append(e)
                    else:
                        e.tid = tid
                    por_tid[tid] = e
                passo = min(0.6, ts - e.ultimo_passo) if e.ultimo_passo is not None else 0.0
                e.ultimo_passo = ts
                e.ultimo_visto, e.pe, e.altura, e.caixa, e.confianca = ts, pe, alt, (x1, y1, x2, y2), conf
                e.extra["area"] = a
                e.extra["dentro_de_fato"] = d >= 0
                if d >= 0:
                    e.tempo_dentro += passo
                if d >= -tol:
                    e.ultimo_dentro = ts
                    e.fora_desde = None
                    dentro_idx.add(i)
                elif e.fora_desde is None:
                    e.fora_desde = ts
            for e in list(abertas):
                if ts - e.ultimo_visto > PERDA_MAX_S or (e.fora_desde is not None and ts - e.fora_desde >= SAIDA_S):
                    abertas.remove(e)
                    self._fechar(aid, e, ts, eventos, a)
                elif not e.alertada and e.ultimo_visto == ts and e.extra.get("dentro_de_fato") and e.tempo_dentro >= minimo - 1e-3:
                    e.alertada = True
                    e.ultima_atualizacao = ts
                    eventos.append(Evento("novo", a, e))
                elif e.alertada and ts - e.ultima_atualizacao >= ATUALIZAR_S:
                    e.ultima_atualizacao = ts
                    eventos.append(Evento("atualizar", a, e))
            estados[aid] = "dentro" if any(ts - e.ultimo_dentro <= VERMELHO_S for e in abertas) else "normal"
        for aid in list(self.abertas):
            if aid not in vivas:  # área apagada
                for e in self.abertas.pop(aid):
                    if e.alertada:
                        eventos.append(Evento("fim", e.extra["area"], e))
                self.recentes.pop(aid, None)
                self.assinatura.pop(aid, None)
        return eventos, estados, dentro_idx

    @staticmethod
    def _religar(abertas: list[Entrada], recentes: list[Entrada], tid: int, classe: int, ids_atuais: set[int], pe, alt: float, ts: float) -> Entrada | None:
        """A IA trocou o número da pessoa (perdeu e achou de novo): procura uma entrada desta área
        cujo número sumiu há até 3 s, perto do mesmo lugar."""
        melhor, melhor_d = None, math.inf
        for e in abertas + recentes:
            if e.tid in ids_atuais and e.tid != tid:
                continue  # o número antigo ainda está na cena: é outra pessoa
            if (e.classe == 1) != (classe == 1) or not (0.7 <= alt / max(1.0, e.altura) <= 1.45):
                continue  # pessoa x veículo, ou tamanho muito diferente
            sumiu = ts - e.ultimo_visto
            if sumiu > (PERDA_MAX_S if e.fechada_em is None else REABRIR_S):
                continue
            # "mesmo lugar": até meia altura da pessoa (um pouco mais se ficou sumida mais tempo)
            limite = (0.4 + min(0.3, 0.1 * sumiu)) * max(alt, e.altura) if e.tid != tid else 1e9
            d = math.dist(pe, e.pe)
            if d <= limite and d < melhor_d:
                melhor, melhor_d = e, d
        return melhor
