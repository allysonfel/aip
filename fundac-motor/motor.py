"""Motor de IA da Central FUNDAC (etapa 1).

  - Lê as câmeras cadastradas no banco (reais e "Vídeo de teste").
  - Detecta pessoas e veículos com o RF-DETR Nano e acompanha cada um com um número
    (ByteTrack) enquanto estiver na cena. Sem rosto, sem nome.
  - Desenha a marcação no próprio quadro analisado (a caixa sempre bate com a imagem).
  - Cerca digital: alerta quando pessoa/veículo entra numa área proibida, no horário definido.
    O alerta vai para o banco com a foto e o painel é avisado na hora (pg_notify).
  - Atualiza o estado de cada câmera (online/offline) e mede o uso do servidor.
  - Apaga fotos de alertas antigos (prazo em fundac_config.retencao_fotos_dias).
"""

from __future__ import annotations

import datetime as dt
import os
import signal
import threading
import time
from zoneinfo import ZoneInfo

import cv2
import numpy as np
import psutil
import supervision as sv

from banco import Banco
from detector import CLASSES, VEICULOS, Detector
from servidor import criar
from util import decifrar, log
from video import Captura, Mediamtx, caminho

FPS = float(os.environ.get("MOTOR_FPS", "4"))
FUSO = ZoneInfo("America/Recife")
SINCRONIZAR_S = 5
COR_PESSOA = (255, 211, 95)   # ciano (BGR)
COR_VEICULO = (40, 180, 255)  # âmbar (BGR)
COR_ALERTA = (60, 60, 235)    # vermelho (BGR)


class EstadoCamera:
    def __init__(self, cam: dict, captura: Captura) -> None:
        self.cam = cam
        self.captura = captura
        self.rastreador = sv.ByteTrack(track_activation_threshold=0.4, lost_track_buffer=max(4, int(FPS * 2)), minimum_matching_threshold=0.8, frame_rate=30)
        self.ultimo_seq = 0
        self.marcado: np.ndarray | None = None
        self.cru: np.ndarray | None = None
        self.marcado_seq = 0
        self.cond = threading.Condition()
        self.dentro: dict[tuple[int, int], int] = {}   # (área, número) -> quadros seguidos dentro
        self.alertados: set[tuple[int, int]] = set()
        self.ultimo_alerta_area: dict[int, float] = {}
        self.tempos: list[float] = []
        self.analisados: list[float] = []
        self.criado = time.time()


class MedidaVPS:
    """Processador e memória da VPS inteira (o /proc do contêiner mostra a máquina toda)."""

    def __init__(self) -> None:
        self.ant = self._ler_cpu()
        self.cpu_pct = 0.0
        self.historico: list[tuple[float, float, float]] = []  # (ts, cpu %, memória %)

    @staticmethod
    def _ler_cpu() -> tuple[int, int]:
        v = [int(x) for x in open("/proc/stat").readline().split()[1:]]
        ocioso = v[3] + (v[4] if len(v) > 4 else 0)
        return sum(v), ocioso

    def medir(self) -> dict:
        tot, oc = self._ler_cpu()
        dt_, doc = tot - self.ant[0], oc - self.ant[1]
        self.ant = (tot, oc)
        if dt_ > 0:
            self.cpu_pct = round(100.0 * (1 - doc / dt_), 1)
        mem = {}
        for linha in open("/proc/meminfo"):
            k, v = linha.split(":")
            mem[k] = int(v.split()[0])
        total, livre = mem["MemTotal"], mem.get("MemAvailable", mem["MemFree"])
        mem_pct = round(100.0 * (1 - livre / total), 1)
        agora = time.time()
        self.historico.append((agora, self.cpu_pct, mem_pct))
        self.historico = [h for h in self.historico if agora - h[0] < 3600]
        return {"cpu_pct": self.cpu_pct, "mem_pct": mem_pct, "mem_total_gb": round(total / 1048576, 1), "mem_usada_gb": round((total - livre) / 1048576, 1),
                "nucleos": os.cpu_count()}


LIMITE_VPS = float(os.environ.get("MOTOR_LIMITE_VPS_PCT", "70"))


class Motor:
    def __init__(self) -> None:
        self.banco = Banco()
        self.detector = Detector()
        self.mtx = Mediamtx()
        self.cams: dict[int, EstadoCamera] = {}
        self.areas: dict[int, list[dict]] = {}
        self.trava = threading.Lock()
        self.proc = psutil.Process()
        self.proc.cpu_percent(None)
        self.inicio = time.time()
        self.limite_cpu = self._limite_cpu()
        self.vps = MedidaVPS()
        self.vps_atual: dict = {}
        self.acima_desde: float | None = None
        self.ligada_em: dict[int, float] = {}

    @staticmethod
    def _limite_cpu() -> float | None:
        try:
            cota, periodo = open("/sys/fs/cgroup/cpu.max").read().split()
            return None if cota == "max" else round(int(cota) / int(periodo), 2)
        except Exception:
            return None

    # ------------------------------------------------------------ câmeras
    def sincronizar(self) -> None:
        cams = [c for c in self.banco.cameras() if c["ligada"]]
        paths: dict[str, dict] = {}
        validas: dict[int, dict] = {}
        for c in cams:
            try:
                if c["fonte"] == "video" and c["arquivo"]:
                    paths[caminho(c["id"])] = Mediamtx.config_video(c["arquivo"])
                elif c["fonte"] == "rtsp" and c["cifrado"]:
                    paths[caminho(c["id"])] = Mediamtx.config_rtsp(decifrar(c["cifrado"]) or "")
                else:
                    continue
                validas[c["id"]] = c
            except Exception as e:
                log(f"câmera {c['id']}: cadastro inválido ({type(e).__name__})")
        self.mtx.definir(paths)
        with self.trava:
            for cid in list(self.cams):
                antigo = self.cams[cid].cam
                novo = validas.get(cid)
                if not novo or (novo["fonte"], novo["cifrado"], novo["arquivo"]) != (antigo["fonte"], antigo["cifrado"], antigo["arquivo"]):
                    self.cams.pop(cid).captura.parar()
                    if not novo:
                        self._gravar_status(cid, "desligada", None, None, None, forcar=True)
            for cid, c in validas.items():
                if cid not in self.cams:
                    self.cams[cid] = EstadoCamera(c, Captura(cid, FPS))
                    self.ligada_em[cid] = time.time()
                else:
                    self.cams[cid].cam = c
        # câmeras desligadas no painel
        for c in self.banco.cameras():
            if not c["ligada"]:
                self._gravar_status(c["id"], "desligada", None, None, None)
        areas: dict[int, list[dict]] = {}
        for a in self.banco.areas():
            a["pts"] = np.array(a["poligono"], np.float32)
            areas.setdefault(a["camera_id"], []).append(a)
        self.areas = areas
        for cid, e in list(self.cams.items()):
            cap = e.captura
            status = "online" if cap.online else ("conectando" if time.time() - e.criado < 20 else "offline")
            self._gravar_status(cid, status, round(cap.fps_real(), 1) if cap.online else None, cap.largura or None, cap.altura or None)

    _status_cache: dict[int, tuple] = {}

    def _gravar_status(self, cid, status, fps, w, h, forcar=False) -> None:
        chave = (status, fps, w, h)
        anterior = self._status_cache.get(cid)
        if not forcar and anterior == chave:
            return
        self.banco.status(cid, status, fps, w, h)
        if anterior is None or anterior[0] != status:
            self.banco.avisar({"tipo": "camera", "id": cid, "status": status})
            log(f"câmera {cid}: {status}")
        self._status_cache[cid] = chave

    # ------------------------------------------------------------ análise
    def analisar(self, e: EstadoCamera, img: np.ndarray, ts: float) -> None:
        t0 = time.perf_counter()
        xyxy, conf, cls = self.detector.detectar(img)
        e.tempos.append((time.perf_counter() - t0) * 1000)
        e.tempos = e.tempos[-50:]
        dets = sv.Detections(xyxy=xyxy, confidence=conf, class_id=cls) if len(xyxy) else sv.Detections.empty()
        dets = e.rastreador.update_with_detections(dets)
        h, w = img.shape[:2]
        marcado = img.copy()
        areas = [a for a in self.areas.get(e.cam["id"], []) if self._no_horario(a, ts)]
        for a in areas:
            pts = (a["pts"] * [w, h]).astype(np.int32)
            cv2.polylines(marcado, [pts], True, COR_ALERTA, 2, cv2.LINE_AA)
            cv2.putText(marcado, a["nome"], tuple(pts[0] + [4, 16]), cv2.FONT_HERSHEY_SIMPLEX, 0.5, COR_ALERTA, 1, cv2.LINE_AA)
        em_alerta: set[int] = set()
        vistos: set[tuple[int, int]] = set()
        for i in range(len(dets)):
            tid = int(dets.tracker_id[i]) if dets.tracker_id is not None else -1
            c = int(dets.class_id[i])
            x1, y1, x2, y2 = dets.xyxy[i]
            pe = (float((x1 + x2) / 2 / w), float(y2 / h))
            for a in areas:
                if not self._alvo_ok(a["alvo"], c):
                    continue
                if cv2.pointPolygonTest(a["pts"], pe, False) >= 0:
                    k = (a["id"], tid)
                    vistos.add(k)
                    e.dentro[k] = e.dentro.get(k, 0) + 1
                    em_alerta.add(i)
                    if e.dentro[k] >= 2 and k not in e.alertados and ts - e.ultimo_alerta_area.get(a["id"], 0) > 20:
                        e.alertados.add(k)
                        e.ultimo_alerta_area[a["id"]] = ts
                        self._alerta(e, a, dets, i, tid, c, img, areas)
        for k in list(e.dentro):
            if k not in vistos:
                e.dentro.pop(k)
        if len(e.alertados) > 5000:
            e.alertados.clear()
        self._desenhar(marcado, dets, em_alerta)
        texto = f"IA {len(dets)} na cena"
        cv2.putText(marcado, texto, (10, h - 12), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 3, cv2.LINE_AA)
        cv2.putText(marcado, texto, (10, h - 12), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
        with e.cond:
            e.marcado, e.cru = marcado, img
            e.marcado_seq += 1
            e.analisados.append(ts)
            e.analisados = [t for t in e.analisados if ts - t < 10]
            e.cond.notify_all()

    @staticmethod
    def _alvo_ok(alvo: str, classe: int) -> bool:
        return alvo == "ambos" or (alvo == "pessoa" and classe == 1) or (alvo == "veiculo" and classe in VEICULOS)

    @staticmethod
    def _no_horario(a: dict, ts: float) -> bool:
        agora = dt.datetime.fromtimestamp(ts, FUSO)
        dia = (agora.weekday() + 1) % 7  # 0 = domingo
        if a["dias"] and dia not in a["dias"]:
            return False
        ini, fim = a["inicio"], a["fim"]
        if ini is None or fim is None:
            return True
        t = agora.time()
        return ini <= t <= fim if ini <= fim else (t >= ini or t <= fim)  # atravessa a meia-noite

    @staticmethod
    def _rotulo(classe: int) -> str:
        return CLASSES.get(classe, "veículo")

    def _desenhar(self, img: np.ndarray, dets, destacar: set[int]) -> None:
        for i in range(len(dets)):
            x1, y1, x2, y2 = (int(v) for v in dets.xyxy[i])
            c = int(dets.class_id[i])
            tid = int(dets.tracker_id[i]) if dets.tracker_id is not None else -1
            cor = COR_ALERTA if i in destacar else (COR_PESSOA if c == 1 else COR_VEICULO)
            cv2.rectangle(img, (x1, y1), (x2, y2), cor, 3 if i in destacar else 2, cv2.LINE_AA)
            rot = f"#{tid} {self._rotulo(c)}".replace("ô", "o").replace("ã", "a")
            (tw, th), _ = cv2.getTextSize(rot, cv2.FONT_HERSHEY_SIMPLEX, 0.45, 1)
            y = max(th + 4, y1)
            cv2.rectangle(img, (x1, y - th - 4), (x1 + tw + 6, y), cor, -1)
            cv2.putText(img, rot, (x1 + 3, y - 3), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 0, 0), 1, cv2.LINE_AA)

    def _alerta(self, e: EstadoCamera, a: dict, dets, i: int, tid: int, classe: int, img: np.ndarray, areas: list[dict]) -> None:
        foto = img.copy()
        h, w = foto.shape[:2]
        for ar in areas:
            cv2.polylines(foto, [(ar["pts"] * [w, h]).astype(np.int32)], True, COR_ALERTA, 2, cv2.LINE_AA)
        self._desenhar(foto, dets, {i})
        ok, buf = cv2.imencode(".jpg", foto, [cv2.IMWRITE_JPEG_QUALITY, 80])
        x1, y1, x2, y2 = (float(v) for v in dets.xyxy[i])
        quem = "Pessoa" if classe == 1 else "Veículo"
        objeto = {"classe": self._rotulo(classe), "numero": tid, "caixa": [round(x1 / w, 4), round(y1 / h, 4), round(x2 / w, 4), round(y2 / h, 4)], "confianca": round(float(dets.confidence[i]), 3)}

        def gravar():
            try:
                aid = self.banco.alerta(e.cam["id"], a["id"], "Cerca digital", "alto", bool(e.cam["teste"]), f"{quem} #{tid} na área \"{a['nome']}\"", objeto, buf.tobytes())
                log(f"alerta {aid}: cerca digital na câmera {e.cam['id']}")
            except Exception as ex:
                log("alerta não gravado:", type(ex).__name__)

        threading.Thread(target=gravar, daemon=True).start()

    # ------------------------------------------------------------ para o servidor HTTP
    def esperar_marcado(self, cid: int, depois: int, timeout: float):
        e = self.cams.get(cid)
        if not e:
            time.sleep(min(timeout, 1))
            return None
        with e.cond:
            if e.marcado_seq <= depois:
                e.cond.wait(timeout)
            if e.marcado is None or e.marcado_seq <= depois:
                return None
            return e.marcado, e.marcado_seq

    def quadro(self, cid: int, cru: bool = False):
        e = self.cams.get(cid)
        if not e:
            return None
        with e.cond:
            return e.cru if cru else e.marcado

    def estado(self) -> dict:
        cams = []
        for cid, e in list(self.cams.items()):
            cams.append({
                "id": cid, "nome": e.cam["nome"], "teste": bool(e.cam["teste"]), "online": e.captura.online,
                "fps_alvo": FPS, "fps_analisado": round(len(e.analisados) / 10.0, 2),
                "inferencia_ms": round(float(np.median(e.tempos)), 1) if e.tempos else None,
            })
        mem = self.proc.memory_info().rss
        for f in self.proc.children(recursive=True):
            try:
                mem += f.memory_info().rss
            except psutil.Error:
                pass
        cpu = self.proc.cpu_percent(None)
        for f in self.proc.children(recursive=True):
            try:
                cpu += f.cpu_percent(None)
            except psutil.Error:
                pass
        hist = self.vps.historico
        return {"vps": self.vps_atual, "vps_limite_pct": LIMITE_VPS,
                "vps_historico": [[int(t), c, m] for t, c, m in hist[-360:]],
                "cpu_pct": round(cpu, 1), "mem_mb": round(mem / 1e6), "limite_cpu": self.limite_cpu, "threads_ia": int(os.environ.get("MOTOR_THREADS", "2")),
                "cameras": cams, "ligado_ha_s": int(time.time() - self.inicio)}

    # ------------------------------------------------------------ laços
    def laco_analise(self) -> None:
        while True:
            fez = False
            for e in list(self.cams.values()):
                r = e.captura.pegar(e.ultimo_seq)
                if r is None:
                    continue
                img, seq, ts = r
                e.ultimo_seq = seq
                try:
                    self.analisar(e, img, ts)
                except Exception as ex:
                    log(f"câmera {e.cam['id']}: erro na análise ({type(ex).__name__}: {str(ex)[:120]})")
                fez = True
            if not fez:
                time.sleep(0.02)

    def proteger(self) -> None:
        """Se a VPS passar de 70% (processador ou memória) por 20 s, desliga a câmera ligada por último."""
        m = self.vps_atual = self.vps.medir()
        acima = m["cpu_pct"] > LIMITE_VPS or m["mem_pct"] > LIMITE_VPS
        if not acima:
            self.acima_desde = None
            return
        self.acima_desde = self.acima_desde or time.time()
        if time.time() - self.acima_desde < 20 or not self.cams:
            return
        cid = max(self.cams, key=lambda c: self.ligada_em.get(c, 0))
        log(f"proteção: VPS acima de {LIMITE_VPS:.0f}% (CPU {m['cpu_pct']}%, memória {m['mem_pct']}%); desligando a câmera {cid}")
        self.banco.desligar(cid, f"Desligada pelo motor: a VPS passou de {LIMITE_VPS:.0f}%")
        self.acima_desde = None

    def laco_sincronia(self) -> None:
        ultimo_estado = ultima_limpeza = 0.0
        while True:
            try:
                self.proteger()
                self.sincronizar()
                agora = time.time()
                if agora - ultimo_estado > 9:
                    ultimo_estado = agora
                    self.banco.estado_motor(self.estado())
                if agora - ultima_limpeza > 3600:
                    ultima_limpeza = agora
                    dias = int(self.banco.config("retencao_fotos_dias", 30))
                    n = self.banco.limpar_fotos(max(1, dias))
                    if n:
                        log(f"limpeza: {n} foto(s) de alertas com mais de {dias} dias apagada(s)")
            except Exception as ex:
                log("sincronia:", type(ex).__name__, str(ex)[:160])
            time.sleep(SINCRONIZAR_S)


def main() -> None:
    log(f"motor FUNDAC iniciando (IA a {FPS} q/s por câmera)")
    motor = Motor()
    srv = criar(motor)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    threading.Thread(target=motor.laco_sincronia, daemon=True).start()
    signal.signal(signal.SIGTERM, lambda *_: os._exit(0))
    log(f"motor pronto (limite de CPU do contêiner: {motor.limite_cpu or 'sem limite'})")
    motor.laco_analise()


if __name__ == "__main__":
    main()
