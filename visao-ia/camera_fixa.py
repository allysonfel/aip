"""A câmera do vídeo é fixa (estilo câmera de segurança)?

Compara quadros a cada 1 s com correlação de fase (cv2.phaseCorrelate) numa
versão pequena em tons de cinza: mede o deslocamento do QUADRO INTEIRO. Gente
andando mexe pouco nessa medida; câmera na mão, panorâmica ou zoom mexe muito.

Saída por vídeo: deslocamento mediano e máximo (pixels em 320 de largura) e o
veredito: fixa (mediana < 0,5 e máximo < 3), quase fixa (mediana < 1,5) ou móvel.

Uso (de visao-ia/): .venv/Scripts/python.exe camera_fixa.py video1.mp4 [video2.mp4 ...]
"""

from __future__ import annotations

import sys
from pathlib import Path

import cv2
import numpy as np


def deslocamentos(video: Path, passo_s: float = 1.0) -> list[float]:
    cap = cv2.VideoCapture(str(video))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    anterior, saida = None, []
    for i in range(0, n, max(1, int(fps * passo_s))):
        cap.set(cv2.CAP_PROP_POS_FRAMES, i)
        ok, img = cap.read()
        if not ok:
            break
        h, w = img.shape[:2]
        g = cv2.cvtColor(cv2.resize(img, (320, max(1, int(320 * h / w)))), cv2.COLOR_BGR2GRAY).astype(np.float32)
        if anterior is not None:
            (dx, dy), _ = cv2.phaseCorrelate(anterior, g)
            saida.append(float(np.hypot(dx, dy)))
        anterior = g
    cap.release()
    return saida


def veredito(ds: list[float]) -> tuple[str, float, float]:
    if not ds:
        return "sem leitura", 0.0, 0.0
    med, mx = float(np.median(ds)), float(np.max(ds))
    if med < 0.5 and mx < 3:
        return "fixa", med, mx
    if med < 1.5:
        return "quase fixa", med, mx
    return "móvel", med, mx


def main() -> None:
    for arg in sys.argv[1:]:
        v, med, mx = veredito(deslocamentos(Path(arg)))
        print(f"{Path(arg).name:48s} {v:11s} mediana {med:5.2f}  máximo {mx:6.2f}")


if __name__ == "__main__":
    main()
