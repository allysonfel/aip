"""Aparência das pessoas acompanhadas (etapa 3: busca pela roupa e trajeto entre câmeras).

Enquanto a pessoa está na cena, guarda só as 3 melhores imagens do corpo inteiro (sem corte na borda,
sem outra pessoa na frente, maior e mais nítida). Quando ela sai da cena, analisa UMA vez, nessas
imagens:
  - cor da parte de cima e da parte de baixo (ou "não visível");
  - mochila ou bolsa, só quando dá para ver bem (senão "não visível");
  - um resumo numérico das cores por faixa do corpo, para "buscar parecidas".
Sem rosto, sem nome e sem identificar ninguém: é só a aparência da roupa.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field

import cv2
import numpy as np

FIM_S = 4.0            # sem ver a pessoa por 4 s: a passagem terminou (o rastreador desiste em 3 s)
MIN_DURACAO_S = 1.0    # passagens mais curtas que isso não são guardadas
MIN_ALTURA = 40        # px (no quadro de análise): menor que isso não dá para ver a roupa
ALTURA_BOA = 180       # px: a partir daqui a imagem já é "grande"
ALTURA_ACESSORIO = 110 # px: só diz "não tem mochila/bolsa" se a pessoa aparece pelo menos deste tamanho
SEPARACAO_S = 0.75     # as imagens guardadas ficam pelo menos 0,75 s uma da outra (ângulos diferentes)
MAX_FOTOS = 3
ALTURA_FOTO = 192      # px da foto guardada (a maior dimensão é a altura)
FAIXAS = 8             # faixas horizontais do corpo no resumo da aparência

NAO_VISIVEL = "não visível"
CORES = ["preto", "branco", "cinza", "vermelho", "laranja", "amarelo", "verde", "azul", "roxo", "rosa", "marrom/bege"]
# parte do corpo (fração da altura e da largura da caixa); o centro evita braço e fundo
CIMA = (0.20, 0.46, 0.30, 0.70)
BAIXO = (0.58, 0.88, 0.30, 0.70)


def nomes_de_cor(hsv: np.ndarray) -> np.ndarray:
    """Cada pixel (HSV do OpenCV) vira um índice de CORES."""
    h, s, v = hsv[..., 0].astype(np.int16), hsv[..., 1].astype(np.int16), hsv[..., 2].astype(np.int16)
    out = np.full(h.shape, 2, np.int8)  # cinza
    cromatico = (s >= 60) & (v >= 60)
    out[(v < 60) | ((s < 60) & (v < 85))] = 0                         # preto
    out[(s < 45) & (v >= 185)] = 1                                     # branco
    # tons
    verm = cromatico & ((h < 8) | (h >= 170))
    lar = cromatico & (h >= 8) & (h < 20)
    ama = cromatico & (h >= 20) & (h < 34)
    out[verm] = 3
    out[lar] = 4
    out[ama] = 5
    out[cromatico & (h >= 34) & (h < 85)] = 6
    out[cromatico & (h >= 85) & (h < 130)] = 7
    out[cromatico & (h >= 130) & (h < 150)] = 8
    out[cromatico & (h >= 150) & (h < 170)] = 9
    # rosa claro (vermelho pouco saturado e claro) e marrom/bege (laranja/amarelo escuro ou apagado)
    out[verm & (s < 130) & (v >= 150)] = 9
    out[(lar | ama) & ((v < 140) | (s < 110))] = 10
    out[verm & (v < 90) & (s < 170)] = 10
    # pouca saturação, mas com tom: bege (claro e amarelado) e azul-acinzentado (jeans desbotado)
    fraco = (s >= 30) & (s < 60) & (v >= 85)
    out[fraco & (h >= 8) & (h < 30) & (v < 185)] = 10
    out[fraco & (h >= 95) & (h < 125)] = 7
    return out


def _regiao(crop: np.ndarray, r: tuple[float, float, float, float]) -> np.ndarray:
    h, w = crop.shape[:2]
    y1, y2, x1, x2 = int(r[0] * h), max(int(r[0] * h) + 1, int(r[1] * h)), int(r[2] * w), max(int(r[2] * w) + 1, int(r[3] * w))
    return crop[y1:y2, x1:x2]


def votos_cor(crop_hsv: np.ndarray, r) -> np.ndarray:
    reg = _regiao(crop_hsv, r)
    if reg.size == 0:
        return np.zeros(len(CORES), np.float32)
    idx = nomes_de_cor(reg).reshape(-1)
    return np.bincount(idx, minlength=len(CORES)).astype(np.float32) / max(1, idx.size)


def resumo(crop_hsv: np.ndarray) -> np.ndarray:
    """Cores por faixa horizontal do corpo (sem o rosto: começa em 12% da altura).
    Cada faixa: 11 nomes de cor; raiz quadrada e normalizado -> semelhança = produto escalar."""
    h, w = crop_hsv.shape[:2]
    x1, x2 = int(0.22 * w), max(int(0.22 * w) + 1, int(0.78 * w))
    ys = np.linspace(0.12 * h, 0.96 * h, FAIXAS + 1).astype(int)
    vet = []
    for i in range(FAIXAS):
        reg = crop_hsv[ys[i]:max(ys[i] + 1, ys[i + 1]), x1:x2]
        idx = nomes_de_cor(reg).reshape(-1)
        hist = np.bincount(idx, minlength=len(CORES)).astype(np.float32)
        hist /= max(1.0, hist.sum())
        vet.append(np.sqrt(hist))
    v = np.concatenate(vet) / math.sqrt(FAIXAS)
    return v.astype(np.float32)


@dataclass
class Imagem:
    nota: float
    ts: float
    pos: float | None          # posição no vídeo (vídeo de teste) ou None
    crop: np.ndarray           # BGR, recorte do quadro de análise
    caixa: tuple               # x1, y1, x2, y2 (px do quadro)
    baixo_visivel: bool
    acessorio: float           # maior confiança de mochila/bolsa sobre o corpo nesta imagem (0 = nada)


@dataclass
class Passagem:
    tid: int
    inicio: float
    fim: float
    pos_inicio: float | None
    pos_fim: float | None
    quadros: int = 0
    imagens: list[Imagem] = field(default_factory=list)
    maior_altura: float = 0.0
    caixa_inicio: tuple | None = None
    caixa_fim: tuple | None = None


def _coberta(i: int, caixas: list[tuple]) -> float:
    """Fração da caixa i coberta por outras pessoas."""
    x1, y1, x2, y2 = caixas[i]
    area = max(1.0, (x2 - x1) * (y2 - y1))
    cob = 0.0
    for j, (a1, b1, a2, b2) in enumerate(caixas):
        if j == i:
            continue
        iw, ih = min(x2, a2) - max(x1, a1), min(y2, b2) - max(y1, b1)
        if iw > 0 and ih > 0:
            cob += iw * ih
    return min(1.0, cob / area)


class AparenciaCamera:
    """Uma por câmera. passo() a cada quadro analisado; devolve as passagens que terminaram."""

    def __init__(self) -> None:
        self.abertas: dict[int, Passagem] = {}

    def passo(self, lista: list[tuple], img: np.ndarray, ts: float, pos: float | None, acessorios: list[tuple] | None = None) -> list[Passagem]:
        h, w = img.shape[:2]
        pessoas = [(tid, x1, y1, x2, y2, cf) for tid, c, x1, y1, x2, y2, cf in lista if c == 1 and tid >= 0]
        caixas = [p[1:5] for p in pessoas]
        for i, (tid, x1, y1, x2, y2, cf) in enumerate(pessoas):
            p = self.abertas.get(tid)
            if p is None:
                p = self.abertas[tid] = Passagem(tid, ts, ts, pos, pos, caixa_inicio=(x1, y1, x2, y2))
            p.fim, p.pos_fim, p.caixa_fim = ts, pos, (x1, y1, x2, y2)
            p.quadros += 1
            alt, larg = y2 - y1, x2 - x1
            p.maior_altura = max(p.maior_altura, alt)
            if alt < MIN_ALTURA or larg < 8:
                continue
            borda = x1 <= 2 or y1 <= 2 or x2 >= w - 2  # corpo cortado na borda (em cima ou dos lados)
            baixo_visivel = y2 < h - 2 and alt / max(1.0, larg) >= 1.6
            if borda:
                continue
            cob = _coberta(i, caixas)
            if cob > 0.2:
                continue
            prop = alt / max(1.0, larg)
            forma = 1.0 if 1.8 <= prop <= 4.2 else 0.6
            nota = cf * min(1.0, alt / ALTURA_BOA) * (1.0 - cob) * forma * (1.0 if baixo_visivel else 0.7)
            self._guardar(p, nota, ts, pos, img, (x1, y1, x2, y2), baixo_visivel, acessorios)
        terminadas = [p for tid, p in self.abertas.items() if ts - p.fim > FIM_S]
        for p in terminadas:
            del self.abertas[p.tid]
        return [p for p in terminadas if self._vale(p)]

    def encerrar(self) -> list[Passagem]:
        """Vídeo recomeçou ou a câmera parou: fecha todas as passagens abertas."""
        todas = list(self.abertas.values())
        self.abertas.clear()
        return [p for p in todas if self._vale(p)]

    @staticmethod
    def _vale(p: Passagem) -> bool:
        return p.fim - p.inicio >= MIN_DURACAO_S and len(p.imagens) > 0

    @staticmethod
    def _guardar(p: Passagem, nota: float, ts: float, pos: float | None, img: np.ndarray, caixa: tuple, baixo_visivel: bool, acessorios) -> None:
        perto = [k for k, im in enumerate(p.imagens) if abs(im.ts - ts) < SEPARACAO_S]
        if perto:
            k = perto[0]
            if p.imagens[k].nota >= nota:
                return
            del p.imagens[k]
        elif len(p.imagens) >= MAX_FOTOS:
            pior = min(range(len(p.imagens)), key=lambda k: p.imagens[k].nota)
            if p.imagens[pior].nota >= nota:
                return
            del p.imagens[pior]
        x1, y1, x2, y2 = (int(round(v)) for v in caixa)
        crop = img[max(0, y1):y2, max(0, x1):x2].copy()
        acess = 0.0
        for a1, b1, a2, b2, cf in acessorios or []:
            cx, cy = (a1 + a2) / 2, (b1 + b2) / 2
            if x1 <= cx <= x2 and y1 <= cy <= y2 and (a2 - a1) * (b2 - b1) <= 0.6 * (x2 - x1) * (y2 - y1):
                acess = max(acess, float(cf))
        p.imagens.append(Imagem(nota, ts, pos, crop, (x1, y1, x2, y2), baixo_visivel, acess))


ACESSORIO_SIM = 0.5   # confiança mínima para dizer "tem mochila ou bolsa"


def _cor(votos: list[tuple[np.ndarray, float]]) -> tuple[str, str | None, float]:
    if not votos:
        return NAO_VISIVEL, None, 0.0
    tot = sum(w for _, w in votos)
    m = sum(v * w for v, w in votos) / max(1e-6, tot)
    ordem = np.argsort(-m)
    c1, c2 = int(ordem[0]), int(ordem[1])
    seg = CORES[c2] if m[c2] >= 0.2 else None
    return CORES[c1], seg, round(float(m[c1]), 3)


def analisar(p: Passagem) -> dict:
    """Análise única da passagem, nas melhores imagens."""
    imgs = sorted(p.imagens, key=lambda im: -im.nota)[:MAX_FOTOS]
    cima, baixo, vets = [], [], []
    for im in imgs:
        hsv = cv2.cvtColor(im.crop, cv2.COLOR_BGR2HSV)
        peso = im.nota
        cima.append((votos_cor(hsv, CIMA), peso))
        if im.baixo_visivel:
            baixo.append((votos_cor(hsv, BAIXO), peso))
        vets.append((resumo(hsv), peso))
    c1, c1b, c1c = _cor(cima)
    b1, b1b, b1c = _cor(baixo)
    tot = sum(w for _, w in vets)
    vet = sum(v * w for v, w in vets) / max(1e-6, tot)
    vet = vet / max(1e-6, float(np.linalg.norm(vet)))
    acess = max((im.acessorio for im in imgs), default=0.0)
    grandes = sum(1 for im in imgs if (im.caixa[3] - im.caixa[1]) >= ALTURA_ACESSORIO)
    if acess >= ACESSORIO_SIM:
        mochila = "sim"
    elif grandes >= 2:
        mochila = "não"
    else:
        mochila = NAO_VISIVEL
    fotos = []
    for im in imgs:
        ch, cw = im.crop.shape[:2]
        esc = min(1.0, ALTURA_FOTO / max(1, ch))
        foto = cv2.resize(im.crop, (max(1, int(cw * esc)), max(1, int(ch * esc))), interpolation=cv2.INTER_AREA) if esc < 1 else im.crop
        ok, jpg = cv2.imencode(".jpg", foto, [cv2.IMWRITE_JPEG_QUALITY, 85])
        if ok:
            fotos.append({"jpeg": jpg.tobytes(), "caixa": [int(v) for v in im.caixa], "ts": im.ts, "pos": None if im.pos is None else round(im.pos, 2)})
    return {
        "cor_cima": c1, "cor_cima_2": c1b, "cor_cima_conf": c1c,
        "cor_baixo": b1, "cor_baixo_2": b1b, "cor_baixo_conf": b1c,
        "mochila_bolsa": mochila, "chapeu_bone": NAO_VISIVEL,
        "resumo": [round(float(x), 4) for x in vet],
        "altura_px": round(p.maior_altura, 1),
        "fotos": fotos,
        "_crops": [im.crop for im in imgs],            # só para o SigLIP; não vai para o banco
        "_baixo": any(im.baixo_visivel for im in imgs),
        "_info": [(bool(im.baixo_visivel), int(im.caixa[3] - im.caixa[1])) for im in imgs],  # pernas à vista e altura (px) de cada foto
    }
