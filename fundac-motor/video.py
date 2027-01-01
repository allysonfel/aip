"""Vídeo das câmeras.

Todas as câmeras passam pelo MESMO caminho:
    fonte -> mediamtx interno (rtsp://127.0.0.1:8554/camN) -> captura -> IA

  - Câmera real: o mediamtx puxa o RTSP da câmera (`source`).
  - Vídeo de teste: o mediamtx roda um ffmpeg que publica o arquivo em repetição,
    em velocidade normal (`-re -stream_loop -1`), como se fosse ao vivo.
Quando a câmera da feira chegar, só troca o endereço no cadastro.

O mediamtx deste motor é separado do mediamtx que já existe na VPS e escuta só
dentro do contêiner (127.0.0.1). O arquivo de configuração fica em memória do
contêiner e é recarregado sozinho quando muda.
"""

from __future__ import annotations

import json
import os
import shlex
import subprocess
import threading
import time

import cv2
import numpy as np

from util import log, mascarar

PASTA_MTX = "/tmp/mtx"
PASTA_VIDEOS = os.environ.get("MOTOR_VIDEOS", "/dados/videos")
RTSP_LOCAL = "rtsp://127.0.0.1:8554"
LARGURA_ANALISE = int(os.environ.get("MOTOR_LARGURA", "960"))
LARGURA_PLACAS = int(os.environ.get("MOTOR_LARGURA_PLACAS", "1920"))


def caminho(cam_id: int) -> str:
    return f"cam{cam_id}"


# ---------------------------------------------------------------- marca de posição (vídeos de teste)
# Cada quadro do vídeo de teste leva, no canto de baixo à esquerda, uma faixa de 8 px com o número
# do quadro em binário (14 bits) + 2 células de conferência (branca, preta). Assim o motor sabe a
# posição exata no vídeo: quando o número volta para trás, o vídeo recomeçou e o acompanhamento é
# zerado. A faixa é apagada antes da IA e do painel (ninguém vê). Câmera real não tem faixa.
MARCA_BITS = 14
MARCA_CEL = 16
MARCA_ALT = 8
MARCA_FPS = 15


def filtro_marca() -> str:
    partes = [f"drawbox=x=0:y=ih-{MARCA_ALT}:w={MARCA_CEL * (MARCA_BITS + 2)}:h={MARCA_ALT}:color=black:t=fill",
              f"drawbox=x={MARCA_CEL * MARCA_BITS}:y=ih-{MARCA_ALT}:w={MARCA_CEL}:h={MARCA_ALT}:color=white:t=fill"]
    for k in range(MARCA_BITS):
        partes.append(f"drawbox=x={MARCA_CEL * k}:y=ih-{MARCA_ALT}:w={MARCA_CEL}:h={MARCA_ALT}:color=white:t=fill:enable='mod(floor(n/{2 ** k}),2)'")
    return ",".join(partes)


def ler_marca(img: np.ndarray, escala: float) -> int | None:
    """Lê o número do quadro e apaga a faixa (copia a linha de cima). None = sem faixa."""
    h = img.shape[0]
    cy = int(h - MARCA_ALT * escala / 2)
    def cel(k: int) -> float:
        cx = int((k + 0.5) * MARCA_CEL * escala)
        return float(img[cy - 1:cy + 2, cx - 2:cx + 3].mean())
    if not (cel(MARCA_BITS) > 170 and cel(MARCA_BITS + 1) < 85):
        return None
    n = 0
    for k in range(MARCA_BITS):
        if cel(k) > 128:
            n |= 1 << k
    y0 = max(1, int(h - MARCA_ALT * escala) - 2)
    x1 = int(MARCA_CEL * (MARCA_BITS + 2) * escala) + 3
    img[y0:, :x1] = img[y0 - 1:y0, :x1]
    return n


def marcar_arquivo(caminho_mp4: str) -> bool:
    """Põe a faixa de posição num vídeo já convertido (15 q/s). Usado nos vídeos antigos."""
    tmp = caminho_mp4 + ".tmp.mp4"
    r = subprocess.run(
        ["nice", "-n", "15", "ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-i", caminho_mp4, "-map", "0:v:0", "-vf", f"fps={MARCA_FPS}," + filtro_marca(),
         "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-profile:v", "main", "-pix_fmt", "yuv420p", "-bf", "0", "-g", "30", "-an", "-movflags", "+faststart", tmp],
        capture_output=True, text=True, timeout=1800,
    )
    if r.returncode != 0:
        if os.path.exists(tmp):
            os.remove(tmp)
        return False
    os.replace(tmp, caminho_mp4)
    open(caminho_mp4 + ".marca", "w").close()
    return True


def marcar_existentes() -> None:
    if not os.path.isdir(PASTA_VIDEOS):
        return
    for nome in sorted(os.listdir(PASTA_VIDEOS)):
        p = os.path.join(PASTA_VIDEOS, nome)
        if nome.endswith(".mp4") and not nome.startswith(".") and not nome.endswith(".tmp.mp4") and not os.path.exists(p + ".marca"):
            t0 = time.time()
            ok = marcar_arquivo(p)
            log(f"vídeo: faixa de posição {'adicionada' if ok else 'FALHOU'} em {nome} ({time.time() - t0:.0f} s)")


class Mediamtx:
    def __init__(self) -> None:
        os.makedirs(PASTA_MTX, mode=0o700, exist_ok=True)
        self.arquivo = f"{PASTA_MTX}/mediamtx.yml"
        self.paths: dict[str, dict] = {}
        self._gravar()
        self.proc: subprocess.Popen | None = None
        threading.Thread(target=self._vigiar, daemon=True).start()

    def _yml(self) -> str:
        linhas = [
            "logLevel: warn",
            "api: no", "metrics: no", "pprof: no", "playback: no",
            "hls: no", "webrtc: no", "srt: no", "rtmp: no",
            "rtsp: yes", "rtspAddress: 127.0.0.1:8554", "rtspTransports: [tcp]",
            "authMethod: internal",
            "authInternalUsers:",
            "  - user: any",
            "    ips: ['127.0.0.1/32']",
            "    permissions:",
            "      - action: publish",
            "      - action: read",
            "paths:",
        ]
        for nome, cfg in sorted(self.paths.items()):
            linhas.append(f"  {nome}:")
            for k, v in cfg.items():
                linhas.append(f"    {k}: {json.dumps(v)}")
        if not self.paths:
            linhas[-1] = "paths: {}"
        return "\n".join(linhas) + "\n"

    def _gravar(self) -> None:
        tmp = self.arquivo + ".novo"
        fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w") as f:
            f.write(self._yml())
        os.replace(tmp, self.arquivo)  # o mediamtx percebe a troca e recarrega

    def definir(self, paths: dict[str, dict]) -> None:
        if paths != self.paths:
            self.paths = paths
            self._gravar()
            log(f"vídeo: {len(paths)} caminho(s) configurado(s)")

    def _vigiar(self) -> None:
        while True:
            self.proc = subprocess.Popen(["mediamtx", self.arquivo], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
            for linha in self.proc.stdout:  # type: ignore[union-attr]
                log("mediamtx:", mascarar(linha.rstrip()))
            self.proc.wait()
            log("mediamtx parou; reiniciando em 2 s")
            time.sleep(2)

    @staticmethod
    def config_video(arquivo: str) -> dict:
        entrada = shlex.quote(os.path.join(PASTA_VIDEOS, os.path.basename(arquivo)))
        cmd = (
            f"ffmpeg -nostdin -loglevel error -re -stream_loop -1 -fflags +genpts -i {entrada} "
            f"-map 0:v:0 -c copy -f rtsp -rtsp_transport tcp {RTSP_LOCAL}/$MTX_PATH"
        )
        return {"runOnInit": cmd, "runOnInitRestart": True}

    @staticmethod
    def config_rtsp(endereco: str) -> dict:
        return {"source": endereco, "rtspTransport": "tcp", "sourceOnDemand": False}


class Captura:
    """Lê uma câmera do mediamtx interno com ffmpeg, no ritmo de análise (fps), e guarda só o
    quadro mais recente. Se a câmera cair, tenta de novo sozinha (2 s, 4 s ... até 30 s)."""

    def __init__(self, cam_id: int, fps: float, placas: bool = False) -> None:
        self.cam_id = cam_id
        self.fps = fps
        self.placas = placas           # câmera que lê placas: guarda também o quadro na resolução original
        self.alta: np.ndarray | None = None
        self.url = f"{RTSP_LOCAL}/{caminho(cam_id)}"
        self.trava = threading.Lock()
        self.quadro: np.ndarray | None = None
        self.seq = 0
        self.ts = 0.0
        self.online = False
        self.largura = 0
        self.altura = 0
        self.rodando = True
        self.proc: subprocess.Popen | None = None
        self.recebidos: list[float] = []
        self.sessao = 0            # muda a cada reconexão (o acompanhamento recomeça)
        self.pos: float | None = None  # posição no vídeo de teste (s), pela faixa
        threading.Thread(target=self._laco, daemon=True, name=f"captura-{cam_id}").start()

    def parar(self) -> None:
        self.rodando = False
        if self.proc and self.proc.poll() is None:
            self.proc.kill()

    def fps_real(self) -> float:
        agora = time.time()
        with self.trava:
            self.recebidos = [t for t in self.recebidos if agora - t < 10]
            return len(self.recebidos) / 10.0

    def _sondar(self) -> tuple[int, int] | None:
        try:
            r = subprocess.run(
                ["ffprobe", "-v", "error", "-rtsp_transport", "tcp", "-timeout", "5000000", "-select_streams", "v:0",
                 "-show_entries", "stream=width,height", "-of", "csv=p=0", self.url],
                capture_output=True, text=True, timeout=15,
            )
            w, h = (int(x) for x in r.stdout.strip().split(",")[:2])
            return w, h
        except Exception:
            return None

    def _laco(self) -> None:
        espera = 2.0
        while self.rodando:
            dims = self._sondar()
            if not dims:
                self.online = False
                time.sleep(espera)
                espera = min(30.0, espera * 2)
                continue
            w0, h0 = dims
            w = min(LARGURA_ANALISE, w0) // 2 * 2
            h = int(round(h0 * w / w0 / 2)) * 2
            self.largura, self.altura = w, h
            escala = w / w0
            self.sessao += 1
            # câmera de placas: o ffmpeg entrega a resolução original (até 1920) e a redução para a IA é feita aqui
            wa, ha = (min(w0, LARGURA_PLACAS) // 2 * 2, int(round(h0 * min(w0, LARGURA_PLACAS) / w0 / 2)) * 2) if self.placas else (w, h)
            cmd = [
                "ffmpeg", "-nostdin", "-loglevel", "error", "-threads", "1", "-rtsp_transport", "tcp", "-timeout", "5000000",
                "-i", self.url, "-an", "-vf", f"fps={self.fps},scale={wa}:{ha}", "-pix_fmt", "bgr24", "-f", "rawvideo", "-",
            ]
            self.proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, bufsize=wa * ha * 3)
            tam = wa * ha * 3
            try:
                while self.rodando:
                    buf = self.proc.stdout.read(tam)  # type: ignore[union-attr]
                    if not buf or len(buf) < tam:
                        break
                    alta = None
                    if self.placas:
                        alta = np.frombuffer(buf, np.uint8).reshape(ha, wa, 3).copy()
                        img = cv2.resize(alta, (w, h), interpolation=cv2.INTER_AREA) if (wa, ha) != (w, h) else alta
                    else:
                        img = np.frombuffer(buf, np.uint8).reshape(h, w, 3).copy()
                    n = ler_marca(img, escala)
                    with self.trava:
                        self.quadro, self.alta, self.ts = img, alta, time.time()
                        self.pos = n / MARCA_FPS if n is not None else None
                        self.seq += 1
                        self.recebidos.append(self.ts)
                    if not self.online:
                        log(f"câmera {self.cam_id}: online ({w}x{h}, {self.fps} q/s)")
                    self.online = True
                    espera = 2.0
            finally:
                if self.proc.poll() is None:
                    self.proc.kill()
                self.proc.wait()
            if self.rodando:
                if self.online:
                    log(f"câmera {self.cam_id}: sem sinal; reconectando")
                self.online = False
                time.sleep(espera)
                espera = min(30.0, espera * 2)

    def pegar(self, depois_de: int):
        with self.trava:
            if self.quadro is None or self.seq <= depois_de:
                return None
            return self.quadro, self.seq, self.ts, self.pos, self.sessao, self.alta
