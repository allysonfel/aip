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
import queue
import signal
import threading
import time
from zoneinfo import ZoneInfo

import cv2
import numpy as np
import psutil
import supervision as sv

from aparencia import AparenciaCamera, Passagem, analisar as analisar_aparencia
from aparencia_ia import AparenciaIA
from banco import Banco
from placas import Leitor as LeitorPlacas, PlacasCamera, comparar as comparar_placa, resumo as resumo_placa
from cerca import CercaCamera, Evento
from fogo import PASTA as PASTA_FOGO, FogoCamera, Modelo as ModeloFogo
from detector import CLASSES, Detector
from servidor import criar
from util import decifrar, log
from video import Captura, Mediamtx, caminho, marcar_existentes

FPS = float(os.environ.get("MOTOR_FPS", "4"))
FUSO = ZoneInfo("America/Recife")
SINCRONIZAR_S = 5
COR_PESSOA = (255, 211, 95)   # ciano (BGR)
COR_VEICULO = (40, 180, 255)  # âmbar (BGR)
COR_ALERTA = (60, 60, 235)    # vermelho (BGR)
COR_AREA = {"normal": (255, 150, 40), "dentro": (60, 60, 235), "inativa": (150, 150, 150)}  # azul, vermelho, cinza
PASTA_QUADROS = "/dados/quadros"
GRADE_C, GRADE_L = 16, 9       # grade da escala (altura típica das pessoas em cada parte da imagem)


class EstadoCamera:
    def __init__(self, cam: dict, captura: Captura) -> None:
        self.cam = cam
        self.captura = captura
        self.rastreador = self.novo_rastreador()
        self.cerca = CercaCamera()
        self.aparencia = AparenciaCamera()
        self.placas: PlacasCamera | None = None   # etapa 4: só em câmera marcada para ler placas
        self.fogo: FogoCamera | None = None       # etapa 5: só em câmera com fumaça e fogo ligado
        self.fogo_enviado = 0.0
        self.sessao = 0
        self.ult_pos: float | None = None
        self.voltas = 0
        self.escala_soma = np.zeros((GRADE_L, GRADE_C), np.float32)
        self.escala_n = np.zeros((GRADE_L, GRADE_C), np.float32)
        self.quadro_salvo = 0.0
        self.ultimo_seq = 0
        self.marcado: np.ndarray | None = None
        self.cru: np.ndarray | None = None
        self.marcado_seq = 0
        self.cond = threading.Condition()
        self.tempos: list[float] = []
        self.analisados: list[float] = []
        self.criado = time.time()

    @staticmethod
    def novo_rastreador():
        # perde a pessoa por até 3 s e ainda reconhece como a mesma (mesmo número)
        return sv.ByteTrack(track_activation_threshold=0.4, lost_track_buffer=int(FPS * 3), minimum_matching_threshold=0.8, frame_rate=30)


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
        self.fila: queue.Queue = queue.Queue(maxsize=2000)   # gravações no banco, em ordem
        threading.Thread(target=self._gravador, daemon=True).start()
        # aparência pelo SigLIP: linha própria, fora do laço de vídeo e da fila da cerca
        self.ia: AparenciaIA | None = None
        self.fila_ia: queue.Queue = queue.Queue(maxsize=400)
        xml, txt = os.environ.get("MOTOR_SIGLIP", "/app/modelo/siglip_visao.xml"), os.path.join(os.path.dirname(os.path.abspath(__file__)), "textos_siglip.npz")
        if os.path.exists(xml) and os.path.exists(txt):
            try:
                self.ia = AparenciaIA(xml, txt, int(os.environ.get("MOTOR_SIGLIP_THREADS", "1")))
                threading.Thread(target=self._laco_ia, daemon=True).start()
                log("aparência: SigLIP carregado")
            except Exception as ex:
                log("aparência: SigLIP não carregou; segue só com as cores por regra:", type(ex).__name__, str(ex)[:120])
        else:
            log("aparência: SigLIP ausente; segue só com as cores por regra")
        # leitura de placas (etapa 4): PaddleOCR oficial (Apache 2.0) no OpenVINO, linha própria
        self.leitor_placas: LeitorPlacas | None = None
        pasta = os.environ.get("PLACA_MODELOS", "/app/placa")
        if os.path.exists(f"{pasta}/det/inference.onnx") and os.path.exists(f"{pasta}/rec/inference.onnx"):
            try:
                from placa_ocr import LeitorPlaca
                self.leitor_placas = LeitorPlacas(LeitorPlaca(pasta, int(os.environ.get("PLACA_THREADS", "1"))))
                log("placas: leitor carregado")
            except Exception as ex:
                log("placas: leitor não carregou:", type(ex).__name__, str(ex)[:120])
        self.atencao: dict[bool, tuple[float, list]] = {}
        # fumaça e fogo (etapa 5): modelo próprio (FogoNet) no OpenVINO, linha própria, no máximo 1 quadro por segundo
        self.modelo_fogo: ModeloFogo | None = None
        self.fila_fogo: queue.Queue = queue.Queue(maxsize=16)
        if os.path.exists(os.path.join(PASTA_FOGO, "fogonet.onnx")):
            try:
                self.modelo_fogo = ModeloFogo(int(os.environ.get("FOGO_THREADS", "1")))
                threading.Thread(target=self._laco_fogo, daemon=True).start()
                log("fogo: modelo carregado")
            except Exception as ex:
                log("fogo: modelo não carregou:", type(ex).__name__, str(ex)[:120])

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
                if not novo or (novo["fonte"], novo["cifrado"], novo["arquivo"], novo["placas"]) != (antigo["fonte"], antigo["cifrado"], antigo["arquivo"], antigo["placas"]):
                    saiu = self.cams.pop(cid)
                    saiu.captura.parar()
                    self._pessoas(saiu, saiu.aparencia.encerrar())
                    if saiu.placas is not None:
                        self._veiculos(saiu, saiu.placas.encerrar(time.time()))
                    if not novo:
                        self._gravar_status(cid, "desligada", None, None, None, forcar=True)
            for cid, c in validas.items():
                if cid not in self.cams:
                    placas = bool(c["placas"]) and self.leitor_placas is not None
                    self.cams[cid] = EstadoCamera(c, Captura(cid, FPS, placas=placas))
                    if placas:
                        self.cams[cid].placas = PlacasCamera(self.leitor_placas)
                    self.ligada_em[cid] = time.time()
                else:
                    self.cams[cid].cam = c
                self._config_fogo(self.cams[cid], c)
        # câmeras desligadas no painel
        for c in self.banco.cameras():
            if not c["ligada"]:
                self._gravar_status(c["id"], "desligada", None, None, None)
        areas: dict[int, list[dict]] = {}
        for a in self.banco.areas():
            try:  # uma área com defeito não pode parar as outras
                a["pts"] = np.array(a["poligono"], np.float32).reshape(-1, 2)
                if len(a["pts"]) < 3:
                    raise ValueError("menos de 3 pontos")
            except Exception as ex:
                log(f"área {a['id']}: ignorada ({type(ex).__name__})")
                continue
            areas.setdefault(a["camera_id"], []).append(a)
        self.areas = areas  # inclui as pausadas (aparecem em cinza)
        for cid, e in list(self.cams.items()):
            cap = e.captura
            status = "online" if cap.online else ("conectando" if time.time() - e.criado < 20 else "offline")
            self._gravar_status(cid, status, round(cap.fps_real(), 1) if cap.online else None, cap.largura or None, cap.altura or None)

    def _config_fogo(self, e: EstadoCamera, c: dict) -> None:
        """Liga/desliga a detecção de fumaça e fogo da câmera e aplica os segundos e as áreas de ignorar."""
        if c.get("fogo") and self.modelo_fogo is not None:
            seg = float(min(60, max(2, c.get("fogo_segundos") or 5)))
            pols = c.get("fogo_ignorar") or []
            if e.fogo is None:
                e.fogo = FogoCamera(seg, pols)
            else:
                e.fogo.configurar(seg, pols)
        elif e.fogo is not None:
            f, e.fogo = e.fogo, None
            self._enviar_fogo(("zerar", e, f))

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
    def analisar(self, e: EstadoCamera, img: np.ndarray, ts: float, pos: float | None = None, sessao: int = 0, alta: np.ndarray | None = None) -> None:
        # Vídeo recomeçou (a posição voltou) ou a câmera reconectou: zera o acompanhamento,
        # para o corte não virar entrada falsa.
        if sessao != e.sessao or (pos is not None and e.ult_pos is not None and pos < e.ult_pos - 0.5):
            self._pessoas(e, e.aparencia.encerrar())  # fecha as passagens antes de contar a volta nova
            if e.placas is not None:
                self._veiculos(e, e.placas.encerrar(ts))
            if e.sessao and sessao == e.sessao:
                e.voltas += 1
            e.sessao = sessao
            e.rastreador = e.novo_rastreador()
            self._eventos(e, e.cerca.zerar(), img, [], set(), {}, ts)
            if e.fogo is not None:
                self._enviar_fogo(("zerar", e, e.fogo))
                e.fogo_enviado = 0.0
        e.ult_pos = pos
        t0 = time.perf_counter()
        xyxy, conf, cls = self.detector.detectar(img)
        e.tempos.append((time.perf_counter() - t0) * 1000)
        e.tempos = e.tempos[-50:]
        dets = sv.Detections(xyxy=xyxy, confidence=conf, class_id=cls) if len(xyxy) else sv.Detections.empty()
        dets = e.rastreador.update_with_detections(dets)
        h, w = img.shape[:2]
        lista = [(int(dets.tracker_id[i]) if dets.tracker_id is not None else -1, int(dets.class_id[i]), *(float(v) for v in dets.xyxy[i]), float(dets.confidence[i]))
                 for i in range(len(dets))]
        t1 = time.perf_counter()
        areas = self.areas.get(e.cam["id"], [])
        eventos, estados, dentro = e.cerca.passo(areas, lista, w, h, ts, pos, img)
        e.tempos_cerca = (getattr(e, "tempos_cerca", []) + [(time.perf_counter() - t1) * 1000])[-50:]
        self._escala(e, lista, w, h)
        try:  # aparência (etapa 3): separada da cerca; um erro aqui não para a cerca
            self._pessoas(e, e.aparencia.passo(lista, img, ts, pos, self.detector.acessorios()))
        except Exception as ex:
            log(f"câmera {e.cam['id']}: erro na aparência ({type(ex).__name__}: {str(ex)[:120]})")
        if e.placas is not None and alta is not None:
            try:  # placas (etapa 4): separada da cerca e da aparência; a leitura roda em outra linha
                self._veiculos(e, e.placas.passo(lista, alta, w / alta.shape[1], ts, pos))
            except Exception as ex:
                log(f"câmera {e.cam['id']}: erro nas placas ({type(ex).__name__}: {str(ex)[:120]})")
        if e.fogo is not None and not (e.cam["teste"] and e.voltas > 0):
            t_cam = pos if pos is not None else ts
            if abs(t_cam - e.fogo_enviado) >= 0.95:  # fumaça e fogo: no máximo 1 quadro por segundo, em outra linha
                e.fogo_enviado = t_cam
                try:
                    self.fila_fogo.put_nowait(("quadro", e, e.fogo, img, ts, pos))
                except queue.Full:
                    pass
        marcado = img.copy()
        self._desenhar_areas(marcado, areas, estados)
        self._desenhar(marcado, dets, dentro)
        texto = f"IA {len(dets)} na cena"
        cv2.putText(marcado, texto, (10, h - 12), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 3, cv2.LINE_AA)
        cv2.putText(marcado, texto, (10, h - 12), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
        if eventos:
            self._eventos(e, eventos, img, lista, dentro, estados, ts)
        with e.cond:
            e.marcado, e.cru = marcado, img
            e.marcado_seq += 1
            e.analisados.append(ts)
            e.analisados = [t for t in e.analisados if ts - t < 10]
            e.cond.notify_all()
        if ts - e.quadro_salvo > 60:  # imagem atual guardada para desenhar a cerca com a câmera desligada
            e.quadro_salvo = ts
            try:
                os.makedirs(PASTA_QUADROS, exist_ok=True)
                cv2.imwrite(f"{PASTA_QUADROS}/{e.cam['id']}.jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 85])
            except Exception:
                pass

    def _escala(self, e: EstadoCamera, lista: list[tuple], w: int, h: int) -> None:
        """Altura típica das pessoas em cada parte da imagem (para avisar 'área distante')."""
        for tid, c, x1, y1, x2, y2, cf in lista:
            if c != 1 or cf < 0.5 or y2 >= h * 0.985:
                continue
            gx = min(GRADE_C - 1, int((x1 + x2) / 2 / w * GRADE_C))
            gy = min(GRADE_L - 1, int(y2 / h * GRADE_L))
            e.escala_soma[gy, gx] += (y2 - y1) / h
            e.escala_n[gy, gx] += 1
        if e.escala_n.sum() > 20000:
            e.escala_soma *= 0.5
            e.escala_n *= 0.5

    def escala(self, cid: int) -> dict | None:
        e = self.cams.get(cid)
        if not e:
            return None
        med = np.where(e.escala_n > 0, e.escala_soma / np.maximum(e.escala_n, 1), 0)
        return {"colunas": GRADE_C, "linhas": GRADE_L, "altura": [[round(float(v), 4) if n >= 3 else None for v, n in zip(lm, ln)] for lm, ln in zip(med, e.escala_n)]}

    def _desenhar_areas(self, img: np.ndarray, areas: list[dict], estados: dict[int, str]) -> None:
        h, w = img.shape[:2]
        sobre = img.copy()
        for a in areas:
            est = estados.get(a["id"], "inativa")
            pts = (a["pts"] * [w, h]).astype(np.int32)
            cv2.fillPoly(sobre, [pts], COR_AREA[est])
        cv2.addWeighted(sobre, 0.14, img, 0.86, 0, img)
        for a in areas:
            est = estados.get(a["id"], "inativa")
            pts = (a["pts"] * [w, h]).astype(np.int32)
            cv2.polylines(img, [pts], True, COR_AREA[est], 2, cv2.LINE_AA)
            rot = _ascii(a["nome"]) + ("" if est != "inativa" else (" (pausada)" if not a.get("ativa", True) else " (fora do horario)"))
            x, y = int(pts[:, 0].min()) + 4, int(pts[:, 1].min()) + 16
            cv2.putText(img, rot, (x, y), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 3, cv2.LINE_AA)
            cv2.putText(img, rot, (x, y), cv2.FONT_HERSHEY_SIMPLEX, 0.5, COR_AREA[est], 1, cv2.LINE_AA)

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

    def _eventos(self, e: EstadoCamera, eventos: list[Evento], img: np.ndarray, lista: list[tuple], dentro: set[int], estados: dict[int, str], ts: float) -> None:
        for ev in eventos:
            en, a = ev.entrada, ev.area
            if ev.tipo == "novo":
                foto = self._foto(e, a, en, img, lista, estados)
                quem = "Pessoa" if en.classe == 1 else "Veículo"
                h, w = img.shape[:2]
                x1, y1, x2, y2 = en.caixa
                objeto = {"classe": self._rotulo(en.classe), "numero": en.tid, "caixa": [round(x1 / w, 4), round(y1 / h, 4), round(x2 / w, 4), round(y2 / h, 4)],
                          "pe": [round(en.pe[0] / w, 4), round(en.pe[1] / h, 4)], "confianca": round(en.confianca, 3),
                          "video_s": round(en.video_s, 2) if en.video_s is not None else None, "volta": e.voltas}
                self._enfileirar(("novo", en, e.cam["id"], a["id"], bool(e.cam["teste"]), f"{quem} na área \"{a['nome']}\"", objeto, foto, en.inicio, en.duracao, a["nome"], e.cam["nome"]))
            elif ev.tipo == "atualizar":
                self._enfileirar(("atualizar", en, en.duracao, None))
            else:
                self._enfileirar(("atualizar", en, en.duracao, en.ultimo_dentro))

    def _pessoas(self, e: EstadoCamera, passagens: list[Passagem]) -> None:
        """Passagens que terminaram: análise única da aparência e gravação (fila do banco).
        Vídeo de teste: só a 1ª volta, com o horário original do trecho quando ele existe."""
        if not passagens:
            return
        cam = e.cam
        if cam["teste"] and e.voltas > 0:
            return
        base = cam.get("inicio_original") if cam["teste"] else None
        for p in passagens:
            a = analisar_aparencia(p)
            if base is not None and p.pos_inicio is not None:
                entrou, saiu = base + p.pos_inicio, base + (p.pos_fim if p.pos_fim is not None else p.pos_inicio)
            else:
                entrou, saiu = p.inicio, p.fim
            item = ("pessoa", cam["id"], cam["nome"], bool(cam["teste"]), p.tid, entrou, saiu, p.pos_inicio, a)
            if self.ia is not None:
                try:
                    self.fila_ia.put_nowait(item)
                    continue
                except queue.Full:
                    log("aparência: fila do SigLIP cheia; pessoa gravada só com as cores por regra")
            a.pop("_crops", None)
            a.pop("_info", None)
            self._enfileirar(item)

    def _veiculos(self, e: EstadoCamera, rastros: list) -> None:
        """Passagens de veículo que terminaram (câmera de placas): resultado único e gravação (fila do banco).
        Vídeo de teste: só a 1ª volta, com o horário original do trecho quando ele existe."""
        if not rastros:
            return
        cam = e.cam
        if cam["teste"] and e.voltas > 0:
            return
        base = cam.get("inicio_original") if cam["teste"] else None
        for r in rastros:
            passou = base + r.pos_inicio if base is not None and r.pos_inicio is not None else r.inicio
            self._enfileirar(("veiculo", cam["id"], cam["nome"], bool(cam["teste"]), r.tid, passou, r.pos_inicio, cam.get("sentido"), resumo_placa(r)))

    def _lista_atencao(self, teste: bool) -> list:
        ts, lista = self.atencao.get(teste, (0.0, []))
        if time.time() - ts > 30:
            lista = self.banco.placas_atencao(teste)
            self.atencao[teste] = (time.time(), lista)
        return lista

    def _alerta_placa(self, vid: int, cid: int, cnome: str, teste: bool, passou: float, v: dict) -> None:
        """Placa em atenção: um alerta por passagem, só aviso no painel. Parcial ou parecida = "possível"."""
        achou = None
        for a in self._lista_atencao(teste):
            tipo = comparar_placa(v["placa_lida"], v["estado"], a["placa"])
            if tipo and (achou is None or (tipo == "confirmada" and achou[0] != "confirmada")):
                achou = (tipo, a)
        if not achou:
            return
        tipo, a = achou
        lida = v["placa_lida"] or "não legível"
        if tipo == "confirmada":
            desc = f"Placa em atenção {a['placa']} ({a['motivo']}). Leitura {lida}. Confira a foto antes de qualquer ação."
        else:
            desc = f"Possível placa em atenção {a['placa']} ({a['motivo']}). Leitura {lida} (não confirmada). Confira a foto antes de qualquer ação."
        objeto = {"veiculo_id": vid, "placa_lida": v["placa_lida"], "estado": v["estado"], "placa_lista": a["placa"], "lista_id": a["id"],
                  "resultado": tipo, "tipo_veiculo": v["tipo"], "conf": v["conf"]}
        aid = self.banco.alerta_placa(cid, cnome, teste, vid, "alto" if tipo == "confirmada" else "atencao", desc, objeto, v.get("foto") or b"", passou)
        if aid:
            log(f"alerta {aid}: placa em atenção ({tipo}) na câmera {cid}")

    def _laco_ia(self) -> None:
        """Análise única por pessoa com o SigLIP (vetor para buscar parecidas, cores e chapéu/boné)."""
        while True:
            item = self.fila_ia.get()
            a = item[-1]
            try:
                if a.get("_crops"):
                    self.ia.analisar(a["_crops"], a.get("_info") or [(bool(a.get("_baixo")), 999)] * len(a["_crops"]), a)
            except Exception as ex:
                log("aparência: SigLIP falhou nesta pessoa:", type(ex).__name__, str(ex)[:120])
            a.pop("_crops", None)
            a.pop("_info", None)
            self._enfileirar(item)

    def _enviar_fogo(self, item) -> None:
        try:
            self.fila_fogo.put(item, timeout=2)
        except queue.Full:
            log("fogo: fila cheia")

    def _laco_fogo(self) -> None:
        """Fumaça e fogo: análise (1 q/s por câmera) e regra; as gravações vão para a fila do banco."""
        while True:
            item = self.fila_fogo.get()
            try:
                if item[0] == "zerar":
                    _, e, f = item
                    aberto = f.zerar()
                    if aberto is not None:
                        self._enfileirar(("fogo_fim", aberto, time.time() - aberto["ini_ts"] if "ini_ts" in aberto else None))
                    continue
                _, e, f, img, ts, pos = item
                if f is not e.fogo:
                    continue
                t = pos if pos is not None else ts
                cam = e.cam
                base = cam.get("inicio_original") if cam["teste"] else None
                quando = base + pos if base is not None and pos is not None else ts
                for tipo, d in f.passo(self.modelo_fogo, img, t):
                    a = d["alerta"]
                    if tipo == "novo":
                        a["ini_ts"] = ts
                        foto = f.foto(d, cam["nome"], quando)
                        objeto = self._objeto_fogo(d, pos)
                        self._enfileirar(("fogo_novo", a, cam["id"], cam["nome"], bool(cam["teste"]), d["nome"], objeto, foto, d.get("quadros"), quando))
                    elif tipo == "atualiza":
                        foto = f.foto(d, cam["nome"], quando)
                        self._enfileirar(("fogo_atualiza", a, d["nome"], self._objeto_fogo(d, pos), foto, d["duracao"]))
                    else:
                        self._enfileirar(("fogo_fim", a, ts - a.get("ini_ts", ts)))
            except Exception as ex:
                log("fogo: erro na análise:", type(ex).__name__, str(ex)[:120])

    @staticmethod
    def _objeto_fogo(d: dict, pos: float | None) -> dict:
        a = d["alerta"]
        return {"fogo": 0 in a["classes"], "fumaca": 1 in a["classes"], "caixas": d["caixas"], "celulas": d["celulas"],
                "area_pct": d["area_pct"], "chance": d["chance"], "cresceu": d["cresceu"], "video_s": round(pos, 2) if pos is not None else None}

    def _enfileirar(self, item) -> None:
        try:
            self.fila.put_nowait(item)
        except queue.Full:
            log("fila do banco cheia; gravação descartada")

    def _gravador(self) -> None:
        while True:
            item = self.fila.get()
            try:
                if item[0] == "pessoa":
                    _, cid, cnome, teste, numero, entrou, saiu, video_s, a = item
                    self.banco.pessoa(cid, cnome, teste, numero, entrou, saiu, video_s, a)
                    self.pessoas_gravadas = getattr(self, "pessoas_gravadas", 0) + 1
                    continue
                if item[0] == "veiculo":
                    _, cid, cnome, teste, numero, passou, video_s, sentido, v = item
                    vid = self.banco.veiculo(cid, cnome, teste, numero, passou, video_s, sentido, v)
                    self.veiculos_gravados = getattr(self, "veiculos_gravados", 0) + 1
                    try:
                        self._alerta_placa(vid, cid, cnome, teste, passou, v)
                    except Exception as ex:
                        log("placas: alerta falhou:", type(ex).__name__, str(ex)[:120])
                    continue
                if item[0] == "fogo_novo":
                    _, a, cid, cnome, teste, nome, objeto, foto, quadros, quando = item
                    clipe = None
                    if quadros:
                        from fogo import clipe_mp4
                        clipe = clipe_mp4(quadros)
                    a["id"] = self.banco.alerta_fogo(cid, cnome, teste, nome, objeto, foto, quando, clipe)
                    log(f"alerta {a['id']}: {nome.lower()} na câmera {cid}{' (com vídeo curto)' if clipe else ''}")
                    continue
                if item[0] == "fogo_atualiza":
                    _, a, nome, objeto, foto, duracao = item
                    if a.get("id"):
                        self.banco.atualizar_fogo(a["id"], nome, objeto, foto, duracao, None)
                    continue
                if item[0] == "fogo_fim":
                    _, a, duracao = item
                    if a.get("id"):
                        self.banco.atualizar_fogo(a["id"], None, None, None, duracao, time.time())
                    continue
                if item[0] == "novo":
                    _, en, cam_id, area_id, teste, descricao, objeto, foto, inicio, duracao, area_nome, cam_nome = item
                    en.alerta_id = self.banco.alerta(cam_id, area_id, "Cerca digital", "alto", teste, descricao, objeto, foto,
                                                     entrou_em=inicio, duracao=duracao, area_nome=area_nome, camera_nome=cam_nome)
                    log(f"alerta {en.alerta_id}: cerca digital na câmera {cam_id}, área {area_id}")
                else:
                    _, en, duracao, saiu = item
                    if en.alerta_id:
                        self.banco.atualizar_alerta(en.alerta_id, duracao, saiu)
            except Exception as ex:
                log("banco: gravação falhou:", type(ex).__name__, str(ex)[:120])

    def _foto(self, e: EstadoCamera, a: dict, en, img: np.ndarray, lista: list[tuple], estados: dict[int, str]) -> bytes:
        """Foto do alerta: a área desenhada, a pessoa marcada e uma faixa com câmera, área, data e hora."""
        foto = img.copy()
        h, w = foto.shape[:2]
        pts = (a["pts"] * [w, h]).astype(np.int32)
        sobre = foto.copy()
        cv2.fillPoly(sobre, [pts], COR_ALERTA)
        cv2.addWeighted(sobre, 0.18, foto, 0.82, 0, foto)
        cv2.polylines(foto, [pts], True, COR_ALERTA, 2, cv2.LINE_AA)
        for tid, c, x1, y1, x2, y2, cf in lista:
            alvo = tid == en.tid
            cor = COR_ALERTA if alvo else ((200, 200, 200) if c == 1 else (120, 160, 200))
            cv2.rectangle(foto, (int(x1), int(y1)), (int(x2), int(y2)), cor, 3 if alvo else 1, cv2.LINE_AA)
            if alvo:
                cv2.circle(foto, (int((x1 + x2) / 2), int(y2)), 5, cor, -1, cv2.LINE_AA)
        quando = dt.datetime.fromtimestamp(en.inicio, FUSO).strftime("%d/%m/%Y %H:%M:%S")
        faixa = f"{_ascii(e.cam['nome'])}  |  {_ascii(a['nome'])}  |  {quando}"
        cv2.rectangle(foto, (0, 0), (w, 26), (0, 0, 0), -1)
        cv2.putText(foto, faixa, (8, 18), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
        ok, buf = cv2.imencode(".jpg", foto, [cv2.IMWRITE_JPEG_QUALITY, 80])
        return buf.tobytes()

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
        if not e or e.cru is None:
            p = f"{PASTA_QUADROS}/{cid}.jpg"  # câmera desligada: a última imagem guardada
            return cv2.imread(p) if cru and os.path.exists(p) else None
        with e.cond:
            return e.cru if cru else e.marcado

    def estado(self) -> dict:
        cams = []
        for cid, e in list(self.cams.items()):
            cams.append({
                "id": cid, "nome": e.cam["nome"], "teste": bool(e.cam["teste"]), "online": e.captura.online,
                "fps_alvo": FPS, "fps_analisado": round(len(e.analisados) / 10.0, 2),
                "inferencia_ms": round(float(np.median(e.tempos)), 1) if e.tempos else None,
                "cerca_ms": round(float(np.median(e.tempos_cerca)), 3) if getattr(e, "tempos_cerca", None) else None,
                "areas": len(self.areas.get(cid, [])), "voltas_video": e.voltas,
                "placas": e.placas is not None, "fogo": e.fogo is not None,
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
                "cameras": cams, "ligado_ha_s": int(time.time() - self.inicio),
                "placas": {"carregado": self.leitor_placas is not None, "veiculos_gravados": getattr(self, "veiculos_gravados", 0),
                           "leitura_ms": round(float(np.median(self.leitor_placas.tempos)), 1) if self.leitor_placas and self.leitor_placas.tempos else None},
                "fogo": {"carregado": self.modelo_fogo is not None,
                         "analise_ms": round(float(np.median(self.modelo_fogo.tempos)), 1) if self.modelo_fogo and self.modelo_fogo.tempos else None}}

    # ------------------------------------------------------------ laços
    def laco_analise(self) -> None:
        while True:
            fez = False
            for e in list(self.cams.values()):
                r = e.captura.pegar(e.ultimo_seq)
                if r is None:
                    continue
                img, seq, ts, pos, sessao, alta = r
                e.ultimo_seq = seq
                try:
                    self.analisar(e, img, ts, pos, sessao, alta)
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
                    if self.modelo_fogo is not None:
                        try:
                            self.banco.limpar_clipes(max(1, dias))
                        except Exception as ex:
                            log("limpeza de vídeos de fogo:", type(ex).__name__, str(ex)[:120])
                    try:
                        dp = int(self.banco.config("retencao_pessoas_dias", 7))
                        n = self.banco.limpar_pessoas(max(1, dp))
                        if n:
                            log(f"limpeza: {n} passagem(ns) de pessoas com mais de {dp} dias apagada(s)")
                    except Exception as ex:
                        log("limpeza de passagens:", type(ex).__name__, str(ex)[:120])
                    try:
                        dv = int(self.banco.config("retencao_veiculos_dias", 30))
                        n = self.banco.limpar_veiculos(max(1, dv))
                        if n:
                            log(f"limpeza: {n} passagem(ns) de veículos com mais de {dv} dias apagada(s)")
                    except Exception as ex:
                        log("limpeza de veículos:", type(ex).__name__, str(ex)[:120])
            except Exception as ex:
                log("sincronia:", type(ex).__name__, str(ex)[:160])
            time.sleep(SINCRONIZAR_S)


def main() -> None:
    log(f"motor FUNDAC iniciando (IA a {FPS} q/s por câmera)")
    marcar_existentes()  # vídeos antigos ganham a faixa de posição (uma vez só)
    motor = Motor()
    srv = criar(motor)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    threading.Thread(target=motor.laco_sincronia, daemon=True).start()
    signal.signal(signal.SIGTERM, lambda *_: os._exit(0))
    log(f"motor pronto (limite de CPU do contêiner: {motor.limite_cpu or 'sem limite'})")
    motor.laco_analise()


def _ascii(t: str) -> str:
    import unicodedata
    return unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode()


if __name__ == "__main__":
    main()
