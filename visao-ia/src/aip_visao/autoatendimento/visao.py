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


def carregar_maos(arquivo: Path) -> list[tuple[float, list[list[float]]]] | None:
    """Caixas das mãos por quadro (detectar_maos.py, MediaPipe). None se não houver."""
    if not arquivo.exists():
        return None
    return [(q["t"], [m["caixa"] for m in q["m"]]) for q in json.loads(arquivo.read_text(encoding="utf-8"))["quadros"]]


def maos_em(maos: list[tuple[float, list]], t: float, janela: float = 0.2) -> list[list[float]] | None:
    """Mãos vistas perto do instante t. None = o MediaPipe não achou mão ali
    (ele perde a mão em borrão e oclusão): quem chama mantém a regra antiga."""
    perto = [cx for tq, cxs in maos if abs(tq - t) <= janela for cx in cxs]
    return perto or None


def perto_da_mao(caixa, mao, folga: float = 0.25) -> bool:
    """Produto segurado: a caixa do produto encosta na caixa da mão alargada
    em `folga` (fração do tamanho da mão para cada lado). Teste de 2026-12-01:
    de 0 a 0,35 mantém as 2 latas juntas da compra 1 e tira o falso da
    compra 4 (maçã parada); 0,5 já alcança a maçã parada. 0,25 fica no meio."""
    fx, fy = (mao[2] - mao[0]) * folga, (mao[3] - mao[1]) * folga
    m = [mao[0] - fx, mao[1] - fy, mao[2] + fx, mao[3] + fy]
    return caixa[0] <= m[2] and m[0] <= caixa[2] and caixa[1] <= m[3] and m[1] <= caixa[3]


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
        # Balança ocupada: % mínimo da zona do leitor diferente da foto vazia
        self.ocupado_min = float(deteccao.get("leitor_ocupado_min", 12))
        # Caixa que cobre esta fração da zona do leitor ou mais = o equipamento.
        # Teste de 2026-12-01 (4 vídeos): 0,6 perdia o salgadinho perto da câmera;
        # 0,9 deu 38 de 40 com 0 aviso errado. A caixa do equipamento no
        # Autoatendimento 2 cobre ~95% da zona: folga pequena, recalibrar no piloto.
        self.cobre_zona_max = float(deteccao.get("cobre_zona_max", 0.9))

    def produtos_na_zona(self, dets, zona) -> list[dict]:
        # Caixa que cobre a maior parte da zona do leitor é o próprio equipamento
        # (leitor + balança), não produto: o Grounding DINO às vezes o chama de
        # "box/package". Visto no Autoatendimento 2 (2026-12-01): 196 de 316 quadros.
        az = area(zona)
        return [
            x for x in dets
            if x["r"] in PRODUTOS and area(x["b"]) <= self.area_max and x["s"] >= self.conf and dentro_ret(centro(x["b"]), zona)
            and area([max(x["b"][0], zona[0]), max(x["b"][1], zona[1]), min(x["b"][2], zona[2]), min(x["b"][3], zona[3])]) < self.cobre_zona_max * az
        ]

    def _balanca_ocupada(self, ocupacao, ini: float, fim: float) -> bool:
        """A zona do leitor/balança ficou ocupada o tempo todo entre ini e fim?
        (produto parado na balança: o detector pode perdê-lo, a pesagem continua)."""
        vals = [p for t, p in ocupacao if ini <= t <= fim]
        return bool(vals) and min(vals) >= self.ocupado_min

    def passagens(self, quadros: list[dict], zona, camera: str, maos=None, ocupacao=None) -> list[PassagemCamera]:
        """`maos` (opcional, carregar_maos): para contar "produtos juntos", só vale
        produto perto de uma mão (pegou e está passando). Objeto parado que o
        detector perde e reencontra deixa de virar o 2º item.
        `ocupacao` (opcional, ocupacao_leitor): sumiço do produto mais longo que
        passagem_oclusao_max_s não parte a passagem se a balança ficou ocupada."""
        dedup = []
        for q in quadros:
            ds = []
            for x in sorted(self.produtos_na_zona(q["d"], zona), key=lambda x: -x["s"]):
                if all(iou(x["b"], y["b"]) < 0.6 for y in ds):
                    ds.append(x)
            dedup.append((q["t"], ds))
        tempos = [t for t, _ in dedup]
        # "Em movimento" = mudou de lugar em ~1/3 s (calibrado a 3 quadros/s). Com
        # detector mais rápido (10 q/s), compara com o quadro de ~1/3 s atrás e à frente.
        dt = float(np.median(np.diff(tempos))) if len(tempos) > 1 else 1 / 3
        k = max(1, round((1 / 3) / max(dt, 1e-3)))

        def vizinho(i, passo):
            j = i + passo * k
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
            if len(mov) >= 2 and maos is not None:
                hs = maos_em(maos, t)
                if hs is not None:
                    seguros = [x for x in mov if any(perto_da_mao(x["b"], h) for h in hs)]
                    mov = seguros if seguros else mov[:1]
            if len(mov) >= 2:  # produtos distintos: nem um dentro do outro, tamanhos parecidos
                ok = [mov[0]]
                for x in mov[1:]:
                    if all(not contem(x["b"], y["b"]) and max(area(x["b"]), area(y["b"])) / max(1e-6, min(area(x["b"]), area(y["b"]))) < 2.5 for y in ok):
                        ok.append(x)
                mov = ok
            if grupos and (t - grupos[-1]["fim"] <= self.oclusao_max or (ocupacao and self._balanca_ocupada(ocupacao, grupos[-1]["fim"], t))):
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

    @staticmethod
    def passagens_por_mao(maos: dict | None, zona, camera: str, juntar_s: float = 0.5, min_s: float = 0.2) -> list[PassagemCamera]:
        """Caixa com operador visto do alto e de lado: o produto na mão quase não é
        detectado, mas a mão (MediaPipe) é. Cada entrada da mão na zona do leitor é
        uma passagem (1 item). Entradas a menos de `juntar_s` viram uma só."""
        if not maos:
            return []
        grupos: list[dict] = []
        for q in maos.get("quadros", []):
            dentro = []
            for h in q.get("m", []):
                b = h.get("caixa")
                if b and zona[0] <= (b[0] + b[2]) / 2 <= zona[2] and zona[1] <= (b[1] + b[3]) / 2 <= zona[3]:
                    dentro.append(b)
            if not dentro:
                continue
            t = float(q["t"])
            if grupos and t - grupos[-1]["fim"] <= juntar_s:
                g = grupos[-1]
            else:
                g = {"ini": t, "fim": t, "caixas": []}
                grupos.append(g)
            g["fim"] = t
            g["caixas"].extend(dentro)
        saida = []
        for g in grupos:
            if g["fim"] - g["ini"] < min_s:
                continue
            cx = g["caixas"]
            caixa = [round(min(c[0] for c in cx), 4), round(min(c[1] for c in cx), 4), round(max(c[2] for c in cx), 4), round(max(c[3] for c in cx), 4)]
            saida.append(PassagemCamera(camera, g["ini"], g["fim"], 1, (g["ini"] + g["fim"]) / 2, caixa))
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
        # parado_min_deteccoes foi calibrado a 3 quadros/s: vale em segundos (20 = ~6,7 s)
        dt = float(np.median(np.diff([q["t"] for q in quadros]))) if len(quadros) > 1 else 1 / 3
        minimo = self.parado_min * (1 / 3) / max(dt, 1e-3)
        return [ItemParado(camera, tr["ini"], tr["fim"], [round(v, 4) for v in tr["caixa"]]) for tr in todas if tr["hits"] >= minimo]


def ocupacao_cesto(video: Path, zona, referencia: np.ndarray, fps=3) -> list[tuple[float, float, list | None]]:
    """% do fundo do cesto (ou de qualquer zona) diferente da imagem dela vazia
    (instalação). Devolve [(t, %, caixa da maior mancha)]. Compara em LAB com
    desfoque, para luz e pequenas diferenças de posição pesarem pouco."""
    retrato = referencia.shape[0] > referencia.shape[1]
    W, H = (540, 960) if retrato else (960, 540)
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


def ocupacao_leitor(video: Path, zona, video_vazio: Path, t_vazio: float, cache: Path | None = None, fps: float = 2) -> list[tuple[float, float]]:
    """Ocupação da zona do leitor/balança ao longo do vídeo, contra a foto dela
    vazia tirada na instalação (`leitor_vazio` em terminal.yaml). Guarda em
    `cache` (json) porque não depende do detector."""
    if cache is not None and cache.exists():
        return [tuple(x) for x in json.loads(cache.read_text())]
    cap = cv2.VideoCapture(str(video_vazio))
    cap.set(cv2.CAP_PROP_POS_MSEC, t_vazio * 1000)
    ok, ref = cap.read()
    cap.release()
    if not ok:
        return []
    serie = [(t, round(p, 1)) for t, p, _ in ocupacao_cesto(video, zona, ref, fps=fps)]
    if cache is not None:
        cache.write_text(json.dumps(serie))
    return serie