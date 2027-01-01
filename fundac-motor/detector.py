"""Detector de pessoas e veículos: RF-DETR Nano (Roboflow, licença Apache 2.0), exportado para ONNX
no build e rodando no OpenVINO (Apache 2.0), só na CPU. Sem rosto e sem identificação de ninguém:
o detector só diz "pessoa" ou "veículo" e onde está na imagem."""

from __future__ import annotations

import glob
import os
import threading

import cv2
import numpy as np

PASTA = os.environ.get("MOTOR_MODELOS", "/app/modelo")
THREADS = int(os.environ.get("MOTOR_THREADS", "2"))
CONF_PESSOA = float(os.environ.get("MOTOR_CONF_PESSOA", "0.35"))
CONF_VEICULO = float(os.environ.get("MOTOR_CONF_VEICULO", "0.4"))
RESOLUCAO = 384  # entrada nativa do RF-DETR Nano (os modelos maiores dizem a sua no próprio arquivo)
MEDIA = np.array([0.485, 0.456, 0.406], dtype=np.float32)
DESVIO = np.array([0.229, 0.224, 0.225], dtype=np.float32)

# Rótulos COCO (numeração original, a mesma do RF-DETR).
CLASSES = {1: "pessoa", 2: "bicicleta", 3: "carro", 4: "moto", 6: "ônibus", 8: "caminhão"}
VEICULOS = {2, 3, 4, 6, 8}
ACESSORIOS = [27, 31, 33]  # mochila, bolsa, mala (só para a busca pela aparência)


class Detector:
    def __init__(self) -> None:
        import openvino as ov

        onnx = os.environ.get("MOTOR_ONNX") or next(iter(sorted(glob.glob(f"{PASTA}/*.onnx"))), None)
        if not onnx:
            raise RuntimeError("modelo ONNX não encontrado")
        modelo = ov.Core().compile_model(
            onnx, "CPU", {"INFERENCE_NUM_THREADS": THREADS, "PERFORMANCE_HINT": "LATENCY", "INFERENCE_PRECISION_HINT": "f32"}
        )
        self.req = modelo.create_infer_request()
        try:
            self.res = int(modelo.input(0).get_shape()[-1])
        except Exception:
            self.res = RESOLUCAO
        self.trava = threading.Lock()
        self.ids = list(CLASSES)

    def detectar(self, bgr: np.ndarray):
        """Devolve (xyxy em pixels float32, confiança, classe COCO int)."""
        h, w = bgr.shape[:2]
        rgb = cv2.cvtColor(cv2.resize(bgr, (self.res, self.res), interpolation=cv2.INTER_LINEAR), cv2.COLOR_BGR2RGB)
        x = np.ascontiguousarray(((rgb.astype(np.float32) / 255.0 - MEDIA) / DESVIO).transpose(2, 0, 1)[None])
        with self.trava:
            r = self.req.infer({0: x})
        vals = {k.get_any_name(): v for k, v in r.items()}
        lista = list(vals.values())
        caixas = vals.get("dets", lista[0])[0]
        logits = vals.get("labels", lista[1])[0]
        self._ultimo = (caixas, logits, w, h)  # para acessorios(), sem rodar a IA de novo
        prob = 1.0 / (1.0 + np.exp(-logits[:, self.ids]))
        melhor = prob.argmax(1)
        conf = prob[np.arange(len(prob)), melhor]
        classe = np.array(self.ids)[melhor]
        limiar = np.where(classe == 1, CONF_PESSOA, CONF_VEICULO)
        q = np.where(conf >= limiar)[0]
        if not len(q):
            return np.zeros((0, 4), np.float32), np.zeros(0, np.float32), np.zeros(0, int)
        cx, cy, bw, bh = caixas[q].T
        xyxy = np.stack([(cx - bw / 2) * w, (cy - bh / 2) * h, (cx + bw / 2) * w, (cy + bh / 2) * h], axis=1)
        xyxy = xyxy.clip(0, [w, h, w, h]).astype(np.float32)
        cf, cl = conf[q].astype(np.float32), classe[q]
        # NMS por grupo (pessoa / veículo)
        grupo = np.where(cl == 1, 0, 1)
        manter = []
        for g in (0, 1):
            idx = np.where(grupo == g)[0]
            if not len(idx):
                continue
            k = cv2.dnn.NMSBoxes([[float(a), float(b), float(c - a), float(d - b)] for a, b, c, d in xyxy[idx]], cf[idx].tolist(), 0.0, 0.6)
            manter += [int(idx[i]) for i in np.array(k).reshape(-1)]
        manter = np.array(sorted(manter), int)
        return xyxy[manter], cf[manter], cl[manter]

    def acessorios(self, limiar: float = 0.3) -> list[tuple]:
        """Mochila, bolsa ou mala no último quadro analisado (mesma passada da IA, sem custo extra).
        Devolve [(x1, y1, x2, y2, confiança)] em pixels."""
        if getattr(self, "_ultimo", None) is None:
            return []
        caixas, logits, w, h = self._ultimo
        prob = 1.0 / (1.0 + np.exp(-logits[:, ACESSORIOS]))
        conf = prob.max(1)
        q = np.where(conf >= limiar)[0]
        out = []
        for i in q:
            cx, cy, bw, bh = caixas[i]
            out.append((float((cx - bw / 2) * w), float((cy - bh / 2) * h), float((cx + bw / 2) * w), float((cy + bh / 2) * h), float(conf[i])))
        return out
