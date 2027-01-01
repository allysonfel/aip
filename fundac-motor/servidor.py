"""HTTP interno do motor (porta 8000, só na rede interna do servidor; sem domínio público).
Toda rota, menos /saude, exige o cabeçalho X-Chave (FUNDAC_MOTOR_CHAVE), que só o painel conhece.

  GET  /saude                     -> "ok"
  GET  /estado                    -> uso de CPU e memória, q/s por câmera
  GET  /ao-vivo/<cam>.mjpg?w=&q=  -> vídeo com a marcação da IA (MJPEG)
  GET  /quadro/<cam>.jpg?cru=1    -> último quadro (com ou sem marcação)
  POST /videos                    -> recebe um vídeo, converte e guarda no volume
  DELETE /videos/<arquivo>        -> apaga o arquivo de um vídeo
"""

from __future__ import annotations

import hmac
import json
import os
import re
import secrets
import subprocess
import time
import unicodedata
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import TYPE_CHECKING
from urllib.parse import parse_qs, unquote, urlparse

import cv2

from util import log
from video import PASTA_VIDEOS, filtro_marca

if TYPE_CHECKING:
    from motor import Motor

MAX_VIDEO = 600 * 1024 * 1024


def _chave_ok(recebida: str | None) -> bool:
    esperada = os.environ.get("FUNDAC_MOTOR_CHAVE", "")
    return bool(esperada) and hmac.compare_digest((recebida or "").encode(), esperada.encode())


def _slug(nome: str) -> str:
    s = unicodedata.normalize("NFKD", nome).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"[^a-z0-9]+", "-", os.path.splitext(s)[0]).strip("-")
    return (s or "video")[:40]


def _sondar(caminho: str) -> dict:
    r = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", caminho],
        capture_output=True, text=True, timeout=60,
    )
    j = json.loads(r.stdout or "{}")
    st = (j.get("streams") or [{}])[0]
    return {"largura": st.get("width"), "altura": st.get("height"), "duracao": float((j.get("format") or {}).get("duration") or 0)}


def criar(motor: "Motor", porta: int = 8000) -> ThreadingHTTPServer:
    class H(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, *a) -> None:  # sem log de acesso (nada de endereço em log)
            pass

        def _json(self, codigo: int, dados) -> None:
            corpo = json.dumps(dados).encode()
            self.send_response(codigo)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(corpo)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(corpo)

        def _autorizado(self) -> bool:
            if _chave_ok(self.headers.get("X-Chave")):
                return True
            self._json(401, {"erro": "não autorizado"})
            return False

        def do_GET(self) -> None:
            u = urlparse(self.path)
            q = parse_qs(u.query)
            if u.path == "/saude":
                return self._json(200, {"ok": True})
            if not self._autorizado():
                return
            if u.path == "/estado":
                return self._json(200, motor.estado())
            m = re.fullmatch(r"/ao-vivo/(\d+)\.mjpg", u.path)
            if m:
                return self._mjpeg(int(m.group(1)), int((q.get("w") or ["0"])[0] or 0), int((q.get("q") or ["70"])[0] or 70))
            m = re.fullmatch(r"/escala/(\d+)", u.path)
            if m:
                return self._json(200, motor.escala(int(m.group(1))) or {"altura": None})
            m = re.fullmatch(r"/quadro/(\d+)\.jpg", u.path)
            if m:
                img = motor.quadro(int(m.group(1)), cru=(q.get("cru") or ["0"])[0] == "1")
                if img is None:
                    return self._json(404, {"erro": "sem imagem"})
                ok, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 85])
                corpo = buf.tobytes()
                self.send_response(200)
                self.send_header("Content-Type", "image/jpeg")
                self.send_header("Content-Length", str(len(corpo)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(corpo)
                return
            self._json(404, {"erro": "rota desconhecida"})

        def _mjpeg(self, cam_id: int, largura: int, qualidade: int) -> None:
            self.send_response(200)
            self.send_header("Content-Type", "multipart/x-mixed-replace; boundary=quadro")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Connection", "close")
            self.end_headers()
            ultimo = 0
            inicio = time.time()
            try:
                while time.time() - inicio < 3600:  # o painel reabre depois de 1 hora
                    r = motor.esperar_marcado(cam_id, ultimo, timeout=5)
                    if r is None:
                        continue
                    img, ultimo = r
                    if largura and largura < img.shape[1]:
                        img = cv2.resize(img, (largura, int(img.shape[0] * largura / img.shape[1])), interpolation=cv2.INTER_AREA)
                    ok, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, max(30, min(90, qualidade))])
                    dados = buf.tobytes()
                    self.wfile.write(b"--quadro\r\nContent-Type: image/jpeg\r\nContent-Length: " + str(len(dados)).encode() + b"\r\n\r\n" + dados + b"\r\n")
                    self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError, TimeoutError):
                pass

        def do_POST(self) -> None:
            u = urlparse(self.path)
            if u.path != "/videos":
                return self._json(404, {"erro": "rota desconhecida"})
            if not self._autorizado():
                return
            tam = int(self.headers.get("Content-Length") or 0)
            if tam <= 0 or tam > MAX_VIDEO:
                return self._json(413, {"erro": "arquivo vazio ou maior que 600 MB"})
            nome = unquote(self.headers.get("X-Nome") or "video.mp4")
            os.makedirs(PASTA_VIDEOS, exist_ok=True)
            bruto = os.path.join(PASTA_VIDEOS, f".envio-{secrets.token_hex(6)}")
            final = f"{_slug(nome)}-{secrets.token_hex(4)}.mp4"
            destino = os.path.join(PASTA_VIDEOS, final)
            try:
                with open(bruto, "wb") as f:
                    falta = tam
                    while falta > 0:
                        bloco = self.rfile.read(min(1 << 20, falta))
                        if not bloco:
                            break
                        f.write(bloco)
                        falta -= len(bloco)
                if falta > 0:
                    return self._json(400, {"erro": "envio interrompido"})
                info = _sondar(bruto)
                if not info.get("largura"):
                    return self._json(415, {"erro": "não parece um vídeo"})
                # Vídeo em pé (celular): recorta o centro em 16:9, como o enquadramento de uma câmera.
                filtro = "crop=iw:iw*9/16," if info["altura"] > info["largura"] else ""
                filtro += "scale='min(1280,iw)':-2,fps=15," + filtro_marca()
                t0 = time.time()
                r = subprocess.run(
                    ["nice", "-n", "15", "ffmpeg", "-nostdin", "-loglevel", "error", "-y", "-i", bruto, "-map", "0:v:0", "-vf", filtro,
                     "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-profile:v", "main", "-pix_fmt", "yuv420p",
                     "-bf", "0", "-g", "30", "-an", "-movflags", "+faststart", destino],
                    capture_output=True, text=True, timeout=1800,
                )
                if r.returncode != 0:
                    log("vídeo: conversão falhou")
                    return self._json(500, {"erro": "não foi possível converter o vídeo"})
                open(destino + ".marca", "w").close()
                info = _sondar(destino)
                log(f"vídeo: recebido e convertido em {time.time() - t0:.0f} s ({info['largura']}x{info['altura']}, {info['duracao']:.0f} s)")
                return self._json(200, {"arquivo": final, "recortado": bool(filtro.startswith("crop")), **info})
            finally:
                if os.path.exists(bruto):
                    os.remove(bruto)

        def do_DELETE(self) -> None:
            u = urlparse(self.path)
            m = re.fullmatch(r"/videos/([a-z0-9-]+\.mp4)", u.path)
            if not m:
                return self._json(404, {"erro": "rota desconhecida"})
            if not self._autorizado():
                return
            p = os.path.join(PASTA_VIDEOS, m.group(1))
            for f in (p, p + ".marca"):
                if os.path.exists(f):
                    os.remove(f)
            self._json(200, {"ok": True})

    srv = ThreadingHTTPServer(("0.0.0.0", porta), H)
    srv.daemon_threads = True
    return srv
