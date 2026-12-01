"""Detector RÁPIDO de produto e mão (RF-DETR nano treinado com os rótulos do
Grounding DINO, rodando em OpenVINO na CPU). Substitui o detectar_varejo.py no
tempo real: grava o mesmo formato de cache, então visao.py não muda.

Pesquisa de 2026-12-01: Grounding DINO só como rotulador offline; no terminal,
detector pequeno Apache 2.0 (RF-DETR) em OpenVINO.

Uso (de visao-ia/):
    .venv/Scripts/python.exe detectar_rapido.py [--fps 10] [--modelo caminho.xml] [--saida pasta] video1 video2 ...
Saída: <saida>/<video>.det.json (padrão casos/varejo-rapido/), com o tempo
medido por quadro.

O OpenVINO (C++) não abre caminho com acento no Windows ("André"): o modelo é
lido pelo caminho curto do Windows quando preciso (curto()).
"""

from __future__ import annotations

import argparse
import ctypes
import json
import time
from pathlib import Path

import cv2
import numpy as np
import openvino as ov

RAIZ = Path(__file__).resolve().parent
ORIGEM = RAIZ / "uploads" / "bonanza" / "intel"
MODELO = RAIZ / "treino" / "rfdetr-produto" / "openvino" / "rfdetr-produto.xml"
LADO = 384  # resolução do RF-DETR nano
MEDIA = np.array([0.485, 0.456, 0.406], dtype=np.float32)
DESVIO = np.array([0.229, 0.224, 0.225], dtype=np.float32)
# Nome do cache igual ao do Grounding DINO, para visao.rotulo() entender
NOMES = {"produto": "grocery item", "mao": "hand"}


def curto(p: Path) -> str:
    """Caminho curto 8.3 do Windows (sem acento) para bibliotecas em C++."""
    try:
        buf = ctypes.create_unicode_buffer(1024)
        if ctypes.windll.kernel32.GetShortPathNameW(str(p), buf, 1024):
            return buf.value
    except AttributeError:
        pass
    return str(p)


class DetectorRapido:
    def __init__(self, xml: Path = MODELO, classes: list[str] | None = None, limiar: float = 0.15) -> None:
        nucleo = ov.Core()
        m = nucleo.read_model(curto(xml))
        m.reshape([1, 3, LADO, LADO])
        self.rede = nucleo.compile_model(m, "CPU", {"PERFORMANCE_HINT": "LATENCY"})
        meta = xml.with_suffix(".json")
        self.classes = classes or (json.loads(meta.read_text(encoding="utf-8"))["classes"] if meta.exists() else ["produto", "mao"])
        self.limiar = limiar
        # saídas pela posição: caixas [1,300,4] (cx,cy,w,h 0-1) e notas [1,300,C]
        shapes = [tuple(o.get_partial_shape().to_shape()) for o in self.rede.outputs]
        self.i_caixas = next(i for i, s in enumerate(shapes) if s[-1] == 4)
        self.i_notas = 1 - self.i_caixas

    def detectar(self, img_bgr: np.ndarray) -> list[dict]:
        x = cv2.resize(cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB), (LADO, LADO)).astype(np.float32) / 255.0
        x = ((x - MEDIA) / DESVIO).transpose(2, 0, 1)[None]
        out = self.rede(x)
        caixas, notas = out[self.i_caixas][0], 1 / (1 + np.exp(-out[self.i_notas][0]))
        saida = []
        for q, c in zip(*np.where(notas >= self.limiar)):
            if c >= len(self.classes) or self.classes[c] not in NOMES:
                continue
            cx, cy, w, h = caixas[q]
            b = [max(0.0, cx - w / 2), max(0.0, cy - h / 2), min(1.0, cx + w / 2), min(1.0, cy + h / 2)]
            saida.append({"r": NOMES[self.classes[c]], "s": round(float(notas[q, c]), 3), "b": [round(float(v), 4) for v in b]})
        return saida


def processar(det: DetectorRapido, nome: str, fps: float, saida: Path) -> None:
    cap = cv2.VideoCapture(str(ORIGEM / f"{nome}.mp4"))
    fps_video = cap.get(cv2.CAP_PROP_FPS) or 30
    passo = max(1, round(fps_video / fps))
    quadros, tempos, i = [], [], 0
    while True:
        ok, img = cap.read()
        if not ok:
            break
        if i % passo == 0:
            t0 = time.perf_counter()
            d = det.detectar(img)
            tempos.append(time.perf_counter() - t0)
            quadros.append({"t": round(i / fps_video, 3), "d": d})
        i += 1
    cap.release()
    ms = 1000 * float(np.mean(tempos)) if tempos else 0.0
    dados = {"video": nome, "fps_analise": round(fps_video / passo, 2), "modelo": "rfdetr-nano (treinado com rótulos do Grounding DINO) em OpenVINO", "ms_por_quadro": round(ms, 1), "quadros": quadros}
    saida.mkdir(parents=True, exist_ok=True)
    (saida / f"{nome}.det.json").write_text(json.dumps(dados, separators=(",", ":")), encoding="utf-8")
    print(f"{nome}: {len(quadros)} quadros a {dados['fps_analise']} q/s, {ms:.1f} ms por quadro")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("videos", nargs="+")
    ap.add_argument("--fps", type=float, default=10)
    ap.add_argument("--modelo", type=Path, default=MODELO)
    ap.add_argument("--saida", type=Path, default=RAIZ / "casos" / "varejo-rapido")
    ap.add_argument("--limiar", type=float, default=0.15)
    a = ap.parse_args()
    det = DetectorRapido(a.modelo, limiar=a.limiar)
    for v in a.videos:
        processar(det, v, a.fps, a.saida)


if __name__ == "__main__":
    main()
