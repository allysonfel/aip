"""Leitura de placas (etapa 4 da Central FUNDAC).

Modelos: PaddleOCR oficiais da PaddlePaddle (detecção de texto PP-OCRv6 tiny e leitura
en_PP-OCRv5 mobile), licença Apache 2.0 no código e nos pesos, rodando no OpenVINO.
Só olha dentro do veículo que o RF-DETR já achou. Não consulta nada externo.

Padrões brasileiros: antigo ABC1234 e Mercosul ABC1D23 (carro: 1 linha; moto: 2 linhas).
Caracteres parecidos (O/0, I/1, B/8, S/5, Z/2, G/6) só são trocados quando a posição no
padrão exige letra ou número; a troca fica marcada e a leitura vira "possível". Nada é
inventado: caractere que não foi lido com segurança fica como "?".
"""

from __future__ import annotations

import os
import re

import cv2
import numpy as np

PASTA = os.environ.get("PLACA_MODELOS", "/modelos/placa")
# posição 0-2 letra, 3 número, 4 letra (Mercosul) ou número (antiga), 5-6 número
PARA_LETRA = {"0": "O", "1": "I", "8": "B", "5": "S", "2": "Z", "6": "G", "4": "A", "7": "T"}
PARA_NUM = {"O": "0", "Q": "0", "D": "0", "U": "0", "I": "1", "L": "1", "J": "1", "B": "8", "S": "5", "Z": "2", "G": "6", "A": "4", "T": "7"}
LETRA, NUM, AMBOS = "L", "N", "X"
MOLDE = [LETRA, LETRA, LETRA, NUM, AMBOS, NUM, NUM]
LADO_DET = int(os.environ.get("PLACA_LADO", "960"))
UNCLIP = float(os.environ.get("PLACA_UNCLIP", "1.6"))
CONF_MIN = float(os.environ.get("PLACA_CONF", "0.5"))
MARGEM = os.environ.get("PLACA_MARGEM", "1") == "1"
ESCALAS = [int(x) for x in os.environ.get("PLACA_ESCALAS", "640,960").split(",")]
PALAVRAS_FORA = ("BRASIL", "BRAZIL", "MERCOSUL")


class LeitorPlaca:
    def __init__(self, pasta: str = PASTA, threads: int = 1) -> None:
        import openvino as ov
        core = ov.Core()
        cfg = {"INFERENCE_NUM_THREADS": threads, "PERFORMANCE_HINT": "LATENCY"}
        self.det = core.compile_model(f"{pasta}/det/inference.onnx", "CPU", cfg)
        self.rec = core.compile_model(f"{pasta}/rec/inference.onnx", "CPU", cfg)
        dic = open(f"{pasta}/rec/dict.txt", encoding="utf-8").read().split("\n")
        self.chars = [""] + [c for c in dic if c != ""] + [" "]
        self.alnum = np.array([c.isascii() and c.isalnum() for c in self.chars])
        self.letras = np.array([c.isascii() and c.isalpha() and c.isupper() for c in self.chars])
        self.numeros = np.array([c.isascii() and c.isdigit() for c in self.chars])

    # ------------------------------------------------------------ detecção de texto (DB)
    def caixas_texto(self, img: np.ndarray, lado: int = LADO_DET) -> list[np.ndarray]:
        h, w = img.shape[:2]
        r = min(1.0, lado / max(h, w)) if max(h, w) > lado else max(1.0, 256 / max(h, w))
        nh, nw = max(32, int(round(h * r / 32)) * 32), max(32, int(round(w * r / 32)) * 32)
        x = cv2.resize(img, (nw, nh)).astype(np.float32) / 255.0
        x = (x - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
        x = x.transpose(2, 0, 1)[None].astype(np.float32)
        mapa = self.det(x)[0][0, 0]
        bin_ = (mapa > 0.2).astype(np.uint8)
        cont, _ = cv2.findContours(bin_, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
        sx, sy = w / nw, h / nh
        caixas = []
        for c in cont[:200]:
            if len(c) < 4:
                continue
            rect = cv2.minAreaRect(c)
            if min(rect[1]) < 3:
                continue
            m = np.zeros_like(bin_)
            cv2.fillPoly(m, [c], 1)
            if float(mapa[m > 0].mean()) < 0.4:
                continue
            area = rect[1][0] * rect[1][1]
            per = 2 * (rect[1][0] + rect[1][1])
            d = area * UNCLIP / max(per, 1)  # "unclip": a caixa do DB sai encolhida
            rect = (rect[0], (rect[1][0] + 2 * d, rect[1][1] + 2 * d), rect[2])
            pts = cv2.boxPoints(rect) * [sx, sy]
            caixas.append(_ordenar(pts.astype(np.float32)))
        return caixas

    # ------------------------------------------------------------ leitura (CTC)
    def ler(self, recorte: np.ndarray) -> tuple[str, list[float]]:
        h, w = recorte.shape[:2]
        if h < 4 or w < 4:
            return "", []
        nw = int(min(320, max(16, round(48 * w / h))))
        x = cv2.resize(recorte, (nw, 48)).astype(np.float32) / 255.0
        x = (x - 0.5) / 0.5
        pad = np.zeros((48, max(nw, 64), 3), np.float32)
        pad[:, :nw] = x
        p = self.rec(pad.transpose(2, 0, 1)[None].astype(np.float32))[0][0]
        idx, prob = p.argmax(1), p.max(1)
        txt, conf, ant = [], [], -1
        self.ultimas_alt = []
        for t, (i, pr) in enumerate(zip(idx, prob)):
            if i != ant and i != 0 and i < len(self.chars):
                txt.append(self.chars[i])
                q = p[t][: len(self.alnum)]
                # confiança = diferença para o 2º caractere mais provável (letra ou número): O/D, B/8... ficam com dúvida
                seg = float(np.max(np.where(self.alnum & (np.arange(len(self.alnum)) != i), q, 0.0)))
                conf.append(max(0.0, float(pr) - seg) if MARGEM else float(pr))
                # alternativas pelo formato: melhor letra e melhor número, cada um com a diferença para o 2º do mesmo tipo
                self.ultimas_alt.append({"L": self._melhor(q, self.letras), "N": self._melhor(q, self.numeros)})
            ant = i
        return "".join(txt), conf

    def _melhor(self, q: np.ndarray, mascara: np.ndarray) -> tuple[str, float]:
        v = np.where(mascara, q, -1.0)
        o = np.argsort(v)[::-1]
        return self.chars[int(o[0])].upper(), max(0.0, float(v[o[0]] - max(0.0, v[o[1]])))

    # ------------------------------------------------------------ uma imagem do veículo
    def ler_veiculo(self, veic: np.ndarray, moto: bool = False, inteira: bool = False, lado: int | None = None) -> list[dict]:
        """Candidatos de placa numa imagem do veículo: [{texto, confs, caixa, linhas}]."""
        H, W = veic.shape[:2]
        caixas = self.caixas_texto(veic, lado or LADO_DET)
        if not inteira:
            caixas = [c for c in caixas if c[:, 1].mean() > H * 0.2]
        lidas = []
        for c in caixas:
            rec = _recortar(veic, c)
            t, cf = self.ler(rec)
            lidas.append((c, *_limpar(t, cf, self.ultimas_alt)))
        cands = []
        for c, t, cf, al in lidas:
            if len(t) >= 6:
                cands.append({"texto": t, "confs": cf, "alt": al, "caixa": c, "linhas": 1})
        # placa em 2 linhas (moto) ou dividida em 2 pedaços: junta caixas vizinhas
        for i, (c1, t1, f1, a1) in enumerate(lidas):
            for j, (c2, t2, f2, a2) in enumerate(lidas):
                if i == j or not t1 or not t2 or len(t1) + len(t2) < 6 or len(t1) + len(t2) > 8:
                    continue
                x1a, x1b, y1a, y1b = c1[:, 0].min(), c1[:, 0].max(), c1[:, 1].min(), c1[:, 1].max()
                x2a, x2b, y2a, y2b = c2[:, 0].min(), c2[:, 0].max(), c2[:, 1].min(), c2[:, 1].max()
                h1, h2 = y1b - y1a, y2b - y2a
                sobre_x = min(x1b, x2b) - max(x1a, x2a)
                if 0 <= y2a - y1b + 0.3 * h1 < 0.8 * h1 and sobre_x > 0.5 * min(x1b - x1a, x2b - x2a) and 0.5 < h2 / max(h1, 1) < 2:
                    cands.append({"texto": t1 + t2, "confs": f1 + f2, "alt": a1 + a2, "caixa": np.vstack([c1, c2]), "linhas": 2})
                elif abs((y1a + y1b) - (y2a + y2b)) / 2 < 0.4 * h1 and 0 <= x2a - x1b < 1.2 * h1 and 0.7 < h2 / max(h1, 1) < 1.4:
                    cands.append({"texto": t1 + t2, "confs": f1 + f2, "alt": a1 + a2, "caixa": np.vstack([c1, c2]), "linhas": 1})
        return cands


def _ordenar(p: np.ndarray) -> np.ndarray:
    s, d = p.sum(1), np.diff(p, axis=1).ravel()
    return np.array([p[s.argmin()], p[d.argmin()], p[s.argmax()], p[d.argmax()]], np.float32)


def _recortar(img: np.ndarray, p: np.ndarray) -> np.ndarray:
    w = int(max(np.linalg.norm(p[0] - p[1]), np.linalg.norm(p[2] - p[3])))
    h = int(max(np.linalg.norm(p[0] - p[3]), np.linalg.norm(p[1] - p[2])))
    if w < 2 or h < 2:
        return np.zeros((1, 1, 3), np.uint8)
    M = cv2.getPerspectiveTransform(p, np.float32([[0, 0], [w, 0], [w, h], [0, h]]))
    r = cv2.warpPerspective(img, M, (w, h), borderMode=cv2.BORDER_REPLICATE)
    if h > 1.5 * w:
        r = np.rot90(r)
    return r


def _limpar(t: str, cf: list[float], alt: list | None = None) -> tuple[str, list[float], list]:
    t = t.upper()
    alt = list(alt) if alt is not None and len(alt) == len(t) else [None] * len(t)
    for p in PALAVRAS_FORA:
        k = t.find(p)
        if k >= 0:
            t, cf, alt = t[:k] + t[k + len(p):], cf[:k] + cf[k + len(p):], alt[:k] + alt[k + len(p):]
    out, oc, oa = [], [], []
    for ch, c, a in zip(t, cf, alt):
        if ch.isascii() and ch.isalnum():
            out.append(ch)
            oc.append(c)
            oa.append(a)
    return "".join(out), oc, oa


def encaixar(texto: str, confs: list[float], alt: list | None = None) -> list[dict]:
    """Encaixa o texto no padrão de placa brasileira (7 posições). Devolve as opções:
    {chars, confs, trocas: posições onde um caractere parecido foi trocado}.
    Com as alternativas do leitor (alt): na posição de letra vale a letra mais provável e a confiança é a diferença
    para a 2ª letra; na de número, o mesmo com números. Nada é inventado: a troca só acontece se o leitor viu
    aquele caractere como 2ª opção, e fica marcada."""
    ops = []
    for k in range(0, max(0, len(texto) - 7) + 1):
        t, c = texto[k:k + 7], list(confs[k:k + 7])
        if len(t) != 7:
            continue
        al = alt[k:k + 7] if alt is not None and len(alt) == len(texto) and all(a is not None for a in alt[k:k + 7]) else None
        if al is not None:
            chars, trocas, confs2 = [], [], []
            for i, (ch, tipo, a) in enumerate(zip(t, MOLDE, al)):
                if tipo == AMBOS:
                    chars.append(ch); confs2.append(c[i]); continue
                bch, bcf = a["L"] if tipo == LETRA else a["N"]
                if bch != ch:
                    trocas.append(i)
                chars.append(bch); confs2.append(bcf if bch == ch else min(bcf, 0.5))
            if len(trocas) <= 2:
                ops.append({"chars": chars, "confs": confs2, "trocas": trocas})
            continue
        chars, trocas, ok = [], [], True
        for i, (ch, tipo) in enumerate(zip(t, MOLDE)):
            if tipo == LETRA and ch.isdigit():
                if ch in PARA_LETRA:
                    chars.append(PARA_LETRA[ch]); trocas.append(i)
                else:
                    ok = False; break
            elif tipo == NUM and ch.isalpha():
                if ch in PARA_NUM:
                    chars.append(PARA_NUM[ch]); trocas.append(i)
                else:
                    ok = False; break
            else:
                chars.append(ch)
        if ok and len(trocas) <= 2:
            ops.append({"chars": chars, "confs": list(c), "trocas": trocas})
    return ops


def padrao(p: str) -> str:
    if re.fullmatch(r"[A-Z]{3}[0-9]{4}", p):
        return "antiga"
    if re.fullmatch(r"[A-Z]{3}[0-9][A-Z][0-9]{2}", p):
        return "mercosul"
    return "?"


class Votacao:
    """Junta várias leituras do mesmo veículo num resultado só."""

    def __init__(self) -> None:
        self.leituras: list[dict] = []

    def somar(self, op: dict, peso: float = 1.0) -> None:
        self.leituras.append({**op, "peso": peso})

    def resultado(self, conf_min: float = CONF_MIN, minimo: int = 2) -> dict:
        """{placa: 'ABC1D23' ou parcial 'AB?1D23' ou '', estado: lida|possivel|parcial|nao_legivel, conf, n}"""
        n = len(self.leituras)
        if n == 0:
            return {"placa": "", "estado": "nao_legivel", "conf": 0.0, "n": 0, "trocas": []}
        chars, confs, trocas = [], [], []
        for i in range(7):
            soma: dict[str, float] = {}
            tro: dict[str, int] = {}
            for L in self.leituras:
                ch, c = L["chars"][i], L["confs"][i] * L["peso"]
                soma[ch] = soma.get(ch, 0.0) + c
                if i in L["trocas"]:
                    tro[ch] = tro.get(ch, 0) + 1
            tot = sum(soma.values())
            ch, s = max(soma.items(), key=lambda kv: kv[1])
            votos = sum(1 for L in self.leituras if L["chars"][i] == ch)
            media = s / max(votos, 1)
            acordo = s / tot if tot else 0.0
            cf = media * acordo
            chars.append(ch)
            confs.append(cf)
            if tro.get(ch, 0) > votos / 2:
                trocas.append(i)
        duv = [i for i, c in enumerate(confs) if c < conf_min]
        placa = "".join("?" if i in duv else ch for i, ch in enumerate(chars))
        conf = float(min(confs))
        if len(duv) >= 4:
            estado, placa = "nao_legivel", ""
        elif duv:
            estado = "parcial"
        elif trocas or n < minimo:
            estado = "possivel"
        else:
            estado = "lida"
        return {"placa": placa, "estado": estado, "conf": round(conf, 3), "n": n, "trocas": trocas, "bruta": "".join(chars)}
