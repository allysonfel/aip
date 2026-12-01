"""Exporta o RF-DETR treinado (treinar_detector.py) para OpenVINO, em FP32 e
INT8 (quantizado com o NNCF usando quadros da validação), e mede a velocidade
de cada um nesta CPU.

Uso (de visao-ia/): .venv/Scripts/python.exe exportar_detector.py [checkpoint.pth]
Saída: treino/rfdetr-produto/openvino/rfdetr-produto.xml (FP32),
       rfdetr-produto-int8.xml, e .json com as classes de cada um.
"""

from __future__ import annotations

import json
import shutil
import sys
import tempfile
import time
from pathlib import Path

import cv2
import numpy as np
import openvino as ov

from detectar_rapido import DESVIO, LADO, MEDIA, curto

RAIZ = Path(__file__).resolve().parent
TREINO = RAIZ / "treino" / "rfdetr-produto"
SAIDA = TREINO / "openvino"
BASE = RAIZ / "treino" / "base-detector"


def preparar(img_bgr: np.ndarray) -> np.ndarray:
    x = cv2.resize(cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB), (LADO, LADO)).astype(np.float32) / 255.0
    return ((x - MEDIA) / DESVIO).transpose(2, 0, 1)[None]


def velocidade(modelo: ov.Model, n: int = 40) -> float:
    rede = ov.Core().compile_model(modelo, "CPU", {"PERFORMANCE_HINT": "LATENCY"})
    x = np.random.rand(1, 3, LADO, LADO).astype(np.float32)
    for _ in range(5):
        rede(x)
    t = time.perf_counter()
    for _ in range(n):
        rede(x)
    return 1000 * (time.perf_counter() - t) / n


def main() -> None:
    from rfdetr import RFDETRNano

    ck = Path(sys.argv[1]) if len(sys.argv) > 1 else next((TREINO / n for n in ("checkpoint_best_ema.pth", "checkpoint_best_total.pth", "checkpoint_best_regular.pth") if (TREINO / n).exists()), None)
    if ck is None:
        ck = max(TREINO.glob("checkpoint*.pth"), key=lambda p: p.stat().st_mtime)
    print("checkpoint:", ck.name)
    cats = json.loads((BASE / "train" / "_annotations.coco.json").read_text(encoding="utf-8"))["categories"]
    classes = [c["name"] for c in sorted(cats, key=lambda c: c["id"])]  # índice da saída = id da categoria

    # Exporta numa pasta temporária sem acento (o OpenVINO em C++ não abre "André")
    tmp = Path(tempfile.mkdtemp())
    modelo = RFDETRNano(pretrain_weights=str(ck))
    xml_tmp = Path(modelo.export(output_dir=curto(tmp), format="openvino", verbose=False))
    m = ov.Core().read_model(str(xml_tmp))
    m.reshape([1, 3, LADO, LADO])
    n_saida = [o.get_partial_shape().to_shape()[-1] for o in m.outputs]
    print("saídas:", n_saida, "classes:", classes)

    SAIDA.mkdir(parents=True, exist_ok=True)
    ov.save_model(m, str(tmp / "fp32.xml"))
    # INT8: calibração com até 150 quadros da validação
    import nncf

    imgs = sorted((BASE / "valid").glob("*.jpg"))[::3][:150]
    calib = nncf.Dataset(imgs, lambda p: preparar(cv2.imdecode(np.fromfile(str(p), np.uint8), cv2.IMREAD_COLOR)))
    q = nncf.quantize(m, calib, preset=nncf.QuantizationPreset.MIXED, model_type=nncf.ModelType.TRANSFORMER, subset_size=len(imgs))
    ov.save_model(q, str(tmp / "int8.xml"))
    for nome, arq in (("rfdetr-produto", "fp32"), ("rfdetr-produto-int8", "int8")):
        for ext in (".xml", ".bin"):
            shutil.copyfile(tmp / f"{arq}{ext}", SAIDA / f"{nome}{ext}")
        (SAIDA / f"{nome}.json").write_text(json.dumps({"classes": classes, "checkpoint": ck.name}, ensure_ascii=False), encoding="utf-8")
    shutil.rmtree(tmp, ignore_errors=True)
    print(f"FP32: {velocidade(m):.1f} ms/quadro | INT8: {velocidade(q):.1f} ms/quadro (com o treino {'rodando' if len(sys.argv) > 2 else 'parado ou não'})")


if __name__ == "__main__":
    main()
