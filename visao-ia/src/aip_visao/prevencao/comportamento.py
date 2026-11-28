"""Análise de comportamento no alto valor: postura e depois IA de imagem.

Mesmo fluxo do Intel Behavioral Analysis + BA Orchestrator (Apache-2.0):
  1. enquanto a pessoa está numa zona de ALTO_VALOR, guarda um recorte dela
     por segundo (até `quadros_por_visita`);
  2. a cada recorte novo, roda a postura nos últimos recortes e testa os
     padrões do padroes.yaml (filtro barato, sem IA de imagem);
  3. só se o padrão bater com confiança suficiente, manda 4 quadros-chave à
     IA de imagem, que confirma ou descarta ("suspeito" + confiança >= 0,7).

A IA de imagem só vê recortes de quem já acionou o filtro de postura (pouca
imagem sai da loja). Sem chave do Groq, a análise para no filtro de postura e
não gera alerta (o resultado fica como "sem_confirmacao").
"""

from __future__ import annotations

import base64
import json
import os
import re
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field

import cv2
import numpy as np

from .postura import AvaliadorPadroes, ExtratorPostura, Pose

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
# Depois de consultar a IA numa visita, só consulta de novo após este número
# de recortes novos (a Intel consulta a cada quadro; aqui economiza chamadas).
IA_INTERVALO_RECORTES = 5
MARGEM_RECORTE = 0.12


@dataclass
class Recorte:
    ts: float
    imagem: np.ndarray  # BGR, recorte da pessoa
    caixa: tuple[float, float, float, float]  # px no quadro inteiro
    pose: Pose | None


@dataclass
class Visita:
    pessoa_id: int
    zona_id: str
    entrada_ts: float
    recortes: list[Recorte] = field(default_factory=list)
    ultimo_recorte_ts: float = float("-inf")
    recortes_desde_ia: int = IA_INTERVALO_RECORTES
    encerrada: bool = False  # já deu "suspeito": para de analisar


@dataclass
class ResultadoPostura:
    pessoa_id: int
    zona_id: str
    ts: float
    status: str  # suspeito | nao_suspeito | sem_confirmacao
    confianca: float
    mensagem: str
    quadros: int
    padrao: str
    evidencias: list[Recorte] = field(default_factory=list)


def montar_grade(imagens: list[np.ndarray], lado: int) -> np.ndarray:
    """Até 4 recortes, cada um cabendo em lado x lado, numa grade 2x2."""
    celulas = []
    for im in imagens:
        h, w = im.shape[:2]
        f = min(1.0, lado / max(h, w))
        im = cv2.resize(im, (max(1, int(w * f)), max(1, int(h * f))), interpolation=cv2.INTER_AREA)
        cel = np.full((lado, lado, 3), 255, np.uint8)
        y, x = (lado - im.shape[0]) // 2, (lado - im.shape[1]) // 2
        cel[y:y + im.shape[0], x:x + im.shape[1]] = im
        celulas.append(cel)
    while len(celulas) < 4:
        celulas.append(np.full((lado, lado, 3), 255, np.uint8))
    return np.vstack([np.hstack(celulas[:2]), np.hstack(celulas[2:4])])


class ClienteIaImagem:
    def __init__(self, cfg: dict) -> None:
        self.cfg = cfg
        self.chave = os.environ.get("GROQ_API_KEY", "").strip()
        self.chamadas = 0
        self.esperas = 0

    @property
    def disponivel(self) -> bool:
        return bool(self.chave)

    def analisar(self, imagens: list[np.ndarray], instrucao: str) -> dict | None:
        if not self.chave:
            return None
        # O modelo do Groq aceita até 3 imagens; a Intel manda 4 quadros. Os
        # quadros vão juntos numa grade 2x2 (na ordem do tempo), numa imagem só.
        grade = montar_grade(imagens[:4], int(self.cfg.get("tamanho_max_imagem", 256)))
        ok, jpg = cv2.imencode(".jpg", grade, [cv2.IMWRITE_JPEG_QUALITY, 85])
        if not ok:
            return None
        aviso = f"The image is a grid of {min(4, len(imagens))} sequential frames of the same person (left to right, top to bottom).\n\n"
        conteudo: list[dict] = [
            {"type": "text", "text": aviso + instrucao},
            {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64," + base64.b64encode(jpg.tobytes()).decode()}},
        ]
        corpo = {
            "model": self.cfg.get("modelo", "qwen/qwen3.8-27b"),
            "temperature": self.cfg.get("temperatura", 0.1),
            "max_tokens": self.cfg.get("max_tokens", 120),
            "reasoning_effort": "none",
            "messages": [{"role": "user", "content": conteudo}],
        }
        dados = json.dumps(corpo).encode()
        cab = {"Authorization": f"Bearer {self.chave}", "Content-Type": "application/json", "User-Agent": "aip-visao/1.0"}
        texto = None
        # No máximo 2 tentativas: a segunda só se o Groq pedir para esperar
        # (limite por minuto), respeitando o tempo que ele indicar (até 20 s).
        for tentativa in range(2):
            self.chamadas += 1
            try:
                with urllib.request.urlopen(urllib.request.Request(GROQ_URL, data=dados, headers=cab), timeout=float(self.cfg.get("tempo_limite_s", 30))) as r:
                    texto = json.loads(r.read())["choices"][0]["message"]["content"]
                break
            except urllib.error.HTTPError as e:
                if e.code == 429 and tentativa == 0:
                    espera = min(20.0, float(e.headers.get("retry-after") or 10))
                    self.esperas += 1
                    time.sleep(espera)
                    continue
                print(f"  [ia] falhou: HTTP {e.code}")
                return None
            except (urllib.error.URLError, TimeoutError, KeyError, ValueError) as e:
                print(f"  [ia] falhou: {type(e).__name__}")
                return None
        if texto is None:
            return None
        m = re.search(r"\{.*\}", texto, re.S)
        try:
            return json.loads(m.group(0)) if m else None
        except ValueError:
            return None


class OrquestradorPostura:
    def __init__(self, padroes_cfg: dict, quadros_por_visita: int = 15, intervalo_s: float = 1.0, extrator: ExtratorPostura | None = None) -> None:
        self.padroes = {k: v for k, v in (padroes_cfg.get("padroes") or {}).items() if v.get("ligado", True)}
        self.ia = ClienteIaImagem(padroes_cfg.get("ia_imagem") or {})
        self.max_recortes = quadros_por_visita
        self.intervalo_s = intervalo_s
        self.extrator = extrator or ExtratorPostura()
        self.avaliador = AvaliadorPadroes()
        self.visitas: dict[tuple[int, str], Visita] = {}
        self.poses_calculadas = 0

    # chamados pelo adaptador de regras (ação "escalar")
    def iniciar(self, pessoa_id: int, zona_id: str, ts: float) -> None:
        self.visitas[(pessoa_id, zona_id)] = Visita(pessoa_id, zona_id, ts)

    def parar(self, pessoa_id: int, zona_id: str) -> None:
        self.visitas.pop((pessoa_id, zona_id), None)

    def parar_todos(self, pessoa_id: int) -> None:
        for k in [k for k in self.visitas if k[0] == pessoa_id]:
            self.visitas.pop(k)

    def observar(self, ts: float, imagem_bgr: np.ndarray, caixas: dict[int, tuple[float, float, float, float]]) -> list[ResultadoPostura]:
        """Chamado a cada quadro analisado. Devolve resultados prontos."""
        pendentes = [v for v in self.visitas.values() if not v.encerrada and v.pessoa_id in caixas and ts - v.ultimo_recorte_ts >= self.intervalo_s]
        if not pendentes:
            return []
        h, w = imagem_bgr.shape[:2]
        rgb = cv2.cvtColor(imagem_bgr, cv2.COLOR_BGR2RGB)
        poses = self.extrator.poses(rgb, [caixas[v.pessoa_id] for v in pendentes])
        self.poses_calculadas += len(poses)
        resultados = []
        for v, pose in zip(pendentes, poses):
            x1, y1, x2, y2 = caixas[v.pessoa_id]
            # Recorte com folga e pelo menos 3:4 (largura:altura): a mão e a
            # prateleira ao lado entram na imagem que vai para a IA.
            my = (y2 - y1) * MARGEM_RECORTE
            meia = max((x2 - x1) * (1 + 2 * MARGEM_RECORTE), (y2 - y1 + 2 * my) * 0.75) / 2
            cx = (x1 + x2) / 2
            cx1, cy1, cx2, cy2 = int(max(0, cx - meia)), int(max(0, y1 - my)), int(min(w, cx + meia)), int(min(h, y2 + my))
            v.recortes.append(Recorte(ts, imagem_bgr[cy1:cy2, cx1:cx2].copy(), (x1, y1, x2, y2), pose))
            v.recortes = v.recortes[-self.max_recortes:]
            v.ultimo_recorte_ts = ts
            v.recortes_desde_ia += 1
            r = self._analisar(v, ts)
            if r is not None:
                resultados.append(r)
        return resultados

    def _analisar(self, v: Visita, ts: float) -> ResultadoPostura | None:
        poses = [r.pose for r in v.recortes]
        for nome, padrao in self.padroes.items():
            res = self.avaliador.avaliar(poses, padrao)
            if not res.bateu or res.confianca < padrao.get("postura", {}).get("confianca_minima_alerta", 0.3):
                continue
            ia_cfg = padrao.get("ia") or {}
            if not ia_cfg.get("ligada", True):
                v.encerrada = True
                return ResultadoPostura(v.pessoa_id, v.zona_id, ts, "suspeito", res.confianca, res.descricao, len(poses), nome, v.recortes[-4:])
            if v.recortes_desde_ia < IA_INTERVALO_RECORTES:
                return None
            chaves = [v.recortes[i] for i in res.quadros_chave if i < len(v.recortes)] or v.recortes
            n = int(ia_cfg.get("quadros", 4))
            amostra = [chaves[round(i * (len(chaves) - 1) / max(1, n - 1))] for i in range(min(n, len(chaves)))]
            v.recortes_desde_ia = 0
            resposta = self.ia.analisar([r.imagem for r in amostra], ia_cfg.get("instrucao", ""))
            if resposta is None:
                return ResultadoPostura(v.pessoa_id, v.zona_id, ts, "sem_confirmacao", res.confianca, f"Postura bateu ({res.descricao}); IA de imagem indisponível.", len(poses), nome, amostra)
            suspeito = bool(resposta.get("suspicious")) and float(resposta.get("confidence", 0) or 0) >= float(ia_cfg.get("confianca_minima", 0.7))
            if suspeito:
                v.encerrada = True
            return ResultadoPostura(
                v.pessoa_id, v.zona_id, ts, "suspeito" if suspeito else "nao_suspeito",
                float(resposta.get("confidence", 0) or 0), str(resposta.get("reasoning", ""))[:300], len(poses), nome, amostra,
            )
        return None
