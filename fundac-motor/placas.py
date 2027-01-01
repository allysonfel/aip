"""Leitura de placas no motor (etapa 4): acompanha cada veículo e junta as leituras num resultado.

  - Só em câmera marcada para ler placas.
  - Só dentro do veículo que o RF-DETR achou e só quando ele está perto o bastante (largura mínima).
  - Não lê todo quadro: no máximo uma leitura a cada 0,4 s por veículo e para quando já tem certeza.
  - A leitura roda numa linha separada; um erro aqui não para a cerca nem a busca pela roupa.
  - Placa só para a segurança da feira: nada de consulta externa.
"""

from __future__ import annotations

import queue
import threading
import time
from dataclasses import dataclass, field

import cv2
import numpy as np

from placa_ocr import Votacao, encaixar, padrao

TIPOS = {3: "carro", 4: "moto", 6: "ônibus", 8: "caminhão"}
MIN_LARG = {3: 360, 4: 120, 6: 420, 8: 420}   # largura mínima do veículo (px da câmera): placa com ~80 px ou mais (abaixo de 60 px os testes erram)
INTERVALO_S = 0.4
MAX_LEITURAS = 12
FIM_S = 3.5          # sem ver o veículo por 3,5 s: a passagem terminou
ESPERA_MAX_S = 6.0   # espera as leituras pendentes por no máximo isso depois do fim
FOTO_LADO = 480

PARECIDOS = [set("O0DQU"), set("I1LJ"), set("B8"), set("S5"), set("Z2"), set("G6"), set("A4"), set("T7")]


def _parecidos(a: str, b: str) -> bool:
    return a == b or any(a in g and b in g for g in PARECIDOS)


def comparar(lida: str, estado: str, alvo: str) -> str | None:
    """Placa lida x placa da lista: 'confirmada', 'possivel' ou None. Parcial ou parecida nunca é confirmada."""
    if not lida or len(lida) != 7 or len(alvo) != 7:
        return None
    if lida == alvo:
        return "confirmada" if estado == "lida" else "possivel"
    duv = sum(1 for a in lida if a == "?")
    dif = [(a, b) for a, b in zip(lida, alvo) if a != "?" and a != b]
    if not dif and duv <= 2:
        return "possivel"
    if len(dif) == 1 and duv == 0 and _parecidos(*dif[0]):
        return "possivel"
    return None


def melhor_leitura(leitor, img: np.ndarray, caixa, classe: int):
    """Uma leitura do veículo. None = pequeno demais (não tentou); (None, None, 0) = tentou e não achou placa."""
    h, w = img.shape[:2]
    x1, y1, x2, y2 = caixa
    bw, bh = x2 - x1, y2 - y1
    if bw < MIN_LARG.get(classe, 140):
        return None
    moto = classe == 4
    topo = 0.0 if moto else 0.3  # placa de carro fica na metade de baixo; na moto pode estar mais alta
    a = int(max(0, x1 - 0.04 * bw)); b = int(min(w, x2 + 0.04 * bw))
    c = int(max(0, y1 + topo * bh)); d = int(min(h, y2 + 0.04 * bh))
    rec = img[c:d, a:b]
    if rec.size == 0:
        return None, None, 0
    melhor, placa, larg = None, None, 0.0
    from placa_ocr import ESCALAS
    for lado in ESCALAS:  # tenta a escala menor (mais rápida); a maior só se não achou placa
        if melhor is not None:
            break
        for cand in leitor.ler_veiculo(rec, moto=moto, inteira=True, lado=lado):
          for op in encaixar(cand["texto"], cand["confs"], cand.get("alt")):
              nota = float(np.mean(op["confs"])) - 0.1 * len(op["trocas"])
              if melhor is None or nota > melhor[0]:
                  cx = cand["caixa"]
                  px1, py1 = int(max(0, cx[:, 0].min() - 4)), int(max(0, cx[:, 1].min() - 4))
                  px2, py2 = int(min(rec.shape[1], cx[:, 0].max() + 4)), int(min(rec.shape[0], cx[:, 1].max() + 4))
                  melhor, placa, larg = (nota, op), rec[py1:py2, px1:px2].copy(), float(cx[:, 0].max() - cx[:, 0].min())
    if melhor is None:
        return None, None, 0
    return melhor[1], placa, larg


def ler_imagem(leitor, img, caixa, classe):
    """Para o teste com fotos: uma imagem só."""
    r = melhor_leitura(leitor, img, caixa, classe)
    if r is None:
        return None
    op, _, larg = r
    v = Votacao()
    if op is not None:
        v.somar(op)
    res = v.resultado(minimo=1)
    res["larg"] = larg
    res["op"] = op  # para o teste recalcular com outro limite de confiança
    return res


def _jpeg(img: np.ndarray, lado: int = FOTO_LADO, minimo: int = 0) -> bytes:
    h, w = img.shape[:2]
    r = min(1.0, lado / max(h, w))
    if minimo and w * r < minimo:
        r = minimo / w
    if r != 1.0:
        img = cv2.resize(img, (max(1, int(w * r)), max(1, int(h * r))), interpolation=cv2.INTER_CUBIC if r > 1 else cv2.INTER_AREA)
    ok, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 85])
    return buf.tobytes()


@dataclass
class Rastro:
    tid: int
    inicio: float
    fim: float
    pos_inicio: float | None
    classes: dict = field(default_factory=dict)
    votacao: Votacao = field(default_factory=Votacao)
    tentativas: int = 0
    pendentes: int = 0
    ult_leitura: float = 0.0
    maior: float = 0.0
    foto: bytes | None = None
    placa_img: np.ndarray | None = None
    veic_img: np.ndarray | None = None  # o veículo no mesmo quadro da melhor leitura da placa
    placa_nota: float = -1.0
    larg_placa: float = 0.0
    fim_visto: float = 0.0

    def tipo(self) -> str:
        return TIPOS.get(max(self.classes, key=self.classes.get), "carro") if self.classes else "carro"

    def firme(self) -> bool:
        L = self.votacao.leituras
        if len(L) < 3:
            return False
        ult = ["".join(x["chars"]) for x in L[-3:]]
        return len(set(ult)) == 1 and all(min(x["confs"]) >= 0.9 for x in L[-3:])


class Leitor:
    """Linha única que faz as leituras de todas as câmeras (fila pequena; se encher, pula a leitura)."""

    def __init__(self, leitor) -> None:
        self.leitor = leitor
        self.fila: queue.Queue = queue.Queue(maxsize=8)
        self.trava = threading.Lock()
        self.tempos: list[float] = []
        threading.Thread(target=self._laco, daemon=True, name="placas").start()

    def pedir(self, r: Rastro, rec: np.ndarray, caixa, classe: int) -> bool:
        try:
            with self.trava:
                r.pendentes += 1
            self.fila.put_nowait((r, rec, caixa, classe))
            return True
        except queue.Full:
            with self.trava:
                r.pendentes -= 1
            return False

    def _laco(self) -> None:
        while True:
            r, rec, caixa, classe = self.fila.get()
            t0 = time.perf_counter()
            try:
                res = melhor_leitura(self.leitor, rec, caixa, classe)
                with self.trava:
                    if res is not None:
                        r.tentativas += 1
                        op, placa, larg = res
                        if op is not None:
                            r.votacao.somar(op)
                            nota = float(np.mean(op["confs"]))
                            if nota > r.placa_nota and placa is not None and placa.size:
                                r.placa_nota, r.placa_img, r.veic_img = nota, placa, rec
                            r.larg_placa = max(r.larg_placa, larg)
            except Exception:
                pass
            finally:
                with self.trava:
                    r.pendentes -= 1
                self.tempos = (self.tempos + [(time.perf_counter() - t0) * 1000])[-50:]


class PlacasCamera:
    def __init__(self, leitor: Leitor) -> None:
        self.leitor = leitor
        self.abertos: dict[int, Rastro] = {}
        self.fechando: list[Rastro] = []

    def passo(self, lista: list[tuple], alta: np.ndarray, escala: float, ts: float, pos: float | None) -> list[Rastro]:
        """lista: caixas no quadro de análise; alta: imagem da câmera na resolução original; escala = análise/original."""
        H, W = alta.shape[:2]
        for tid, c, x1, y1, x2, y2, cf in lista:
            if c not in TIPOS or tid < 0:
                continue
            r = self.abertos.get(tid)
            if r is None:
                r = self.abertos[tid] = Rastro(tid, ts, ts, pos)
            r.fim = ts
            r.classes[c] = r.classes.get(c, 0) + 1
            caixa = (x1 / escala, y1 / escala, x2 / escala, y2 / escala)
            bw = caixa[2] - caixa[0]
            if bw > r.maior:  # foto do veículo: a maior imagem dele
                r.maior = bw
                a, b, cc, d = int(max(0, caixa[0])), int(max(0, caixa[1])), int(min(W, caixa[2])), int(min(H, caixa[3]))
                if b < d and a < cc:
                    r.foto = _jpeg(alta[b:d, a:cc])
            if bw < MIN_LARG.get(c, 140) or ts - r.ult_leitura < INTERVALO_S or r.tentativas + r.pendentes >= MAX_LEITURAS or r.firme():
                continue
            r.ult_leitura = ts
            # recorte com folga (a leitura roda em outra linha; a imagem original não é guardada)
            a, b = int(max(0, caixa[0] - 0.05 * bw)), int(max(0, caixa[1]))
            cc, d = int(min(W, caixa[2] + 0.05 * bw)), int(min(H, caixa[3] + 0.05 * (caixa[3] - caixa[1])))
            rec = alta[b:d, a:cc].copy()
            self.leitor.pedir(r, rec, (caixa[0] - a, caixa[1] - b, caixa[2] - a, caixa[3] - b), c)
        for tid in [t for t, r in self.abertos.items() if ts - r.fim > FIM_S]:
            r = self.abertos.pop(tid)
            r.fim_visto = ts
            self.fechando.append(r)
        return self._prontos(ts)

    def _prontos(self, ts: float, tudo: bool = False) -> list[Rastro]:
        prontos, resto = [], []
        for r in self.fechando:
            if tudo or r.pendentes <= 0 or ts - r.fim_visto > ESPERA_MAX_S:
                if r.tentativas > 0:
                    prontos.append(r)
            else:
                resto.append(r)
        self.fechando = resto
        return prontos

    def encerrar(self, ts: float) -> list[Rastro]:
        """Vídeo recomeçou ou a câmera parou: fecha tudo (espera um pouco as leituras pendentes)."""
        self.fechando += list(self.abertos.values())
        self.abertos.clear()
        fim = time.time() + 2.0
        while any(r.pendentes > 0 for r in self.fechando) and time.time() < fim:
            time.sleep(0.05)
        return self._prontos(ts, tudo=True)


def resumo(r: Rastro) -> dict:
    res = r.votacao.resultado()
    return {
        "tipo": r.tipo(), "placa_lida": res["placa"], "estado": res["estado"], "padrao": padrao(res["placa"]) if res["placa"] else None,
        "conf": res["conf"], "leituras": r.tentativas, "trocas": res["trocas"], "largura_placa_px": round(r.larg_placa, 1) if r.larg_placa else None,
        "foto": _jpeg(r.veic_img) if r.veic_img is not None else r.foto, "placa_jpeg": _jpeg(r.placa_img, 400, minimo=240) if r.placa_img is not None else None,
    }
