"""Baixa do arquivo oficial google/siglip2-base-patch16-224 (Google; código Apache 2.0, pesos CC BY 4.0) só a parte de imagem
e monta o modelo OpenVINO. Usado na construção da imagem do motor. uso: python siglip_pesos.py <saida.xml>"""
import json, struct, sys, urllib.request
import numpy as np

URL = "https://huggingface.co/google/siglip2-base-patch16-224/resolve/75de2d55ec2d0b4efc50b3e9ad70dba96a7b2fa2/model.safetensors"


def faixa(a: int, b: int) -> bytes:
    req = urllib.request.Request(URL, headers={"Range": f"bytes={a}-{b - 1}"})
    with urllib.request.urlopen(req, timeout=600) as r:
        dados = r.read()
    assert len(dados) == b - a, (len(dados), b - a)
    return dados


n = struct.unpack("<Q", faixa(0, 8))[0]
h = json.loads(faixa(8, 8 + n))
base = 8 + n
vis = {k: v for k, v in h.items() if k.startswith("vision_model.")}
a0 = min(v["data_offsets"][0] for v in vis.values())
b0 = max(v["data_offsets"][1] for v in vis.values())
bloco = faixa(base + a0, base + b0)
W = {}
for k, v in vis.items():
    a, b = v["data_offsets"]
    assert v["dtype"] == "F32"
    W[k] = np.frombuffer(bloco[a - a0:b - a0], np.float32).reshape(v["shape"])
import openvino as ov
from siglip_ov import montar
ov.save_model(montar(W), sys.argv[1], compress_to_fp16=True)
print("SigLIP 2 (imagem) montado:", sys.argv[1], len(W), "tensores")
