"""EPI no açougue (protótipo Bonanza), passo 1: detecção.

Roda o detector de vocabulário aberto (Grounding DINO tiny, o mesmo do
autoatendimento) sobre as câmeras de EPI e guarda, quadro a quadro, onde
estão as PESSOAS e as CABEÇAS. A decisão "está de touca ou não" é feita
depois, em processar_epi.py, em cima deste cache (CLIP no recorte da cabeça),
para dar para calibrar sem rodar o detector de novo.

Uso (de dentro de visao-ia/):
    .venv/Scripts/python.exe detectar_epi.py epi-sala-cortes epi-cozinha epi-acougue epi-frios
Saída:
    casos/epi/<nome>.det.json
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import cv2
import numpy as np
import torch
from PIL import Image
from transformers import AutoModelForZeroShotObjectDetection, AutoProcessor

RAIZ = Path(__file__).resolve().parent
ORIGEM = RAIZ / "uploads" / "bonanza" / "epi"
SAIDA = RAIZ / "casos" / "epi"
FPS_ANALISE = 3
LADO_MAIOR = 960
MODELO = "IDEA-Research/grounding-dino-tiny"
TEXTO = "person. head."
LIMIAR = 0.25


def ler_video(caminho: Path) -> cv2.VideoCapture:
    # o OpenCV não abre caminho com acento ("André") no Windows: lê os bytes por um arquivo temporário curto
    cap = cv2.VideoCapture(str(caminho))
    if cap.isOpened():
        return cap
    import tempfile, shutil
    tmp = Path(tempfile.gettempdir()) / f"epi-{caminho.name}"
    shutil.copyfile(caminho, tmp)
    return cv2.VideoCapture(str(tmp))


def detectar(nome: str, proc, modelo) -> None:
    destino = SAIDA / f"{nome}.det.json"
    if destino.exists():
        print(f"[{nome}] já existe, pulando")
        return
    cap = ler_video(ORIGEM / f"{nome}.mp4")
    fps = cap.get(cv2.CAP_PROP_FPS) or 15
    passo = fps / FPS_ANALISE
    quadros, alvo, i, t0 = [], 0.0, 0, time.time()
    W = H = 0
    while True:
        ok, f = cap.read()
        if not ok:
            break
        if i + 0.5 >= alvo:
            alvo += passo
            h, w = f.shape[:2]
            k = LADO_MAIOR / max(h, w)
            f = cv2.resize(f, (int(w * k), int(h * k)))
            H, W = f.shape[:2]
            img = Image.fromarray(cv2.cvtColor(f, cv2.COLOR_BGR2RGB))
            with torch.no_grad():
                inp = proc(images=img, text=TEXTO, return_tensors="pt", size={"shortest_edge": min(H, W), "longest_edge": max(H, W)})
                o = modelo(**inp)
            r = proc.post_process_grounded_object_detection(o, inp.input_ids, threshold=LIMIAR, text_threshold=0.2, target_sizes=[(H, W)])[0]
            rot = r.get("text_labels", r.get("labels"))
            dets = [{"r": l, "s": round(s, 3), "b": [round(b[0] / W, 4), round(b[1] / H, 4), round(b[2] / W, 4), round(b[3] / H, 4)]} for b, l, s in zip(r["boxes"].tolist(), rot, r["scores"].tolist())]
            quadros.append({"t": round(i / fps, 3), "d": dets})
        i += 1
    destino.write_text(json.dumps({"video": nome, "fps_analise": FPS_ANALISE, "largura": W, "altura": H, "modelo": MODELO, "texto": TEXTO, "quadros": quadros}))
    print(f"[{nome}] pronto: {len(quadros)} quadros em {(time.time()-t0)/60:.1f} min", flush=True)


def main() -> None:
    SAIDA.mkdir(parents=True, exist_ok=True)
    proc = AutoProcessor.from_pretrained(MODELO)
    modelo = AutoModelForZeroShotObjectDetection.from_pretrained(MODELO).eval()
    for nome in sys.argv[1:]:
        detectar(nome, proc, modelo)


if __name__ == "__main__":
    main()
