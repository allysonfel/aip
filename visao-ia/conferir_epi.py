"""Folha de conferência do EPI: quadros do vídeo com as caixas e a nota de touca
de cada pessoa, para comparar com o gabarito a olho.

Uso: .venv/Scripts/python.exe conferir_epi.py epi-cozinha [saida.jpg]
"""

import json
import shutil
import sys
import tempfile
from pathlib import Path

import cv2
import numpy as np

RAIZ = Path(__file__).resolve().parent
COR = {"com": (94, 197, 34), "sem": (54, 65, 255), "?": (163, 163, 163)}


def main() -> None:
    nome = sys.argv[1]
    saida = Path(sys.argv[2]) if len(sys.argv) > 2 else RAIZ / "casos" / "epi" / f"{nome}-conferencia.jpg"
    d = json.loads((RAIZ.parent / "public" / "bonanza" / "epi" / nome / "dados.json").read_text(encoding="utf-8"))
    src = RAIZ / "uploads" / "bonanza" / "epi" / f"{nome}.mp4"
    tmp = Path(tempfile.gettempdir()) / f"conf-{nome}.mp4"
    shutil.copyfile(src, tmp)
    cap = cv2.VideoCapture(str(tmp))
    qs = d["quadros"]
    passo = max(1, len(qs) // 12)
    tiles = []
    for q in qs[::passo][:12]:
        cap.set(cv2.CAP_PROP_POS_MSEC, q["t"] * 1000)
        ok, img = cap.read()
        if not ok:
            continue
        H, W = img.shape[:2]
        for p in q["p"]:
            b = [int(p["b"][0] * W), int(p["b"][1] * H), int(p["b"][2] * W), int(p["b"][3] * H)]
            c = [int(p["c"][0] * W), int(p["c"][1] * H), int(p["c"][2] * W), int(p["c"][3] * H)]
            cv2.rectangle(img, b[:2], b[2:], COR[p["s"]], 3)
            cv2.rectangle(img, c[:2], c[2:], (255, 255, 0), 2)
            cv2.putText(img, f"#{p['id']} {p.get('p', '-')}", (b[0], max(20, b[1] - 6)), cv2.FONT_HERSHEY_SIMPLEX, 0.8, COR[p["s"]], 2)
        cv2.putText(img, f"{q['t']:.1f}s", (10, 34), cv2.FONT_HERSHEY_SIMPLEX, 1.1, (0, 255, 255), 3)
        tiles.append(cv2.resize(img, (640, int(640 * H / W))))
    while len(tiles) % 3:
        tiles.append(np.zeros_like(tiles[0]))
    linhas = [np.hstack(tiles[i:i + 3]) for i in range(0, len(tiles), 3)]
    saida.write_bytes(cv2.imencode(".jpg", np.vstack(linhas), [cv2.IMWRITE_JPEG_QUALITY, 70])[1].tobytes())
    print(saida)


if __name__ == "__main__":
    main()
