"""Zonas da loja, sessão de cada pessoa e eventos de entrada/saída/permanência.

Equivale ao que o Intel SceneScape (eventos de região) + o `models/session.py`
do Scene Understanding Service fazem: cada pessoa rastreada vira uma sessão
anônima (sem rosto, sem nome) com as zonas por onde passou, quantas vezes
entrou em cada uma e as marcas que as regras usam (visitou_caixa etc.).

Diferença de implementação: a Intel recebe os eventos prontos do SceneScape.
Aqui geramos a partir das caixas do nosso rastreador (pé da pessoa dentro do
polígono), com histerese para o pé tremendo na borda não virar várias
entradas (o que inflaria "visitas repetidas").
"""

from __future__ import annotations

from dataclasses import dataclass, field

import cv2
import numpy as np

TIPOS_ZONA = ("ALTO_VALOR", "CAIXA", "SAIDA", "RESTRITA")

# Histerese: entrada vale depois de N amostras seguidas dentro; saída depois
# de ficar este tempo seguido fora (sumir da imagem não conta como saída).
ENTRADA_AMOSTRAS = 2
SAIDA_CONFIRMA_S = 1.0


@dataclass
class ZonaLoja:
    id: str
    nome: str
    tipo: str
    poligono: list[tuple[float, float]]  # normalizado 0-1 sobre a imagem

    def __post_init__(self) -> None:
        if self.tipo not in TIPOS_ZONA:
            raise ValueError(f"tipo de zona inválido: {self.tipo}")
        self._pts = np.array(self.poligono, dtype=np.float32)

    def contem(self, ponto: tuple[float, float]) -> bool:
        return cv2.pointPolygonTest(self._pts, (float(ponto[0]), float(ponto[1])), False) >= 0


@dataclass
class Evento:
    tipo: str  # entrada_zona | saida_zona | permanencia_zona | pessoa_perdida
    pessoa_id: int
    ts: float
    zona: ZonaLoja | None = None
    permanencia_s: float = 0.0


@dataclass
class SessaoPessoa:
    pessoa_id: int
    primeiro_ts: float
    ultimo_ts: float
    pe: tuple[float, float] = (0.0, 0.0)  # normalizado
    caixa: tuple[float, float, float, float] = (0.0, 0.0, 0.0, 0.0)  # px
    zonas_atuais: dict[str, float] = field(default_factory=dict)  # zona -> instante de entrada
    visitas_por_zona: dict[str, int] = field(default_factory=dict)
    marcas: dict[str, bool] = field(default_factory=dict)
    # tipo de alerta -> escopos em que já disparou ("*" = sessão, id da zona = zona)
    alertas: dict[str, set[str]] = field(default_factory=dict)
    caminho: list[tuple[float, float, float]] = field(default_factory=list)  # (ts, x, y)

    def entrar(self, zona_id: str, ts: float) -> None:
        self.zonas_atuais[zona_id] = ts
        self.visitas_por_zona[zona_id] = self.visitas_por_zona.get(zona_id, 0) + 1
        # Cada visita pode ser analisada e alertada de novo (como na Intel).
        for escopos in self.alertas.values():
            escopos.discard(zona_id)

    def sair(self, zona_id: str) -> float | None:
        return self.zonas_atuais.pop(zona_id, None)

    def ja_alertou(self, tipo: str, escopo: str) -> bool:
        return escopo in self.alertas.get(tipo, set())

    def marcar_alerta(self, tipo: str, escopo: str) -> None:
        self.alertas.setdefault(tipo, set()).add(escopo)


class Sessoes:
    """Mantém as sessões e transforma posições em eventos de zona."""

    def __init__(self, zonas: list[ZonaLoja], expira_s: float = 90.0) -> None:
        self.zonas = {z.id: z for z in zonas}
        self.expira_s = expira_s
        self.sessoes: dict[int, SessaoPessoa] = {}
        self._dentro_seguidas: dict[tuple[int, str], int] = {}
        self._fora_desde: dict[tuple[int, str], float] = {}

    def atualizar(self, ts: float, pessoas: dict[int, tuple[tuple[float, float], tuple[float, float, float, float]]]) -> list[Evento]:
        """`pessoas`: id estável -> (pé normalizado, caixa em px)."""
        eventos: list[Evento] = []
        for pid, (pe, caixa) in pessoas.items():
            s = self.sessoes.get(pid)
            if s is None:
                s = self.sessoes[pid] = SessaoPessoa(pid, ts, ts)
            s.ultimo_ts, s.pe, s.caixa = ts, pe, caixa
            s.caminho.append((round(ts, 2), round(pe[0], 4), round(pe[1], 4)))
            for z in self.zonas.values():
                chave = (pid, z.id)
                if z.contem(pe):
                    self._fora_desde.pop(chave, None)
                    if z.id in s.zonas_atuais:
                        eventos.append(Evento("permanencia_zona", pid, ts, z, ts - s.zonas_atuais[z.id]))
                        continue
                    n = self._dentro_seguidas.get(chave, 0) + 1
                    self._dentro_seguidas[chave] = n
                    if n >= ENTRADA_AMOSTRAS:
                        s.entrar(z.id, ts)
                        eventos.append(Evento("entrada_zona", pid, ts, z))
                else:
                    self._dentro_seguidas.pop(chave, None)
                    if z.id in s.zonas_atuais:
                        inicio = self._fora_desde.setdefault(chave, ts)
                        if ts - inicio >= SAIDA_CONFIRMA_S:
                            entrada = s.sair(z.id)
                            self._fora_desde.pop(chave, None)
                            eventos.append(Evento("saida_zona", pid, ts, z, ts - (entrada or ts)))

        for pid in [p for p, s in self.sessoes.items() if ts - s.ultimo_ts > self.expira_s]:
            s = self.sessoes.pop(pid)
            for zid in list(s.zonas_atuais):
                entrada = s.sair(zid)
                eventos.append(Evento("saida_zona", pid, ts, self.zonas[zid], ts - (entrada or ts)))
            eventos.append(Evento("pessoa_perdida", pid, ts))
            for chave in [c for c in self._dentro_seguidas if c[0] == pid]:
                self._dentro_seguidas.pop(chave)
            for chave in [c for c in self._fora_desde if c[0] == pid]:
                self._fora_desde.pop(chave)
        return eventos
