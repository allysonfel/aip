"""Fumaça e fogo (etapa 5). Modelo próprio e leve (FogoNet), treinado do zero pela AIP só com dados de
licença que permite uso comercial (D-Fire/AoF CC0, Pyro-SDIS Apache 2.0, MEVA CC BY 4.0, fotos do
Wikimedia Commons CC0/CC BY/CC BY-SA). Sem Ultralytics. Roda no OpenVINO, só CPU, 1 quadro por segundo.

O modelo divide a imagem numa grade (células de 16 px na entrada 512x288) e diz, em cada célula, a chance
de fogo e a de fumaça. A regra abre o alerta só quando o sinal continua por alguns segundos na mesma região
(5 s por padrão, ajustável por câmera). Áreas marcadas para ignorar (ex.: chapa de uma barraca de comida)
não geram alerta. Um alerta por ocorrência: se crescer ou continuar, atualiza o mesmo alerta.
Só aviso no painel: não liga para ninguém e não aciona sirene."""

from __future__ import annotations

import datetime as dt
import os
import subprocess
import tempfile
import threading
import time
from collections import deque

import cv2
import numpy as np

ALTURA, LARGURA, PASSO = 288, 512, 16
GH, GW = ALTURA // PASSO, LARGURA // PASSO
FOGO, FUMACA = 0, 1
PASTA = os.environ.get("FOGO_MODELO", "/dados/fogo")  # no volume do motor (o arquivo do modelo não vai para o GitHub)
LIM_FOGO = float(os.environ.get("FOGO_LIM_FOGO", "0.5"))
LIM_FUMACA = float(os.environ.get("FOGO_LIM_FUMACA", "0.5"))
MIN_CEL = (int(os.environ.get("FOGO_MIN_CEL_FOGO", "1")), int(os.environ.get("FOGO_MIN_CEL_FUMACA", "2")))
# fogo só conta onde a imagem mudou desde o quadro anterior (a chama tremula; pôr do sol, lâmpada e roupa laranja ficam parados)
MOV_FOGO = float(os.environ.get("FOGO_MOV", "0.02"))
FIM_S = 60            # sem sinal por 60 s: a ocorrência termina
INTERVALO = 1.0       # no máximo 1 quadro por segundo
CLIPE_QUADROS = 10    # os 10 s antes do alerta (1 por segundo), em vídeo curto e leve
COR_FOGO = (0, 0, 255)
COR_FUMACA = (0, 215, 255)


def preparar(img: np.ndarray) -> tuple[np.ndarray, tuple[float, int, int, int, int]]:
    """Escala para caber em 512x288 mantendo a proporção, com borda cinza (igual ao treino e à prova)."""
    h, w = img.shape[:2]
    k = min(LARGURA / w, ALTURA / h)
    nw, nh = int(round(w * k)), int(round(h * k))
    tela = np.full((ALTURA, LARGURA, 3), 114, np.uint8)
    ox, oy = (LARGURA - nw) // 2, (ALTURA - nh) // 2
    tela[oy:oy + nh, ox:ox + nw] = cv2.resize(img, (nw, nh), interpolation=cv2.INTER_AREA)
    return tela, (k, ox, oy, nw, nh)


def mascara_ignorar(poligonos: list, geo: tuple[float, int, int, int, int]) -> np.ndarray | None:
    """Áreas de ignorar (pontos de 0 a 1 na imagem da câmera) → células da grade cobertas em mais da metade."""
    if not poligonos:
        return None
    _, ox, oy, nw, nh = geo
    tela = np.zeros((ALTURA, LARGURA), np.uint8)
    for pol in poligonos:
        try:
            if isinstance(pol, dict):  # {nome, poligono}
                pol = pol.get("poligono") or []
            pts = np.array(pol, np.float32).reshape(-1, 2)
        except Exception:
            continue
        if len(pts) < 3:
            continue
        p = np.stack([ox + pts[:, 0] * nw, oy + pts[:, 1] * nh], 1).round().astype(np.int32)
        cv2.fillPoly(tela, [p], 1)
    cel = tela.reshape(GH, PASSO, GW, PASSO).mean((1, 3))
    m = cel > 0.5
    return m if m.any() else None


def dilatar(m: np.ndarray) -> np.ndarray:
    d = m.copy()
    d[1:] |= m[:-1]
    d[:-1] |= m[1:]
    d[:, 1:] |= m[:, :-1]
    d[:, :-1] |= m[:, 1:]
    return d


class Regra:
    """A mesma regra medida na prova (ferr/fogo_regra.py). Por tipo (fogo, fumaça): abre quando o sinal
    continua por `segundos` na mesma região (tolera falhas curtas); atualiza se crescer; termina após FIM_S sem sinal."""

    def __init__(self, segundos: float = 5, ignorar: np.ndarray | None = None) -> None:
        self.lim = {FOGO: LIM_FOGO, FUMACA: LIM_FUMACA}
        self.seg = segundos
        self.min_cel = {FOGO: MIN_CEL[0], FUMACA: MIN_CEL[1]}
        self.ignorar = ignorar
        self.est = {k: {"acum": 0.0, "reg": None, "aberto": None, "ult": -1e9} for k in (FOGO, FUMACA)}

    def passo(self, p: np.ndarray, t: float, mov: np.ndarray | None = None) -> list[tuple[str, int, dict]]:
        ev = []
        for k in (FOGO, FUMACA):
            e = self.est[k]
            m = p[k] > self.lim[k]
            if self.ignorar is not None:
                m &= ~self.ignorar
            if k == FOGO and MOV_FOGO > 0 and mov is not None:
                m &= dilatar(mov > MOV_FOGO)
            ativo = m.sum() >= self.min_cel[k]
            if ativo and e["reg"] is not None and not (dilatar(dilatar(e["reg"])) & m).any():
                e["acum"] = 0.0
            if ativo:
                e["acum"] += 1.0
                e["reg"] = m
                e["ult"] = t
            else:
                e["acum"] = max(0.0, e["acum"] - 0.5)
            if e["aberto"] is None:
                if e["acum"] >= self.seg:
                    info = {"t": t, "celulas": int(e["reg"].sum()), "mascara": e["reg"].copy(), "chance": float(p[k][e["reg"]].max())}
                    e["aberto"] = {"ini": t, "max_cel": info["celulas"], "ult_atual": t}
                    ev.append(("novo", k, info))
            else:
                a = e["aberto"]
                if ativo and m.sum() > a["max_cel"] * 1.5 and t - a["ult_atual"] >= 10:
                    a["max_cel"] = int(m.sum())
                    a["ult_atual"] = t
                    ev.append(("atualiza", k, {"t": t, "celulas": int(m.sum()), "mascara": m.copy(), "chance": float(p[k][m].max())}))
                if t - e["ult"] > FIM_S:
                    ev.append(("fim", k, {"t": t}))
                    e["aberto"] = None
                    e["acum"] = 0.0
                    e["reg"] = None
        return ev


class Modelo:
    def __init__(self, threads: int = 1) -> None:
        import openvino as ov

        xml = f"{PASTA}/fogonet.onnx"
        self.rede = ov.Core().compile_model(xml, "CPU", {"INFERENCE_NUM_THREADS": threads, "PERFORMANCE_HINT": "LATENCY", "INFERENCE_PRECISION_HINT": "f32"})
        self.req = self.rede.create_infer_request()
        self.trava = threading.Lock()
        self.tempos: list[float] = []

    def chances(self, tela: np.ndarray) -> np.ndarray:
        x = tela[:, :, ::-1].astype(np.float32).transpose(2, 0, 1)[None] / 255.0
        t0 = time.perf_counter()
        with self.trava:
            self.req.infer({0: x})
            z = self.req.get_output_tensor(0).data.copy()[0]
        self.tempos = (self.tempos + [(time.perf_counter() - t0) * 1000])[-50:]
        return 1.0 / (1.0 + np.exp(-z))


def _ascii(t: str) -> str:
    import unicodedata
    return unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode()


def caixa_norm(m: np.ndarray, geo) -> list[float]:
    """Células marcadas → caixa (0 a 1) na imagem da câmera."""
    _, ox, oy, nw, nh = geo
    ys, xs = np.nonzero(m)
    x1, y1, x2, y2 = xs.min() * PASSO, ys.min() * PASSO, (xs.max() + 1) * PASSO, (ys.max() + 1) * PASSO
    f = lambda v, o, n: round(float(min(1.0, max(0.0, (v - o) / n))), 4)
    return [f(x1, ox, nw), f(y1, oy, nh), f(x2, ox, nw), f(y2, oy, nh)]


def desenhar(img: np.ndarray, marcas: dict[int, np.ndarray], geo, ignorar: np.ndarray | None = None, espessura: int = 2) -> None:
    """Marca as células com fogo (vermelho) e fumaça (amarelo) na imagem da câmera; áreas ignoradas em cinza."""
    k, ox, oy, _, _ = geo
    passo = PASSO / k

    def ret(gy, gx):
        return int((gx * PASSO - ox) / k), int((gy * PASSO - oy) / k)

    if ignorar is not None:
        sobre = img.copy()
        for gy, gx in zip(*np.nonzero(ignorar)):
            x, y = ret(gy, gx)
            cv2.rectangle(sobre, (x, y), (int(x + passo), int(y + passo)), (120, 120, 120), -1)
        cv2.addWeighted(sobre, 0.35, img, 0.65, 0, img)
    for classe, m in marcas.items():
        if m is None or not m.any():
            continue
        cor = COR_FOGO if classe == FOGO else COR_FUMACA
        sobre = img.copy()
        for gy, gx in zip(*np.nonzero(m)):
            x, y = ret(gy, gx)
            cv2.rectangle(sobre, (x, y), (int(x + passo), int(y + passo)), cor, -1)
        cv2.addWeighted(sobre, 0.25, img, 0.75, 0, img)
        ys, xs = np.nonzero(m)
        x1, y1 = ret(ys.min(), xs.min())
        x2, y2 = ret(ys.max() + 1, xs.max() + 1)
        cv2.rectangle(img, (x1, y1), (x2, y2), cor, espessura, cv2.LINE_AA)
        rot = "possivel fogo" if classe == FOGO else "possivel fumaca"
        cv2.putText(img, rot, (x1 + 3, max(14, y1 - 5)), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 3, cv2.LINE_AA)
        cv2.putText(img, rot, (x1 + 3, max(14, y1 - 5)), cv2.FONT_HERSHEY_SIMPLEX, 0.5, cor, 1, cv2.LINE_AA)


def clipe_mp4(quadros: list[np.ndarray]) -> bytes | None:
    """Vídeo curto (H.264, 640 px, ~2 q/s na reprodução). Se falhar ou ficar pesado, vai sem vídeo."""
    if len(quadros) < 2:
        return None
    try:
        h, w = quadros[0].shape[:2]
        with tempfile.TemporaryDirectory() as d:
            saida = f"{d}/c.mp4"
            cmd = ["ffmpeg", "-nostdin", "-loglevel", "error", "-threads", "1", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{w}x{h}", "-r", "2", "-i", "-",
                   "-c:v", "libx264", "-preset", "veryfast", "-crf", "30", "-pix_fmt", "yuv420p", "-movflags", "+faststart", saida]
            p = subprocess.run(cmd, input=b"".join(q.tobytes() for q in quadros), capture_output=True, timeout=30)
            if p.returncode != 0 or not os.path.exists(saida):
                return None
            dados = open(saida, "rb").read()
            return dados if len(dados) < 1_500_000 else None
    except Exception:
        return None


class FogoCamera:
    """Estado de uma câmera com detecção de fogo e fumaça. Um alerta aberto por vez (fogo e fumaça juntos)."""

    def __init__(self, segundos: float, poligonos: list) -> None:
        self.segundos = segundos
        self.poligonos = poligonos
        self.regra: Regra | None = None
        self.geo = None
        self.ignorar = None
        self.ult_t = -1e9
        self.buffer: deque = deque(maxlen=CLIPE_QUADROS)
        self.alerta: dict | None = None   # {id, classes, ini, ini_pos, max_cel}
        self.ultimas: dict[int, np.ndarray] = {}
        self.ult_chances: np.ndarray | None = None
        self.cinza_ant: np.ndarray | None = None

    def configurar(self, segundos: float, poligonos: list) -> None:
        if segundos != self.segundos or poligonos != self.poligonos:
            self.segundos, self.poligonos = segundos, poligonos
            if self.regra is not None and self.geo is not None:
                self.regra.seg = segundos
                self.ignorar = self.regra.ignorar = mascara_ignorar(poligonos, self.geo)

    def zerar(self) -> dict | None:
        """Vídeo recomeçou ou a câmera reconectou: fecha o alerta aberto (se houver) e recomeça a contagem."""
        aberto = self.alerta
        self.regra = None
        self.alerta = None
        self.buffer.clear()
        self.ultimas = {}
        self.cinza_ant = None
        return aberto

    def passo(self, modelo: Modelo, img: np.ndarray, t: float) -> list[tuple[str, dict]]:
        """t: segundos (relógio da câmera). Devolve eventos para o motor gravar: ('novo'|'atualiza'|'fim', dados)."""
        if t - self.ult_t < INTERVALO * 0.95:
            return []
        self.ult_t = t
        tela, geo = preparar(img)
        if self.regra is None or self.geo is None or self.geo[1:] != geo[1:]:
            self.geo = geo
            self.ignorar = mascara_ignorar(self.poligonos, geo)
            self.regra = Regra(self.segundos, self.ignorar)
        p = modelo.chances(tela)
        self.ult_chances = p
        cinza = cv2.cvtColor(tela, cv2.COLOR_BGR2GRAY).astype(np.float32)
        mov = np.zeros((GH, GW), np.float32)  # 1º quadro: sem movimento ainda (igual à prova)
        if self.cinza_ant is not None and self.cinza_ant.shape == cinza.shape:
            mov = np.abs(cinza - self.cinza_ant).reshape(GH, PASSO, GW, PASSO).mean((1, 3)) / 255.0
        self.cinza_ant = cinza
        pequena = img if img.shape[1] <= 640 else cv2.resize(img, (640, int(round(img.shape[0] * 640 / img.shape[1] / 2)) * 2), interpolation=cv2.INTER_AREA)
        self.buffer.append(pequena)
        saida = []
        for tipo, k, info in self.regra.passo(p, t, mov):
            if tipo == "novo":
                self.ultimas[k] = info["mascara"]
                if self.alerta is None:
                    self.alerta = {"id": None, "classes": {k}, "ini": t, "max_cel": info["celulas"], "chance": info["chance"]}
                    saida.append(("novo", self._dados(img, info, k, t, clipe=True)))
                else:
                    self.alerta["classes"].add(k)
                    saida.append(("atualiza", self._dados(img, info, k, t)))
            elif tipo == "atualiza" and self.alerta is not None:
                self.ultimas[k] = info["mascara"]
                self.alerta["max_cel"] = max(self.alerta["max_cel"], info["celulas"])
                saida.append(("atualiza", self._dados(img, info, k, t, cresceu=True)))
            elif tipo == "fim":
                self.ultimas.pop(k, None)
                if self.alerta is not None and all(self.regra.est[c]["aberto"] is None for c in (FOGO, FUMACA)):
                    saida.append(("fim", {"alerta": self.alerta, "t": t}))
                    self.alerta = None
        return saida

    def _dados(self, img: np.ndarray, info: dict, k: int, t: float, clipe: bool = False, cresceu: bool = False) -> dict:
        classes = self.alerta["classes"]
        nome = "Possível fogo e fumaça" if classes == {FOGO, FUMACA} else ("Possível fogo" if FOGO in classes else "Possível fumaça")
        caixas = {("fogo" if c == FOGO else "fumaca"): caixa_norm(m, self.geo) for c, m in self.ultimas.items() if m is not None and m.any()}
        d = {"alerta": self.alerta, "t": t, "nome": nome, "classe_nova": "fogo" if k == FOGO else "fumaca", "cresceu": cresceu,
             "celulas": info["celulas"], "chance": round(info["chance"], 3), "caixas": caixas,
             "area_pct": round(100.0 * info["celulas"] / (GH * GW), 1), "duracao": t - self.alerta["ini"],
             "imagem": img.copy(), "marcas": dict(self.ultimas)}
        if clipe:
            quadros = [q.copy() for q in self.buffer]
            for q in quadros:  # as células do alerta marcadas em todos os quadros do clipe
                desenhar(q, dict(self.ultimas), preparar(q)[1], espessura=1)
            d["quadros"] = quadros
        return d

    def foto(self, d: dict, camera: str, quando: float) -> bytes:
        """Foto do alerta: local marcado e uma faixa com câmera, tipo, data e hora."""
        foto = d["imagem"]
        desenhar(foto, d["marcas"], self.geo, self.ignorar)
        h, w = foto.shape[:2]
        data = dt.datetime.fromtimestamp(quando, dt.timezone(dt.timedelta(hours=-3))).strftime("%d/%m/%Y %H:%M:%S")
        faixa = f"{_ascii(camera)}  |  {_ascii(d['nome'])}  |  {data}"
        cv2.rectangle(foto, (0, 0), (w, 26), (0, 0, 0), -1)
        cv2.putText(foto, faixa, (8, 18), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
        ok, buf = cv2.imencode(".jpg", foto, [cv2.IMWRITE_JPEG_QUALITY, 80])
        return buf.tobytes()
