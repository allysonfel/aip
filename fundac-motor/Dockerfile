# Motor de IA da Central FUNDAC. Só CPU. Roda como serviço separado, com limite de CPU e memória
# definido no Coolify. Tem o próprio servidor de vídeo (mediamtx) escutando só dentro do contêiner.

# Etapa 1: exporta o detector RF-DETR Nano (licença Apache 2.0) para ONNX. O torch não vai para a imagem final.
FROM python:3.11-slim AS exportar
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch torchvision \
    && pip install --no-cache-dir "rfdetr>=1.11.2,<2" onnx onnxscript onnxsim
RUN python -c "from rfdetr import RFDETRNano; RFDETRNano(device='cpu').export(output_dir='/modelo')" > /tmp/export.log 2>&1 \
    && ls -la /modelo/*.onnx && pip show rfdetr | grep -iE '^(version|license)' > /modelo/LICENCAS.txt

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
COPY fundac-motor/*.py ./
ENV TZ=UTC PYTHONUNBUFFERED=1 MOTOR_THREADS=2 OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
EXPOSE 8000
CMD ["python", "motor.py"]
