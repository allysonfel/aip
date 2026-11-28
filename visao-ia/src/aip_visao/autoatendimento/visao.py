"""O que as câmeras do terminal viram, a partir das detecções em cache
(detectar_varejo.py: Grounding DINO a 3 quadros/s, mesma configuração para
todo vídeo). Sem nenhum ajuste por vídeo: os parâmetros vêm da instalação do
terminal (config/autoatendimento/terminal.yaml).

- passagens pelo leitor: produto EM MOVIMENTO na zona do leitor; conta quantos
  produtos distintos se movem juntos;
- produto parado: mesmo lugar ao longo do tempo (deixado de lado);
- ocupação do cesto: quanto do fundo do cesto difere da imagem do cesto vazio
  tirada na instalação.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

import cv2
import numpy as np

from .comparador import ItemParado, PassagemCamera

ROTULOS = {"grocery item": "produto", "bottle": "garrafa", "fruit": "fruta", "package": "pacote", "box": "pacote", "hand": "mao", "plastic bag": "sacola", "shopping basket": "cesto"}
PRODUTOS = {"produto", "garrafa", "fruta", "pacote"}


def rotulo(texto: str) -> str:
    for chave, r in ROTULOS.items():
        if texto.startswith(chave):
            return r
    for chave, r in ROTULOS.items():
        if chave in texto:
            return r
    return "produto"


def area(b) -> float:
    return (b[2] - b[0]) * (b[3] - b[1])


def iou(a, b) -> float:
    x1, y1, x2, y2 = max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])
    inter = max(0.0, x2 - x1) * max(0.0, y2 - y1)
    u = area(a) + area(b) - inter
    return inter / u if u > 0 else 0.0


def centro(b):
    return ((b[0] + b[2]) / 2, (b[1] + b[3]) / 2)


def dentro_ret(p, r) -> bool:
    return r[0] <= p[0] <= r[2] and r[1] <= p[1] <= r[3]


def carregar_deteccoes(arquivo: Path) -> list[dict]:
    """Quadros do cache, só a passada normal (sem análise fina por trecho)."""
    d = json.loads(arquivo.read_text())
    for q in d["quadros"]:
        q["d"] = [{"r": rotulo(x["r"]), "s": x["s"], "b": x["b"]} for x in q["d"]]
    return d["quadros"]


class Visao:
    def __init__(self, deteccao: dict) -> None:
        self.area_max = float(deteccao.get("produto_area_max", 0.2))
        self.conf = float(deteccao.get("produto_confianca", 0.28))
        self.parado_min = int(deteccao.get("parado_min_deteccoes", 20))
        # Sumiço breve do produto (mão na frente, detector falhou alguns quadros)
        # não divide a passagem.
        self.oclusao_max = float(deteccao.get("passagem_oclusao_max_s", 2.5))

    def produtos_na_zona(self, dets, zona) -> list[dict]:
        return [x for x in dets if x["r"] in PRODUTOS and area(x["b"]) <= self.area_max and x["s"] >= self.conf and dentro_ret(centro(x["b"]), zona)]

    def passagens(self, quadros: list[dict], zona, camera: str) -> list[PassagemCamera]:
        dedup = []
        for q in quadros:
            ds = []
            for x in sorted(self.produtos_na_zona(q["d"], zona), key=lambda x: -x["s"]):
                if all(iou(x["b"], y["b"]) < 0.6 for y in ds):
                    ds.append(x)
            dedup.append((q["t"], ds))
        tempos = [t for t, _ in dedup]

        def vizinho(i, passo):
            j = i + passo
            return dedup[j][1] if 0 <= j < len(dedup) and abs(tempos[j] - tempos[i]) <= 0.5 else []

        def contem(a, b):
            x1, y1, x2, y2 = max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])
            return max(0, x2 - x1) * max(0, y2 - y1) / max(1e-6, min(area(a), area(b))) > 0.5

        grupos: list[dict] = []
        for i, (t, ds) in enumerate(dedup):
            if not ds:
                continue
            viz = vizinho(i, -1) + vizinho(i, 1)
            mov = [x for x in ds if all(iou(x["b"], y["b"]) < 0.8 for y in viz)]
            if len(mov) >= 2:  # produtos distintos: nem um dentro do outro, tamanhos parecidos
                ok = [mov[0]]
                for x in mov[1:]:
                    if all(not contem(x["b"], y["b"]) and max(area(x["b"]), area(y["b"])) / max(1e-6, min(area(x["b"]), area(y["b"]))) < 2.5 for y in ok):
                        ok.append(x)
                mov = ok
            if grupos and t - grupos[-1]["fim"] <= self.oclusao_max:
                g = grupos[-1]
            else:
                g = {"ini": t, "fim": t, "max": 0, "t_max": t, "caixas": [x["b"] for x in ds]}
                grupos.append(g)
            g["fim"] = t
            if len(mov) > g["max"]:
                g["max"], g["t_max"], g["caixas"] = len(mov), t, [x["b"] for x in mov]
        saida = []
        for g in grupos:
            cx = g["caixas"]
            caixa = [round(min(c[0] for c in cx), 4), round(min(c[1] for c in cx), 4), round(max(c[2] for c in cx), 4), round(max(c[3] for c in cx), 4)]
            saida.append(PassagemCamera(camera, g["ini"], g["fim"], max(1, g["max"]), g["t_max"], caixa))
        return saida

    def parados(self, quadros: list[dict], zona, camera: str, iou_min=0.3, folga=4.0) -> list[ItemParado]:
        ativas: list[dict] = []
        todas: list[dict] = []
        for q in quadros:
            t = q["t"]
            for x in self.produtos_na_zona(q["d"], zona):
                melhor, mv = None, iou_min
                for tr in ativas:
                    if t - tr["fim"] <= folga:
                        v = iou(tr["caixa"], x["b"])
                        if v > mv:
                            melhor, mv = tr, v
                if melhor:
                    melhor["fim"], melhor["hits"] = t, melhor["hits"] + 1
                    melhor["caixa"] = [0.8 * a + 0.2 * b for a, b in zip(melhor["caixa"], x["b"])]
                else:
                    tr = {"caixa": list(x["b"]), "ini": t, "fim": t, "hits": 1}
                    ativas.append(tr)
                    todas.append(tr)
            ativas = [tr for tr in ativas if t - tr["fim"] <= folga]
        return [ItemParado(camera, tr["ini"], tr["fim"], [round(v, 4) for v in tr["caixa"]]) for tr in todas if tr["hits"] >= self.parado_min]


def ocupacao_cesto(video: Path, zona, referencia: np.ndarray, fps=3) -> list[tuple[float, float, list | None]]:
    """% do fundo do cesto diferente da imagem do cesto vazio (instalação).
    Devolve [(t, %, caixa da maior mancha)]. Compara em LAB com desfoque, para
    luz e pequenas diferenças de posição pesarem pouco."""
    W, H = 540, 960
    cap = cv2.VideoCapture(str(video))
    x0, y0, x1, y1 = int(zona[0] * W), int(zona[1] * H), int(zona[2] * W), int(zona[3] * H)
    lab = lambda img: cv2.GaussianBlur(cv2.cvtColor(cv2.resize(img, (W, H))[y0:y1, x0:x1], cv2.COLOR_BGR2LAB), (7, 7), 0).astype(int)
    R = lab(referencia)
    dur = cap.get(cv2.CAP_PROP_FRAME_COUNT) / (cap.get(cv2.CAP_PROP_FPS) or 30)
    out = []
    for t in np.arange(0, dur - 0.2, 1 / fps):
        cap.set(cv2.CAP_PROP_POS_MSEC, float(t) * 1000)
        ok, f = cap.read()
        if not ok:
            break
        m = (np.abs(lab(f) - R).sum(2) > 40).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        caixa = None
        n, _, est, _ = cv2.connectedComponentsWithStats(m)
        if n > 1:
            k = 1 + int(np.argmax(est[1:, cv2.CC_STAT_AREA]))
            bx, by, bw, bh, ar = est[k]
            if ar > 200:
                caixa = [(x0 + bx) / W, (y0 + by) / H, (x0 + bx + bw) / W, (y0 + by + bh) / H]
        out.append((round(float(t), 2), float(m.mean()) * 100, caixa))
    cap.release()
    return out
