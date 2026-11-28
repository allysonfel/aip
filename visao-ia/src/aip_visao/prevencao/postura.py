"""Pontos do corpo (postura) e avaliação dos padrões do padroes.yaml.

- Extrator: ViTPose base (usyd-community/vitpose-base-simple, Apache-2.0,
  pelo `transformers`), 17 pontos no formato COCO, ~130 ms por pessoa em CPU.
  A Intel usa YOLO pose; o ViTPose dá os mesmos 17 pontos COCO e tem licença
  livre para uso comercial (o YOLO pose da Ultralytics é AGPL).
- Avaliador: porte do `pose_rule_engine.py` do Intel Behavioral Analysis
  (Apache-2.0): relações entre pontos (perto, dobrado...), distância dividida
  pelo tamanho do tronco, fases ordenadas com divisão deslizante, por lado.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Any

import numpy as np

PONTOS: dict[str, int] = {
    "nariz": 0, "olho_esquerdo": 1, "olho_direito": 2, "orelha_esquerda": 3, "orelha_direita": 4,
    "ombro_esquerdo": 5, "ombro_direito": 6, "cotovelo_esquerdo": 7, "cotovelo_direito": 8,
    "punho_esquerdo": 9, "punho_direito": 10, "quadril_esquerdo": 11, "quadril_direito": 12,
    "joelho_esquerdo": 13, "joelho_direito": 14, "tornozelo_esquerdo": 15, "tornozelo_direito": 16,
}
# Nomes curtos que viram "_esquerdo"/"_direito" quando o padrão é por_lado.
EXPANSIVEIS = {"punho": "o", "cotovelo": "o", "ombro": "o", "quadril": "o", "joelho": "o", "tornozelo": "o", "olho": "o", "orelha": "a"}


def _meio(a, b):
    return ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)


def _xy(kps: np.ndarray, nome: str) -> tuple[float, float]:
    i = PONTOS[nome]
    return float(kps[i][0]), float(kps[i][1])


VIRTUAIS: dict[str, tuple[Any, list[str]]] = {
    "centro_cintura": (lambda k: _meio(_xy(k, "quadril_esquerdo"), _xy(k, "quadril_direito")), ["quadril_esquerdo", "quadril_direito"]),
    "centro_peito": (lambda k: _meio(_xy(k, "ombro_esquerdo"), _xy(k, "ombro_direito")), ["ombro_esquerdo", "ombro_direito"]),
    "centro_tronco": (
        lambda k: _meio(_meio(_xy(k, "ombro_esquerdo"), _xy(k, "ombro_direito")), _meio(_xy(k, "quadril_esquerdo"), _xy(k, "quadril_direito"))),
        ["ombro_esquerdo", "ombro_direito", "quadril_esquerdo", "quadril_direito"],
    ),
    "centro_cabeca": (lambda k: _meio(_xy(k, "orelha_esquerda"), _xy(k, "orelha_direita")), ["orelha_esquerda", "orelha_direita"]),
}


@dataclass
class Pose:
    pontos: np.ndarray  # (17, 2) em px
    confiancas: np.ndarray  # (17,)


@dataclass
class ResultadoPadrao:
    bateu: bool
    confianca: float
    descricao: str
    quadros_chave: list[int] = field(default_factory=list)


class ExtratorPostura:
    MODELO = "usyd-community/vitpose-base-simple"

    def __init__(self) -> None:
        import torch
        from transformers import AutoProcessor, VitPoseForPoseEstimation

        self._torch = torch
        self.proc = AutoProcessor.from_pretrained(self.MODELO)
        self.modelo = VitPoseForPoseEstimation.from_pretrained(self.MODELO).eval()

    def poses(self, imagem_rgb: np.ndarray, caixas_xyxy: list[tuple[float, float, float, float]]) -> list[Pose]:
        if not caixas_xyxy:
            return []
        coco = [[x1, y1, x2 - x1, y2 - y1] for x1, y1, x2, y2 in caixas_xyxy]
        with self._torch.inference_mode():
            entrada = self.proc(imagem_rgb, boxes=[coco], return_tensors="pt")
            saida = self.modelo(**entrada)
        res = self.proc.post_process_pose_estimation(saida, boxes=[coco])[0]
        return [Pose(r["keypoints"].numpy(), r["scores"].numpy()) for r in res]


class AvaliadorPadroes:
    def __init__(self, confianca_minima: float = 0.5) -> None:
        self.conf_min = confianca_minima

    # ---- API ---------------------------------------------------------------
    def avaliar(self, poses: list[Pose], padrao: dict) -> ResultadoPadrao:
        cfg = padrao.get("postura", {})
        fases = cfg.get("fases") or []
        self.conf_min = cfg.get("confianca_minima_ponto", self.conf_min)
        if not fases:
            return ResultadoPadrao(False, 0.0, "padrão sem fases")
        minimo = min(f.get("min_quadros", 1) for f in fases)
        if len(poses) < minimo:
            return ResultadoPadrao(False, 0.0, f"quadros insuficientes: {len(poses)}/{minimo}")
        lados = ("esquerdo", "direito") if cfg.get("por_lado") else (None,)
        for lado in lados:
            r = self._por_lado(poses, fases, cfg.get("janela"), lado)
            if r.bateu:
                if lado:
                    r.descricao = f"[{'braço esquerdo' if lado == 'esquerdo' else 'braço direito'}] {r.descricao}"
                return r
        return ResultadoPadrao(False, 0.0, "padrão não encontrado (os dois lados testados)")

    # ---- fases ---------------------------------------------------------------
    def _por_lado(self, poses, fases, janela, lado) -> ResultadoPadrao:
        marcas = [[self._quadro(p, poses[i - 1] if i else None, f, lado) for i, p in enumerate(poses)] for f in fases]
        n = len(poses)
        minimos = [f.get("min_quadros", 1) for f in fases]
        if janela:
            return self._janela(marcas, minimos, janela, n)
        melhor: tuple[float, list[int]] | None = None

        def buscar(i: int, inicio: int, contagens: list[int], chaves: list[int]) -> None:
            nonlocal melhor
            if i == len(fases) - 1:
                c = sum(marcas[i][inicio:])
                if c >= minimos[i]:
                    conf = (sum(contagens) + c) / n
                    if melhor is None or conf > melhor[0]:
                        melhor = (conf, chaves + [j for j in range(inicio, n) if marcas[i][j]])
                return
            resto = sum(minimos[i + 1:])
            for fim in range(inicio + minimos[i], n - resto + 1):
                c = sum(marcas[i][inicio:fim])
                if c >= minimos[i]:
                    buscar(i + 1, fim, contagens + [c], chaves + [j for j in range(inicio, fim) if marcas[i][j]])

        buscar(0, 0, [], [])
        if melhor is None:
            cont = ", ".join(f"{f.get('nome')}: {sum(m)}/{len(m)}" for f, m in zip(fases, marcas))
            return ResultadoPadrao(False, 0.0, f"não bateu ({cont})")
        cont = ", ".join(f"{f.get('nome')}: {sum(m)} de {n} quadros" for f, m in zip(fases, marcas))
        return ResultadoPadrao(True, min(1.0, melhor[0]), cont, melhor[1])

    def _janela(self, marcas, minimos, janela, n) -> ResultadoPadrao:
        if janela > n:
            return ResultadoPadrao(False, 0.0, f"janela {janela} maior que {n} quadros")
        melhor, inicio_melhor = 0, -1
        for ini in range(n - janela + 1):
            cs = [sum(m[ini:ini + janela]) for m in marcas]
            if all(c >= mn for c, mn in zip(cs, minimos)) and sum(cs) > melhor:
                melhor, inicio_melhor = sum(cs), ini
        if inicio_melhor < 0:
            return ResultadoPadrao(False, 0.0, "não bateu em nenhuma janela")
        chaves = sorted({j for m in marcas for j in range(inicio_melhor, inicio_melhor + janela) if m[j]})
        return ResultadoPadrao(True, min(1.0, melhor / janela), f"janela {inicio_melhor}-{inicio_melhor + janela}", chaves)

    def _quadro(self, pose: Pose, anterior: Pose | None, fase: dict, lado) -> bool:
        conds = fase.get("condicoes") or []
        if not conds:
            return True
        res = [self._condicao(pose, anterior, c, lado) for c in conds]
        return any(res) if fase.get("modo") == "qualquer" else all(res)

    # ---- relações ------------------------------------------------------------
    def _condicao(self, pose, anterior, c, lado) -> bool:
        rel = c.get("relacao", "")
        neg = rel.startswith("nao_")
        if neg:
            rel = rel[4:]
        r = self._relacao(pose, anterior, c, rel, lado)
        return (not r) if neg else r

    def _relacao(self, pose, anterior, c, rel, lado) -> bool:
        sujeito = self._expandir(c.get("sujeito", ""), lado)
        ref = c.get("referencia", "")
        if rel in ("acima", "abaixo", "esquerda_de", "direita_de"):
            a, b = self._ponto(pose, sujeito), self._ponto(pose, self._expandir(ref, lado))
            if a is None or b is None:
                return False
            return {"acima": a[1] < b[1], "abaixo": a[1] > b[1], "esquerda_de": a[0] < b[0], "direita_de": a[0] > b[0]}[rel]
        if rel in ("perto", "longe"):
            a, b = self._ponto(pose, sujeito), self._ponto(pose, self._expandir(ref, lado))
            tronco = self._tronco(pose)
            if a is None or b is None or tronco < 1e-4:
                return False
            d = math.hypot(a[0] - b[0], a[1] - b[1]) / tronco
            limite = c.get("limite", 0.6)
            return d < limite if rel == "perto" else d >= limite
        if rel in ("rapido", "parado"):
            if anterior is None:
                return rel == "parado"
            a, b = self._ponto(pose, sujeito), self._ponto(anterior, sujeito)
            tronco = self._tronco(pose)
            if a is None or b is None or tronco < 1e-4:
                return False
            v = math.hypot(a[0] - b[0], a[1] - b[1]) / tronco
            limite = c.get("limite", 0.1)
            return v > limite if rel == "rapido" else v < limite
        if rel in ("dobrado", "reto"):
            v = self._ponto(pose, sujeito)
            if v is None or not isinstance(ref, list) or len(ref) != 2:
                return False
            a, b = self._ponto(pose, self._expandir(ref[0], lado)), self._ponto(pose, self._expandir(ref[1], lado))
            if a is None or b is None:
                return False
            ang = _angulo(a, v, b)
            lo, hi = (c.get("angulo_min", 150), c.get("angulo_max", 180)) if rel == "reto" else (c.get("angulo_min", 0), c.get("angulo_max", 360))
            return lo <= ang <= hi
        return False

    def _tronco(self, pose: Pose) -> float:
        nomes = ["ombro_esquerdo", "ombro_direito", "quadril_esquerdo", "quadril_direito"]
        if any(pose.confiancas[PONTOS[n]] < self.conf_min for n in nomes):
            return 0.0
        a = _meio(_xy(pose.pontos, "ombro_esquerdo"), _xy(pose.pontos, "ombro_direito"))
        b = _meio(_xy(pose.pontos, "quadril_esquerdo"), _xy(pose.pontos, "quadril_direito"))
        return math.hypot(a[0] - b[0], a[1] - b[1])

    def _ponto(self, pose: Pose, nome: str):
        if not nome:
            return None
        if nome in VIRTUAIS:
            fn, req = VIRTUAIS[nome]
            if any(pose.confiancas[PONTOS[n]] < self.conf_min for n in req):
                return None
            return fn(pose.pontos)
        if nome not in PONTOS or pose.confiancas[PONTOS[nome]] < self.conf_min:
            return None
        return _xy(pose.pontos, nome)

    @staticmethod
    def _expandir(nome, lado):
        if lado and isinstance(nome, str) and nome in EXPANSIVEIS:
            return f"{nome}_{lado}" if EXPANSIVEIS[nome] == "o" else f"{nome}_{'esquerda' if lado == 'esquerdo' else 'direita'}"
        return nome


def _angulo(a, v, c) -> float:
    va, vc = (a[0] - v[0], a[1] - v[1]), (c[0] - v[0], c[1] - v[1])
    ma, mc = math.hypot(*va), math.hypot(*vc)
    if ma < 1e-6 or mc < 1e-6:
        return 0.0
    return math.degrees(math.acos(max(-1.0, min(1.0, (va[0] * vc[0] + va[1] * vc[1]) / (ma * mc)))))
