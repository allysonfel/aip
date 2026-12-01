"""Treina o detector rápido (RF-DETR nano, Apache 2.0) com a base montada por
montar_base_detector.py (rótulos do Grounding DINO: produto e mão).

Em CPU (sem placa de vídeo), ~10 a 20 min por época. Guarda os pesos em
treino/rfdetr-produto/ (checkpoint_best_total.pth é o melhor na validação).

Uso (de visao-ia/): .venv/Scripts/python.exe treinar_detector.py [épocas]
"""

from __future__ import annotations

import sys
from pathlib import Path

from rfdetr import RFDETRNano

RAIZ = Path(__file__).resolve().parent
BASE = RAIZ / "treino" / "base-detector"
SAIDA = RAIZ / "treino" / "rfdetr-produto"


def main() -> None:
    # A tabela de fim de época (rich) quebra no console cp1252 do Windows:
    # rodar com PYTHONUTF8=1 e saída em UTF-8.
    for s in (sys.stdout, sys.stderr):
        s.reconfigure(encoding="utf-8", errors="replace")
    epocas = int(sys.argv[1]) if len(sys.argv) > 1 else 12
    base = Path(sys.argv[2]) if len(sys.argv) > 2 else BASE
    saida = Path(sys.argv[3]) if len(sys.argv) > 3 else SAIDA
    saida.mkdir(parents=True, exist_ok=True)
    modelo = RFDETRNano()  # parte dos pesos pré-treinados no COCO
    modelo.train(
        dataset_dir=str(base),
        output_dir=str(saida),
        epochs=epocas,
        batch_size=4,
        grad_accum_steps=2,
        lr=1e-4,
        num_workers=2,
        checkpoint_interval=1,
        tensorboard=False,
        early_stopping=True,
        early_stopping_patience=4,
        accelerator="cpu",
        progress_bar=False,
        seed=7,
    )


if __name__ == "__main__":
    main()
