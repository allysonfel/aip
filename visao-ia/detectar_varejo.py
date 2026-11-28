"""Casos reais de VAREJO (protótipo Bonanza): roda o detector de vocabulário
aberto (Grounding DINO tiny, Apache 2.0) sobre vídeos reais de
autoatendimento e guarda, quadro a quadro, onde estão os produtos, as mãos,
as sacolas e o cesto. A análise de eventos (item passou pelo leitor? foi
para a sacola? ficou no cesto?) é feita depois, em analisar_varejo.py, em
cima desse cache: assim dá para calibrar as regras sem rodar o detector de
novo (em CPU, ~4 s por quadro).

Vídeos: série encenada pela Intel para testar prevenção de perdas no
autoatendimento (Pexels, licença livre inclusive comercial; mesma série
usada no repositório open source intel-retail/loss-prevention).

Uso (de dentro de visao-ia/):
    PYTHONPATH=src .venv/Scripts/python.exe detectar_varejo.py fake-scan serie-32658427
Saída:
    casos/varejo/<nome>.det.json      detecções por quadro (0-1)
    casos/varejo/videos/<nome>.mp4    vídeo H.264 para o navegador
"""

from __future__ import annotations

import json
import subprocess
import sys
import time
from pathlib import Path

import cv2
import torch
from PIL import Image
from transformers import AutoModelForZeroShotObjectDetection, AutoProcessor

RAIZ = Path(__file__).resolve().parent
ORIGEM = RAIZ / "uploads" / "bonanza" / "intel"
SAIDA = RAIZ / "casos" / "varejo"
FPS_ANALISE = 3
LADO_MAIOR = 960
MODELO = "IDEA-Research/grounding-dino-tiny"
# Ordem importa só para leitura; o rótulo vem do texto que casou.
TEXTO = "grocery item. bottle. fruit. package. box. hand. plastic bag. shopping basket."
LIMIAR = 0.25


def video_web(nome: str) -> None:
    destino = SAIDA / "videos" / f"{nome}.mp4"
    if destino.exists():
        return
    destino.parent.mkdir(parents=True, exist_ok=True)
    escala = f"scale='if(gt(iw,ih),{LADO_MAIOR},-2)':'if(gt(iw,ih),-2,{LADO_MAIOR})'"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(ORIGEM / f"{nome}.mp4"), "-vf", f"{escala},fps=15", "-c:v", "libx264", "-preset", "slow", "-crf", "28", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", str(destino)],
        check=True,
    )


def detectar(nome: str, proc, modelo) -> None:
    destino = SAIDA / f"{nome}.det.json"
    if destino.exists():
        print(f"[{nome}] já existe, pulando")
        return
    cap = cv2.VideoCapture(str(ORIGEM / f"{nome}.mp4"))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    passo = fps / FPS_ANALISE
    quadros = []
    alvo, i, t0 = 0.0, 0, time.time()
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
            dets = []
            for b, l, s in zip(r["boxes"].tolist(), rot, r["scores"].tolist()):
                x1, y1, x2, y2 = b
                dets.append({"r": l, "s": round(s, 3), "b": [round(x1 / W, 4), round(y1 / H, 4), round(x2 / W, 4), round(y2 / H, 4)]})
            quadros.append({"t": round(i / fps, 3), "d": dets})
            if len(quadros) % 30 == 0:
                feito = i / max(total, 1)
                gasto = time.time() - t0
                print(f"[{nome}] {feito:.0%} · {gasto/60:.1f} min (falta ~{gasto/feito*(1-feito)/60:.0f} min)", flush=True)
        i += 1
    destino.write_text(json.dumps({"video": nome, "fps_analise": FPS_ANALISE, "largura": W, "altura": H, "modelo": MODELO, "texto": TEXTO, "quadros": quadros}))
    print(f"[{nome}] pronto: {len(quadros)} quadros em {(time.time()-t0)/60:.1f} min", flush=True)


def detectar_janela(nome: str, ini: float, fim: float, fps_fino: float, proc, modelo) -> None:
    """Análise FINA: mesmo detector, mais quadros por segundo, só num trecho
    (ex.: a passagem pelo leitor). Grava casos/varejo/<nome>.fino.json (acumula)."""
    destino = SAIDA / f"{nome}.fino.json"
    acum = json.loads(destino.read_text()) if destino.exists() else {"quadros": []}
    cap = cv2.VideoCapture(str(ORIGEM / f"{nome}.mp4"))
    feitos = {round(q["t"], 2) for q in acum["quadros"]}
    t = ini
    while t <= fim:
        cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
        ok, f = cap.read()
        if not ok:
            break
        if round(t, 2) not in feitos:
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
            dets = [{"r": l, "s": round(s_, 3), "b": [round(b[0] / W, 4), round(b[1] / H, 4), round(b[2] / W, 4), round(b[3] / H, 4)]} for b, l, s_ in zip(r["boxes"].tolist(), rot, r["scores"].tolist())]
            acum["quadros"].append({"t": round(t, 3), "d": dets})
        t += 1 / fps_fino
    acum["quadros"].sort(key=lambda q: q["t"])
    destino.write_text(json.dumps(acum))
    print(f"[{nome}] fino {ini}-{fim}s: {len(acum['quadros'])} quadros no total", flush=True)


def main() -> None:
    SAIDA.mkdir(parents=True, exist_ok=True)
    torch.set_num_threads(max(1, (torch.get_num_threads() or 4)))
    proc = AutoProcessor.from_pretrained(MODELO)
    modelo = AutoModelForZeroShotObjectDetection.from_pretrained(MODELO).eval()
    for arg in sys.argv[1:]:
        if ":" in arg:  # nome:ini:fim:fps -> análise fina de um trecho
            nome, ini, fim, fps_fino = arg.split(":")
            detectar_janela(nome, float(ini), float(fim), float(fps_fino), proc, modelo)
            continue
        video_web(arg)
        detectar(arg, proc, modelo)


if __name__ == "__main__":
    main()
