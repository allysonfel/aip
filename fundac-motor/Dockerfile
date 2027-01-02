# Motor de IA da Central FUNDAC. Só CPU. Roda como serviço separado, com limite de CPU e memória
# definido no Coolify. Tem o próprio servidor de vídeo (mediamtx) escutando só dentro do contêiner.

# Etapa 1: exporta o detector RF-DETR Nano (licença Apache 2.0) para ONNX. O torch não vai para a imagem final.
FROM python:3.11-slim AS exportar
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch torchvision \
    && pip install --no-cache-dir "rfdetr>=1.11.2,<2" onnx onnxscript onnxsim
RUN python -c "from rfdetr import RFDETRNano; RFDETRNano(device='cpu').export(output_dir='/modelo')" > /tmp/export.log 2>&1 \
    && ls -la /modelo/*.onnx && pip show rfdetr | grep -iE '^(version|license)' > /modelo/LICENCAS.txt

# Etapa 1b: parte de imagem do SigLIP 2 base/16 (Google; código Apache 2.0, pesos CC BY 4.0), baixada do arquivo oficial
# (versão fixa) e montada no OpenVINO. Usada só para a aparência da roupa (busca pela roupa); sem rosto, sem identificar ninguém.
FROM python:3.11-slim AS siglip
WORKDIR /b
RUN pip install --no-cache-dir "openvino>=2025.0" numpy
COPY fundac-motor/siglip_ov.py fundac-motor/siglip_pesos.py ./
RUN mkdir -p /siglip && python siglip_pesos.py /siglip/siglip_visao.xml \
    && printf "SigLIP 2 base/16 (google/siglip2-base-patch16-224): codigo Apache 2.0, pesos CC BY 4.0 (Google)\n" > /siglip/LICENCA-SIGLIP.txt

# Etapa 1c: leitura de placas. Modelos oficiais da PaddlePaddle (PaddleOCR), licença Apache 2.0 no código e nos pesos,
# baixados em versão fixa (com conferência do arquivo). Detecção de texto PP-OCRv6 tiny e leitura en_PP-OCRv5 mobile.
FROM python:3.11-slim AS placa
RUN pip install --no-cache-dir pyyaml
WORKDIR /b
COPY fundac-motor/placa_modelos.py ./
RUN python placa_modelos.py /placa \
    && printf "PaddleOCR (PaddlePaddle): PP-OCRv6_tiny_det e en_PP-OCRv5_mobile_rec, codigo e pesos Apache 2.0\nhttps://huggingface.co/PaddlePaddle\n" > /placa/LICENCA-PLACAS.txt

# Servidor de vídeo (MIT), a mesma versão do mediamtx que já roda na VPS.
FROM bluenviron/mediamtx:1.15.3 AS mediamtx

# Etapa 2: imagem final.
FROM python:3.11-slim
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY fundac-motor/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY --from=mediamtx /mediamtx /usr/local/bin/mediamtx
COPY --from=exportar /modelo /app/modelo
COPY --from=siglip /siglip /app/modelo
COPY --from=placa /placa /app/placa
COPY fundac-motor/*.py fundac-motor/textos_siglip.npz ./
# Etapa 5: fumaça e fogo. Modelo próprio (FogoNet, ~3 MB), treinado do zero pela AIP só com dados de licença comercial
# (D-Fire/AoF CC0, Pyro-SDIS Apache 2.0, MEVA CC BY 4.0, Wikimedia Commons CC0/CC BY/CC BY-SA). Sem Ultralytics.
# O arquivo do modelo fica no volume do motor (/dados/fogo/fogonet.onnx), fora do repositório; aqui vai só a licença.
COPY fundac-motor/fogo/LICENCA.txt /app/LICENCA-FOGO.txt
ENV TZ=UTC PYTHONUNBUFFERED=1 MOTOR_THREADS=2 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
EXPOSE 8000
CMD ["python", "motor.py"]
