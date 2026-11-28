"""Autoatendimento no modelo Everseen: roda as câmeras de cada compra
(config/autoatendimento/compras.yaml), compara com o cupom do PDV e gera o
material do painel em public/bonanza/autoatendimento/<compra>/.

O que a câmera viu sai das detecções já em cache (detectar_varejo.py,
Grounding DINO) com as mesmas medições de analisar_varejo.py: passagens pelo
leitor (duas câmeras), produto parado fora do fluxo e ocupação do cesto.
A IA de imagem (Groq) só identifica o produto das passagens sem bip.

Uso (de visao-ia/):
    PYTHONPATH="src;." .venv/Scripts/python.exe processar_autoatendimento.py [compra ...]
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import cv2
import numpy as np
import yaml

import analisar_varejo as V
from aip_visao.autoatendimento.comparador import Bip, Comparador, Divergencia, ItemParado, PassagemCamera, fundir_passagens
from aip_visao.config import RAIZ
from aip_visao.prevencao.comportamento import ClienteIaImagem

CONFIG = RAIZ / "config" / "autoatendimento"
ORIGEM = RAIZ / "uploads" / "bonanza" / "intel"
PAINEL = RAIZ.parent / "public" / "bonanza" / "autoatendimento"
ANTES_S, DEPOIS_S = 6.0, 4.0
NOME_DIV = {
    "ITEM_SEM_BIP": "Produto passou e não registrou",
    "ITENS_JUNTOS": "Dois produtos juntos, um bip",
    "ITEM_FORA_DO_FLUXO": "Produto deixado fora do fluxo",
    "ITEM_NO_CESTO": "Produto esquecido no cesto",
}
INSTRUCAO_PRODUTO = (
    "These are top-down frames from a supermarket self-checkout camera. A hand is passing a grocery product over the barcode scanner. "
    "Identify the product being held (not the basket, not the bags). Answer in Brazilian Portuguese, short and generic, with colour and "
    'packaging and the brand if it is readable, e.g. "pacote amarelo de chocolate Nestlé", "lata de milho em conserva". '
    'JSON only: {"produto":"...","confianca":0.0-1.0}'
)


def ffmpeg() -> str:
    import imageio_ffmpeg

    return imageio_ffmpeg.get_ffmpeg_exe()


def ret_para_poli(r):
    x1, y1, x2, y2 = r
    return [[x1, y1], [x2, y1], [x2, y2], [x1, y2]]


def salvar_jpg(caminho: Path, img: np.ndarray, q: int = 85) -> None:
    ok, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, q])
    caminho.write_bytes(buf.tobytes())


def quadro(video: Path, t: float) -> np.ndarray | None:
    cap = cv2.VideoCapture(str(video))
    cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
    ok, img = cap.read()
    cap.release()
    return img if ok else None


def nitidez(img: np.ndarray) -> float:
    return float(cv2.Laplacian(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), cv2.CV_64F).var()) if img.size else 0.0


def recorte_mais_nitido(video: Path, t: float, caixa) -> np.ndarray | None:
    """Entre 5 quadros em volta de t, o recorte do produto com menos borrão."""
    melhores = []
    for dt in (-0.4, -0.2, 0.0, 0.2, 0.4):
        img = quadro(video, max(0.0, t + dt))
        if img is not None:
            r = recortar(img, caixa)
            melhores.append((nitidez(r), r))
    return max(melhores, key=lambda x: x[0])[1] if melhores else None


def recortar(img: np.ndarray, caixa, margem=0.6) -> np.ndarray:
    h, w = img.shape[:2]
    x1, y1, x2, y2 = caixa
    mx, my = (x2 - x1) * margem, (y2 - y1) * margem
    a, b, c, d = int(max(0, (x1 - mx) * w)), int(max(0, (y1 - my) * h)), int(min(w, (x2 + mx) * w)), int(min(h, (y2 + my) * h))
    return img[b:d, a:c].copy()


def publicar(video: Path, destino: Path) -> tuple[int, int, float]:
    if not destino.exists():
        subprocess.run([ffmpeg(), "-v", "error", "-y", "-i", str(video), "-vf", "scale='if(gt(iw,ih),960,-2)':'if(gt(iw,ih),-2,960)',fps=15", "-c:v", "libx264", "-preset", "slow", "-crf", "28", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", str(destino)], check=True)
    cap = cv2.VideoCapture(str(destino))
    w, h, dur = int(cap.get(3)), int(cap.get(4)), cap.get(cv2.CAP_PROP_FRAME_COUNT) / (cap.get(cv2.CAP_PROP_FPS) or 15)
    cap.release()
    return w, h, round(dur, 2)


def clipe(video: Path, destino: Path, t: float, caixa, titulo: str) -> None:
    """Trecho de ANTES_S antes a DEPOIS_S depois, com a caixa do produto em vermelho."""
    cap = cv2.VideoCapture(str(video))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    ini = max(0.0, t - ANTES_S)
    cap.set(cv2.CAP_PROP_POS_MSEC, ini * 1000)
    w, h = int(cap.get(3)), int(cap.get(4))
    esc = 960 / max(w, h)
    tam = (int(w * esc) // 2 * 2, int(h * esc) // 2 * 2)
    tmp = Path(tempfile.gettempdir()) / f"auto-{destino.stem}.avi"
    out = cv2.VideoWriter(str(tmp), cv2.VideoWriter_fourcc(*"MJPG"), fps, tam)
    n = int((ANTES_S + DEPOIS_S) * fps)
    for i in range(n):
        ok, img = cap.read()
        if not ok:
            break
        img = cv2.resize(img, tam)
        ti = ini + i / fps
        if caixa and abs(ti - t) <= 2.5:
            x1, y1, x2, y2 = caixa
            cv2.rectangle(img, (int(x1 * tam[0]), int(y1 * tam[1])), (int(x2 * tam[0]), int(y2 * tam[1])), (40, 40, 235), 4)
        if ti >= t:
            cv2.rectangle(img, (0, 0), (tam[0], 46), (30, 30, 200), -1)
            cv2.putText(img, titulo, (14, 32), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (255, 255, 255), 2, cv2.LINE_AA)
        out.write(img)
    out.release()
    cap.release()
    subprocess.run([ffmpeg(), "-y", "-loglevel", "error", "-i", str(tmp), "-c:v", "libx264", "-crf", "27", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(destino)], check=True)
    tmp.unlink()


def passagens_camera(papel: str, cam: dict) -> list[PassagemCamera]:
    d = V.carregar(cam["video"])
    leitor = ret_para_poli(cam["zonas"]["leitor"])
    ps, _ = V.passagens_leitor(d, leitor, cam.get("area_max", 0.2), cam.get("confianca", 0.28))
    saida = []
    for p in ps:
        cx = p["caixas"]
        caixa = [round(min(c[0] for c in cx), 4), round(min(c[1] for c in cx), 4), round(max(c[2] for c in cx), 4), round(max(c[3] for c in cx), 4)] if cx else None
        saida.append(PassagemCamera(papel, p["ini"], p["fim"], max(1, p["max_mov"]), p["t_max"], caixa))
    return saida


def suavizar(serie, k=2):
    return [(t, float(np.median([o for _, o, *_ in serie[max(0, i - k): i + k + 1]]))) for i, (t, *_) in enumerate(serie)]


def processar(compra: dict, regras: dict) -> None:
    cid = compra["id"]
    destino = PAINEL / cid
    if destino.exists():
        shutil.rmtree(destino)
    (destino / "clipes").mkdir(parents=True)
    (destino / "evidencias").mkdir()
    cams = compra["cameras"]
    videos = {papel: ORIGEM / f"{c['video']}.mp4" for papel, c in cams.items()}

    # 1) O que as câmeras viram
    por_cam = {papel: passagens_camera(papel, c) for papel, c in cams.items() if "leitor" in c["zonas"]}
    fundidas = []
    if len(por_cam) >= 2:
        a, b = list(por_cam.values())[:2]
        fundidas = fundir_passagens(a, b, float(regras["ajustes"].get("concordancia_cameras_s", 1.5)))
    parados, cesto, caixas_cesto = [], None, []
    if "cesto" in cams:
        c = cams["cesto"]
        if "fora_do_fluxo" in c["zonas"]:
            d = V.carregar(c["video"])
            tr = V.trilhas_paradas(d["quadros"], V.no_zona(ret_para_poli(c["zonas"]["fora_do_fluxo"])), iou_min=0.3, folga=4.0)
            parados = [ItemParado("cesto", t.inicio, t.fim, [round(v, 4) for v in t.caixa]) for t in tr if t.hits >= 20]
        bruto = V.ocupacao_cesto(videos["cesto"], c["zonas"]["cesto"], t_vazio_ref=float(c["cesto_vazio_t"]))
        cesto = suavizar(bruto)
        caixas_cesto = [(t, cx) for t, _, cx in bruto if cx]
    for papel, ps in por_cam.items():
        print(f"  {papel}: {len(ps)} passagens")
    print(f"  confirmadas pelas duas câmeras: {len(fundidas)}; parados: {[(round(p.ini, 1), round(p.fim, 1)) for p in parados]}")

    # 2) Comparação com o cupom
    ia = ClienteIaImagem({"modelo": "qwen/qwen3.8-27b", "max_tokens": 80, "tamanho_max_imagem": 320})
    identificados: dict[float, dict] = {}

    def identificar(p) -> str:
        imgs = []
        for papel, vista in p.vistas.items():
            if vista.caixa:
                r = recorte_mais_nitido(videos[papel], vista.t_max, vista.caixa)
                if r is not None:
                    imgs.append(r)
        r = ia.analisar(imgs, INSTRUCAO_PRODUTO) if imgs else None
        nome = str((r or {}).get("produto", "")).strip()[:60]
        identificados[round(p.ini, 2)] = {"produto": nome, "imagens": imgs}
        return nome

    bips = [Bip(float(b["t"]), b["produto"], float(b["qtd"]), float(b["preco"])) for b in compra["cupom"]]
    divs = Comparador(regras).comparar(fundidas, bips, float(compra["pagamento_t"]), parados=parados, cesto=cesto, identificar=identificar)
    for d in divs:  # produto no cesto: marca a parte do cesto que ainda difere do cesto vazio
        if d.tipo == "ITEM_NO_CESTO" and caixas_cesto:
            perto = [cx for t, cx in caixas_cesto if abs(t - d.t) <= 1.5]
            if perto:
                d.caixa = [round(float(np.median([c[k] for c in perto])), 4) for k in range(4)]

    # 3) Vídeos, clipes e evidências
    tamanhos = {papel: publicar(videos[papel], destino / f"camera-{papel}.mp4") for papel in cams}
    for papel in cams:  # imagem parada de cada câmera (tela de regras)
        img = quadro(videos[papel], 2.0)
        if img is not None:
            esc = 960 / max(img.shape[:2])
            salvar_jpg(destino / f"camera-{papel}.jpg", cv2.resize(img, (int(img.shape[1] * esc), int(img.shape[0] * esc))), 80)
    for d in divs:
        t_cam = float(d.detalhes.get("t_camera", d.t))
        clipe(videos[d.camera], destino / "clipes" / f"{d.id}.mp4", t_cam, d.caixa, NOME_DIV[d.tipo])
        img = quadro(videos[d.camera], t_cam)
        if img is not None:
            if d.caixa:
                h, w = img.shape[:2]
                cv2.rectangle(img, (int(d.caixa[0] * w), int(d.caixa[1] * h)), (int(d.caixa[2] * w), int(d.caixa[3] * h)), (40, 40, 235), max(3, w // 300))
            esc = 960 / max(img.shape[:2])
            salvar_jpg(destino / "evidencias" / f"{d.id}.jpg", cv2.resize(img, (int(img.shape[1] * esc), int(img.shape[0] * esc))))
        ident = identificados.get(round(d.detalhes.get("passagem", [None])[0] or -1, 2))
        if ident:
            for i, im in enumerate(ident["imagens"]):
                salvar_jpg(destino / "evidencias" / f"{d.id}-produto-{i + 1}.jpg", im)
            d.detalhes["recortes_ia"] = [f"{d.id}-produto-{i + 1}.jpg" for i in range(len(ident["imagens"]))]
        print(f"  {d.id} {d.tipo} t={d.t} tela={d.t_tela} -> {d.status} {d.t_resolucao or d.t_fiscal} visto='{d.produto_visto}'")

    # 4) Placar contra a conferência manual
    esperado = compra.get("esperado") or []
    placar = []
    for e in esperado:
        achou = next((d for d in divs if d.tipo == e["tipo"] and abs(d.t - float(e["t"])) <= 3.0), None)
        placar.append({"tipo": e["tipo"], "real": e["texto"], "t_real": e["t"], "ia": (f"{NOME_DIV[achou.tipo]} aos {achou.t:.1f} s".replace(".", ",") if achou else "não apontou"), "ok": achou is not None})
    extras = [d for d in divs if not any(d.tipo == e["tipo"] and abs(d.t - float(e["t"])) <= 3.0 for e in esperado)]

    dados = {
        "compra": {k: compra[k] for k in ("id", "nome", "terminal", "credito", "pagamento_t")},
        "cameras": [
            {"papel": papel, "nome": c["nome"], "video": f"/bonanza/autoatendimento/{cid}/camera-{papel}.mp4", "largura": tamanhos[papel][0], "altura": tamanhos[papel][1], "duracao": tamanhos[papel][2],
             "zonas": [{"id": z, "poli": ret_para_poli(r)} for z, r in c["zonas"].items()]}
            for papel, c in cams.items()
        ],
        "cupom": compra["cupom"],
        "faltou_no_cupom": compra.get("faltou_no_cupom") or [],
        "passagens": [{"ini": round(p.ini, 2), "fim": round(p.fim, 2), "itens": p.itens, "bips": [b.produto for b in p.bips]} for p in fundidas],
        "passagens_por_camera": {papel: len(ps) for papel, ps in por_cam.items()},
        "cesto": [{"t": round(t, 2), "o": round(o, 1)} for t, o in (cesto or [])],
        "divergencias": [div_json(d) for d in divs],
        "placar": {"itens": placar, "extras": [div_json(d) for d in extras], "passagens_reais": compra.get("passagens_reais"), "passagens_confirmadas": len(fundidas)},
        "consultas_ia": ia.chamadas,
    }
    (destino / "dados.json").write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":"), default=float), encoding="utf-8")
    print(f"[{cid}] {len(divs)} divergências; {sum(1 for p in placar if p['ok'])}/{len(placar)} esperadas; {len(extras)} a mais; IA {ia.chamadas}x")


def div_json(d: Divergencia) -> dict:
    return {
        "id": d.id, "tipo": d.tipo, "nome": NOME_DIV[d.tipo], "t": d.t, "t_tela": d.t_tela, "camera": d.camera, "caixa": d.caixa,
        "produto_visto": d.produto_visto, "status": d.status, "t_resolucao": d.t_resolucao, "t_fiscal": d.t_fiscal,
        "bip_resolucao": d.bip_resolucao.produto if d.bip_resolucao else None, "detalhes": d.detalhes,
        "clipe": f"{d.id}.mp4", "quadro": f"{d.id}.jpg",
    }


def main() -> None:
    regras = yaml.safe_load((CONFIG / "regras.yaml").read_text(encoding="utf-8"))
    compras = yaml.safe_load((CONFIG / "compras.yaml").read_text(encoding="utf-8"))["compras"]
    pedidas = sys.argv[1:]
    for c in compras:
        if not pedidas or c["id"] in pedidas:
            print(f"== {c['id']}")
            processar(c, regras)
    (PAINEL / "regras.json").write_text(json.dumps(regras, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
