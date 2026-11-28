"""Avaliador de regras declarativas (regras.yaml).

Porte do `rule_engine/` do Intel Scene Understanding Service
(github.com/open-edge-platform/edge-ai-libraries, Apache-2.0): mesma
semântica (gatilho por evento + tipo de zona, condições E sobre um
dicionário plano, ações devolvidas para quem chamou executar), com os nomes
em português. Não conhece sessão, câmera nem alerta: só avalia.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml

_OPS = {
    "igual": lambda a, b: a == b,
    "diferente": lambda a, b: a != b,
    "maior": lambda a, b: a is not None and a > b,
    "maior_igual": lambda a, b: a is not None and a >= b,
    "menor": lambda a, b: a is not None and a < b,
    "menor_igual": lambda a, b: a is not None and a <= b,
}
_COLCHETE = re.compile(r"^(\w+)\[(\w+)\]$")
_VARIAVEL = re.compile(r"^\$\{(\w+)(?::([^}]*))?\}$")


@dataclass
class Acao:
    tipo: str  # "alerta" ou "escalar"
    params: dict[str, Any] = field(default_factory=dict)
    regra_id: str = ""


def _numero_ou_texto(v: str) -> Any:
    for conv in (int, float):
        try:
            return conv(v)
        except ValueError:
            pass
    return {"true": True, "false": False}.get(v.lower(), v)


def _resolver_variaveis(no: Any, variaveis: dict[str, Any]) -> Any:
    """Troca "${nome:padrão}" pelo valor da variável (ou o padrão)."""
    if isinstance(no, dict):
        return {k: _resolver_variaveis(v, variaveis) for k, v in no.items()}
    if isinstance(no, list):
        return [_resolver_variaveis(v, variaveis) for v in no]
    if isinstance(no, str):
        m = _VARIAVEL.match(no.strip())
        if m:
            nome, padrao = m.groups()
            if nome in variaveis:
                return variaveis[nome]
            if padrao is not None:
                return _numero_ou_texto(padrao)
            raise ValueError(f"variável sem valor nem padrão: {nome}")
    return no


def carregar_arquivo_regras(caminho: Path) -> dict[str, Any]:
    """Lê o regras.yaml inteiro, com as variáveis já resolvidas nas regras."""
    dados = yaml.safe_load(caminho.read_text(encoding="utf-8")) or {}
    variaveis = dados.get("variaveis") or {}
    dados["regras"] = _resolver_variaveis(dados.get("regras") or [], variaveis)
    for r in dados["regras"]:
        if "id" not in r or "gatilho" not in r:
            raise ValueError(f"regra sem id ou gatilho: {r}")
    return dados


class MotorRegras:
    def __init__(self, regras: list[dict]) -> None:
        self._regras = regras

    @property
    def regras(self) -> list[dict]:
        return list(self._regras)

    def regra(self, regra_id: str) -> dict | None:
        return next((dict(r) for r in self._regras if r["id"] == regra_id), None)

    def ligada(self, regra_id: str) -> bool:
        r = self.regra(regra_id)
        return r is not None and r.get("ligada", True)

    def avaliar(self, evento: str, tipo_zona: str, contexto: dict[str, Any]) -> list[Acao]:
        acoes: list[Acao] = []
        for regra in self._regras:
            if not regra.get("ligada", True):
                continue
            g = regra.get("gatilho", {})
            if g.get("evento") != evento:
                continue
            if g.get("tipo_zona") and g["tipo_zona"] != tipo_zona:
                continue
            if all(self._condicao(c, contexto) for c in regra.get("condicoes") or []):
                for a in regra.get("acoes") or []:
                    acoes.append(Acao(tipo=a["tipo"], params=dict(a.get("params") or {}), regra_id=regra["id"]))
        return acoes

    @staticmethod
    def _condicao(cond: dict, ctx: dict[str, Any]) -> bool:
        op = _OPS.get(cond["op"])
        return op is not None and op(MotorRegras._campo(cond["campo"], ctx), cond["valor"])

    @staticmethod
    def _campo(expr: str, ctx: dict[str, Any]) -> Any:
        """"visitou_caixa" → ctx["visitou_caixa"];
        "visitas_por_zona[zona_id]" → ctx["visitas_por_zona"][ctx["zona_id"]]."""
        m = _COLCHETE.match(expr)
        if m:
            colecao, indice = ctx.get(m.group(1)), ctx.get(m.group(2))
            if isinstance(colecao, dict) and indice is not None:
                return colecao.get(indice, 0)
            return None
        return ctx.get(expr)


def montar_detalhes(params: dict, ctx: dict) -> dict:
    """Bloco `detalhes:` da ação: "$ctx.x" vem do contexto, "$param.x" dos
    parâmetros da ação, o resto é literal (igual ao _build_details da Intel)."""
    saida = {}
    for k, v in (params.get("detalhes") or {}).items():
        if isinstance(v, str) and v.startswith("$ctx."):
            saida[k] = ctx.get(v[5:])
        elif isinstance(v, str) and v.startswith("$param."):
            saida[k] = params.get(v[7:])
        else:
            saida[k] = v
    return saida
