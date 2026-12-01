"""Detecção de mãos em vídeos de autoatendimento usando MediaPipe Hand Landmarker
(Tasks API, licença Apache 2.0) em CPU.

Usado no protótipo Bonanza para rastrear a trajetória das mãos do cliente
(pegar produto, passar pelo leitor e soltar na sacola) e estimar se a mão está
aberta ou fechada/segurando algum item.
"""

from __future__ import annotations

import math
from pathlib import Path
from typing import Any

import cv2
import mediapipe as mp
from mediapipe.tasks.python import BaseOptions
from mediapipe.tasks.python.vision import (
    HandLandmarker,
    HandLandmarkerOptions,
    RunningMode,
)

RAIZ_VISAO = Path(__file__).resolve().parents[3]
MODELO_PADRAO = RAIZ_VISAO / "models" / "mediapipe" / "hand_landmarker.task"

# Índices dos marcos (landmarks) do MediaPipe Hands:
# 0 = pulso, 9 = base do dedo médio (MCP), 8/12/16/20 = pontas dos dedos.
INDICE_PULSO = 0
INDICE_BASE_MEDIO = 9
INDICES_PONTAS = (8, 12, 16, 20)

# Limites empíricos da razão (distância média das pontas ao pulso / tamanho da palma):
# mão aberta fica perto de 1.8 ou mais; mão fechada/segurando cai perto de 0.9 ou menos.
RAZAO_ABERTA = 1.8
RAZAO_FECHADA = 0.9


def fechamento(pts: list[list[float]]) -> float:
    """Estima o grau de fechamento da mão de 0.0 (aberta) a 1.0 (fechada/segurando).

    Fórmula:
        1. Calcula o tamanho da palma: d_palma = distancia(ponto 0, ponto 9).
        2. Calcula a distância média das pontas dos dedos (8, 12, 16, 20) ao pulso (0):
           d_pontas = media(distancia(ponto 0, ponto i) para i em [8, 12, 16, 20]).
        3. Calcula a razão adimensional: razao = d_pontas / d_palma.
        4. Converte linearmente para [0, 1]:
           fechamento = clamp((1.8 - razao) / (1.8 - 0.9), 0.0, 1.0).

    Retorna 0.0 se a lista não tiver os 21 pontos ou se d_palma for nulo.
    """
    if len(pts) < 21:
        return 0.0

    x0, y0 = pts[INDICE_PULSO]
    x9, y9 = pts[INDICE_BASE_MEDIO]
    d_palma = math.hypot(x9 - x0, y9 - y0)
    if d_palma <= 1e-6:
        return 0.0

    soma_pontas = 0.0
    for idx in INDICES_PONTAS:
        xi, yi = pts[idx]
        soma_pontas += math.hypot(xi - x0, yi - y0)
    d_pontas = soma_pontas / len(INDICES_PONTAS)

    razao = d_pontas / d_palma
    valor = (RAZAO_ABERTA - razao) / (RAZAO_ABERTA - RAZAO_FECHADA)
    return round(max(0.0, min(1.0, valor)), 4)


class DetectorMaos:
    """Detector de mãos baseado em MediaPipe HandLandmarker em modo VIDEO."""

    def __init__(
        self,
        caminho_modelo: str | Path = MODELO_PADRAO,
        num_hands: int = 4,
        conf_deteccao: float = 0.3,
        conf_presenca: float = 0.3,
        conf_rastreio: float = 0.3,
    ) -> None:
        caminho = Path(caminho_modelo)
        if not caminho.exists():
            raise FileNotFoundError(f"Modelo MediaPipe não encontrado: {caminho}")

        # Usa model_asset_buffer em vez de model_asset_path porque a biblioteca C++
        # do MediaPipe no Windows falha ao abrir caminhos com caracteres acentuados.
        opcoes = HandLandmarkerOptions(
            base_options=BaseOptions(model_asset_buffer=caminho.read_bytes()),
            running_mode=RunningMode.VIDEO,
            num_hands=num_hands,
            min_hand_detection_confidence=conf_deteccao,
            min_hand_presence_confidence=conf_presenca,
            min_tracking_confidence=conf_rastreio,
        )
        self._detector = HandLandmarker.create_from_options(opcoes)
        self._ultimo_t_ms = -1

    def detectar(self, img_bgr: Any, t_ms: int | float) -> list[dict[str, Any]]:
        """Detecta mãos em um quadro BGR no instante t_ms (em milissegundos).

        Retorna lista de dicionários com:
            - caixa: [x1, y1, x2, y2] normalizado em 0-1 (4 casas)
            - s: confiança da detecção (arredondada a 4 casas)
            - lado: "Left" ou "Right"
            - pts: 21 pontos [x, y] normalizados em 0-1 (4 casas)
        """
        ts = int(round(t_ms))
        if ts <= self._ultimo_t_ms:
            ts = self._ultimo_t_ms + 1
        self._ultimo_t_ms = ts

        img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
        mp_img = mp.Image(image_format=mp.ImageFormat.SRGB, data=img_rgb)
        resultado = self._detector.detect_for_video(mp_img, ts)

        maos: list[dict[str, Any]] = []
        if not resultado.hand_landmarks:
            return maos

        for i, marcos in enumerate(resultado.hand_landmarks):
            pts = [
                [round(float(p.x), 4), round(float(p.y), 4)]
                for p in marcos
            ]
            xs = [p[0] for p in pts]
            ys = [p[1] for p in pts]
            x1 = round(max(0.0, min(1.0, min(xs))), 4)
            y1 = round(max(0.0, min(1.0, min(ys))), 4)
            x2 = round(max(0.0, min(1.0, max(xs))), 4)
            y2 = round(max(0.0, min(1.0, max(ys))), 4)

            lado = "Unknown"
            score = 0.0
            if resultado.handedness and i < len(resultado.handedness) and resultado.handedness[i]:
                cat = resultado.handedness[i][0]
                lado = str(cat.category_name or "Unknown")
                score = round(float(cat.score), 4)

            maos.append(
                {
                    "caixa": [x1, y1, x2, y2],
                    "s": score,
                    "lado": lado,
                    "pts": pts,
                }
            )
        return maos

    def close(self) -> None:
        self._detector.close()

    def __enter__(self) -> DetectorMaos:
        return self

    def __exit__(self, exc_type: Any, exc_val: Any, exc_tb: Any) -> None:
        self.close()
