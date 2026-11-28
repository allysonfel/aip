"""Junta tudo: posições das pessoas → eventos de zona → regras → alertas.

Porte do `services/rule_adapter.py` do Intel Scene Understanding Service
(Apache-2.0): marca as sessões (visitou_caixa...), monta o contexto plano,
avalia as regras, executa as ações (alerta com "disparar uma vez por" e
gravidade condicional; escalar liga a análise de postura) e aplica a janela
contra repetição do alertas.yaml (o "Alert Service" da Intel).
"""

from __future__ import annotations

import itertools
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
import yaml

from ..config import RAIZ
from .comportamento import OrquestradorPostura, Recorte, ResultadoPostura
from .motor_regras import Acao, MotorRegras, carregar_arquivo_regras, montar_detalhes
from .sessoes import Evento, SessaoPessoa, Sessoes, ZonaLoja

CONFIG = RAIZ / "config" / "prevencao"


@dataclass
class Alerta:
    id: str
    tipo: str
    nome: str
    gravidade: str
    regra_id: str
    pessoa_id: int
    ts: float
    zona_id: str
    zona_nome: str
    detalhes: dict
    caixa: tuple[float, float, float, float]  # px no quadro do alerta
    entrega: list[str]
    evidencias: list[Recorte] = field(default_factory=list, repr=False)


class PrevencaoLoja:
    def __init__(self, zonas: list[ZonaLoja], com_postura: bool = True, pasta_config: Path = CONFIG) -> None:
        self.cfg_regras = carregar_arquivo_regras(pasta_config / "regras.yaml")
        self.cfg_alertas = yaml.safe_load((pasta_config / "alertas.yaml").read_text(encoding="utf-8"))["tipos"]
        ajustes = self.cfg_regras.get("ajustes") or {}
        self.motor = MotorRegras(self.cfg_regras["regras"])
        self.sessoes = Sessoes(zonas, expira_s=float(ajustes.get("sessao_expira_s", 90)))
        self.zonas = {z.id: z for z in zonas}
        marcas = self.cfg_regras.get("marcas_da_sessao") or {}
        self._marcas_zona: dict[str, list[str]] = {}
        self._marcas_externas: dict[str, list[dict]] = {}
        for nome, d in marcas.items():
            if d.get("gatilho") == "zona_visitada":
                self._marcas_zona.setdefault(d["tipo_zona"], []).append(nome)
            elif d.get("gatilho") == "externo":
                self._marcas_externas.setdefault(d["origem"], []).append({"marca": nome, **d})
        self.postura: OrquestradorPostura | None = None
        if com_postura:
            padroes = yaml.safe_load((pasta_config / "padroes.yaml").read_text(encoding="utf-8"))
            self.postura = OrquestradorPostura(padroes, int(ajustes.get("quadros_por_visita", 15)), float(ajustes.get("intervalo_captura_s", 1.0)))
        self.alertas: list[Alerta] = []
        self.resultados_postura: list[ResultadoPostura] = []
        self._ultimo_por_chave: dict[tuple, float] = {}
        self._seq = itertools.count(1)
        self.eventos_contados: dict[str, int] = {}

    # ---- entrada por quadro --------------------------------------------------
    def processar(self, ts: float, imagem: np.ndarray | None, pessoas: dict[int, tuple[tuple[float, float], tuple[float, float, float, float]]]) -> list[Alerta]:
        novos: list[Alerta] = []
        for ev in self.sessoes.atualizar(ts, pessoas):
            self.eventos_contados[ev.tipo] = self.eventos_contados.get(ev.tipo, 0) + 1
            novos += self._evento(ev)
        if self.postura is not None and imagem is not None:
            caixas = {pid: c for pid, (_, c) in pessoas.items()}
            for r in self.postura.observar(ts, imagem, caixas):
                self.resultados_postura.append(r)
                novos += self._resultado_postura(r)
        return novos

    # ---- eventos -------------------------------------------------------------
    def _evento(self, ev: Evento) -> list[Alerta]:
        if ev.tipo == "pessoa_perdida":
            if self.postura:
                self.postura.parar_todos(ev.pessoa_id)
            return []
        s = self.sessoes.sessoes.get(ev.pessoa_id)
        if s is None or ev.zona is None:
            return []
        if ev.tipo == "entrada_zona":
            for marca in self._marcas_zona.get(ev.zona.tipo, []):
                s.marcas[marca] = True
        elif ev.tipo == "saida_zona" and self.postura:
            self.postura.parar(ev.pessoa_id, ev.zona.id)
        ctx = self._contexto(s, ev.zona, ev.ts, permanencia_s=ev.permanencia_s)
        return self._executar(self.motor.avaliar(ev.tipo, ev.zona.tipo, ctx), s, ev.zona, ev.ts, ctx)

    def _resultado_postura(self, r: ResultadoPostura) -> list[Alerta]:
        s = self.sessoes.sessoes.get(r.pessoa_id)
        zona = self.zonas.get(r.zona_id)
        if s is None or zona is None:
            return []
        for m in self._marcas_externas.get("analise_postura", []):
            if getattr(r, m.get("campo", "status"), None) == m.get("valor"):
                s.marcas[m["marca"]] = True
        ctx = self._contexto(s, zona, r.ts)
        ctx.update(postura_status=r.status, postura_confianca=round(r.confianca, 2), postura_mensagem=r.mensagem, postura_quadros=r.quadros)
        alertas = self._executar(self.motor.avaliar("resultado_postura", zona.tipo, ctx), s, zona, r.ts, ctx)
        for a in alertas:
            a.evidencias = list(r.evidencias)
        return alertas

    @staticmethod
    def _contexto(s: SessaoPessoa, zona: ZonaLoja, ts: float, permanencia_s: float = 0.0) -> dict:
        ctx = {
            "pessoa_id": s.pessoa_id,
            "zona_id": zona.id,
            "zona_nome": zona.nome,
            "tipo_zona": zona.tipo,
            "visitas_por_zona": dict(s.visitas_por_zona),
            "visitas": s.visitas_por_zona.get(zona.id, 0),
            "permanencia_s": round(permanencia_s, 1),
            "tempo_na_loja_s": round(ts - s.primeiro_ts, 1),
        }
        for marca in ("visitou_alto_valor", "visitou_caixa", "visitou_saida", "ocultacao_suspeita"):
            ctx[marca] = s.marcas.get(marca, False)
        ctx.update(s.marcas)
        return ctx

    # ---- ações ---------------------------------------------------------------
    def _executar(self, acoes: list[Acao], s: SessaoPessoa, zona: ZonaLoja, ts: float, ctx: dict) -> list[Alerta]:
        saida = []
        for a in acoes:
            if a.tipo == "alerta":
                al = self._alerta(a, s, zona, ts, ctx)
                if al:
                    saida.append(al)
            elif a.tipo == "escalar" and a.params.get("servico") == "analise_postura" and self.postura and self.motor.ligada(a.regra_id):
                self.postura.iniciar(s.pessoa_id, zona.id, ts)
        return saida

    def _alerta(self, a: Acao, s: SessaoPessoa, zona: ZonaLoja, ts: float, ctx: dict) -> Alerta | None:
        tipo = a.params["tipo_alerta"]
        gravidade = a.params.get("gravidade", "AVISO")
        if a.params.get("gravidade_se") and s.marcas.get(a.params["gravidade_se"]):
            gravidade = a.params.get("gravidade_quando_verdadeiro", gravidade)
        escopo = {"zona": zona.id, "sessao": "*"}.get(a.params.get("disparar_uma_vez_por", "nunca"))
        if escopo is not None and s.ja_alertou(tipo, escopo):
            return None
        cfg = self.cfg_alertas.get(tipo, {})
        janela = float(cfg.get("janela_s", 0))
        chave = (tipo, s.pessoa_id, zona.id)
        if janela and ts - self._ultimo_por_chave.get(chave, float("-inf")) < janela:
            return None
        if escopo is not None:
            s.marcar_alerta(tipo, escopo)
        self._ultimo_por_chave[chave] = ts
        al = Alerta(
            id=f"A{next(self._seq):04d}", tipo=tipo, nome=cfg.get("nome", tipo), gravidade=gravidade, regra_id=a.regra_id,
            pessoa_id=s.pessoa_id, ts=round(ts, 2), zona_id=zona.id, zona_nome=zona.nome,
            detalhes=montar_detalhes(a.params, ctx), caixa=s.caixa, entrega=list(cfg.get("entrega", ["painel"])),
        )
        self.alertas.append(al)
        return al
