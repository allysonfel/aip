"""Baixa os modelos de leitura de placas (PaddleOCR oficial da PaddlePaddle, Apache 2.0) em versão fixa e confere o arquivo.
uso (na construção da imagem): python placa_modelos.py /placa"""
import hashlib, sys, urllib.request, os
import yaml

HF = "https://huggingface.co/PaddlePaddle"
ARQS = [
    ("det/inference.onnx", "PP-OCRv6_tiny_det_onnx/resolve/2ba1506c0380b8f0b03dd142459aac66d4421f6c/inference.onnx",
     "193bab7a04fca699a6c82e6abb5b81bdb28177f0abd4062552b04908dafb19f8"),
    ("rec/inference.onnx", "en_PP-OCRv5_mobile_rec_onnx/resolve/3fafbc3b5dcf93dd72add9f48368be8a3a2cd33b/inference.onnx",
     "b5f833dfc5d0eb71da397b4efa06ebeee9b431b690a47d6af40d77d8eabc557f"),
    ("rec/inference.yml", "en_PP-OCRv5_mobile_rec_onnx/resolve/3fafbc3b5dcf93dd72add9f48368be8a3a2cd33b/inference.yml", None),
]
dest = sys.argv[1]
for nome, url, sha in ARQS:
    caminho = os.path.join(dest, nome)
    os.makedirs(os.path.dirname(caminho), exist_ok=True)
    dados = urllib.request.urlopen(f"{HF}/{url}", timeout=120).read()
    if sha and hashlib.sha256(dados).hexdigest() != sha:
        raise SystemExit(f"arquivo diferente do esperado: {nome}")
    open(caminho, "wb").write(dados)
d = yaml.safe_load(open(os.path.join(dest, "rec/inference.yml")))["PostProcess"]["character_dict"]
open(os.path.join(dest, "rec/dict.txt"), "w", encoding="utf-8").write("\n".join(str(c) for c in d))
print("modelos de placa ok")
