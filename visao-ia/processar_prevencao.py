"""Roda a prevenção de perdas sobre o vídeo de uma câmera e gera o material
do painel (/bonanza): dados.json (zonas, linha do tempo das pessoas, alertas,
resumo), recortes de evidência e um clipe curto de cada alerta.

Uso (de visao-ia/, com PYTHONPATH=src por causa do "é" de André):
    PYTHONPATH=src .venv/Scripts/python.exe processar_prevencao.py referencia-intel
    ... --trajetorias      só desenha o caminho do pé de cada pessoa (para posicionar as zonas)
    ... --sem-postura      pula a análise de postura (mais rápido)

GROQ_API_KEY no ambiente liga a confirmação pela IA de imagem.
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import tempfile
import time
from pathlib import Path

import cv2
import numpy as np
import yaml

from aip_visao.config import RAIZ, MotorConfig, TrackerConfig, CameraConfig
from aip_visao.offline import _quadros_por_indice, detectar_video
from aip_visao.prevencao.loja import CONFIG, Alerta, PrevencaoLoja
from aip_visao.prevencao.sessoes import ZonaLoja
from aip_visao.regras import RegrasCamera

PAINEL_PUBLIC = RAIZ.parent / "public" / "bonanza" / "prevencao"
COR_ZONA = {"ALTO_VALOR": (0, 170, 255), "CAIXA": (90, 200, 60), "SAIDA": (255, 140, 40), "RESTRITA": (60, 60, 230)}
CLIPE_ANTES_S, CLIPE_DEPOIS_S = 6.0, 4.0


def salvar_jpg(caminho: Path, img: np.ndarray, qualidade: int = 85) -> None:
    """cv2.imwrite falha calado em caminho com acento (Windows): grava pelo Python."""
    ok, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, qualidade])
    if not ok:
        raise RuntimeError(f"não codificou {caminho.name}")
    caminho.write_bytes(buf.tobytes())


def ffmpeg() -> str:
    import imageio_ffmpeg

    return imageio_ffmpeg.get_ffmpeg_exe()


def carregar_camera(cam_id: str) -> dict:
    cams = yaml.safe_load((CONFIG / "cameras.yaml").read_text(encoding="utf-8"))["cameras"]
    cam = next((c for c in cams if c["id"] == cam_id), None)
    if cam is None:
        raise SystemExit(f"câmera não encontrada em cameras.yaml: {cam_id}")
    return cam


def rastrear(video: Path, fps: float):
    """Gera (ts, imagem, {id: (pé normalizado, caixa px)}) por quadro analisado."""
    motor = MotorConfig.carregar()
    quadros, (w, h) = detectar_video(video, fps, motor=motor)
    cfg = TrackerConfig.carregar("default")
    regras = RegrasCamera(CameraConfig(id="prev", nome="prev", fonte="", fps_analise=fps), cfg, fps)
    imagens = _quadros_por_indice(video, {q.indice for q in quadros})
    for q in quadros:
        imagem = next(imagens)
        dets = q.deteccoes[q.deteccoes.confidence >= cfg.det_conf_threshold] if len(q.deteccoes) else q.deteccoes
        r = regras.atualizar(dets, q.ts, w, h)
        pessoas = {}
        for tid, (x1, y1, x2, y2) in zip(r.tracker_id.tolist(), r.xyxy.tolist()):
            pessoas[int(tid)] = (((x1 + x2) / 2 / w, y2 / h), (x1, y1, x2, y2))
        yield q.indice, q.ts, imagem, pessoas, (w, h)


def desenhar_zonas(img: np.ndarray, zonas: list[ZonaLoja]) -> None:
    h, w = img.shape[:2]
    camada = img.copy()
    for z in zonas:
        pts = np.array([[x * w, y * h] for x, y in z.poligono], np.int32)
        cv2.fillPoly(camada, [pts], COR_ZONA[z.tipo])
        cv2.polylines(img, [pts], True, COR_ZONA[z.tipo], 2)
    cv2.addWeighted(camada, 0.22, img, 0.78, 0, img)
    for z in zonas:
        x, y = z.poligono[0]
        esc = w / 1280
        cv2.putText(img, z.nome, (int(x * w + 6 * esc), int(y * h + 26 * esc)), cv2.FONT_HERSHEY_SIMPLEX, 0.75 * esc, (255, 255, 255), max(2, int(2 * esc)), cv2.LINE_AA)


def so_trajetorias(cam: dict, zonas: list[ZonaLoja]) -> None:
    video = RAIZ / cam["fonte"]
    caminhos: dict[int, list] = {}
    fundo = None
    for _, ts, img, pessoas, (w, h) in rastrear(video, cam["fps_analise"]):
        fundo = img if fundo is None else fundo
        for pid, (pe, _) in pessoas.items():
            caminhos.setdefault(pid, []).append((int(pe[0] * w), int(pe[1] * h)))
    img = fundo.copy()
    desenhar_zonas(img, zonas)
    rng = np.random.default_rng(1)
    for pid, pts in caminhos.items():
        cor = tuple(int(c) for c in rng.integers(60, 255, 3))
        cv2.polylines(img, [np.array(pts, np.int32)], False, cor, 3)
        cv2.putText(img, str(pid), pts[0], cv2.FONT_HERSHEY_SIMPLEX, 0.8, cor, 2)
    saida = RAIZ / "videos" / "prevencao" / f"trajetorias-{cam['id']}.jpg"
    salvar_jpg(saida, cv2.resize(img, (1280, int(1280 * h / w))))
    print(f"{len(caminhos)} pessoas; imagem em {saida}")


def anotar(img: np.ndarray, zonas, pessoas, sessoes, destaque: int | None) -> np.ndarray:
    img = img.copy()
    desenhar_zonas(img, zonas)
    for pid, (_, (x1, y1, x2, y2)) in pessoas.items():
        cor = (40, 40, 240) if pid == destaque else (230, 230, 230)
        cv2.rectangle(img, (int(x1), int(y1)), (int(x2), int(y2)), cor, 3 if pid == destaque else 1)
        esc = img.shape[1] / 1280
        cv2.putText(img, f"#{pid}", (int(x1), int(y1 - 8 * esc)), cv2.FONT_HERSHEY_SIMPLEX, 0.75 * esc, cor, max(2, int(2 * esc)), cv2.LINE_AA)
    return img


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("camera")
    ap.add_argument("--trajetorias", action="store_true")
    ap.add_argument("--sem-postura", action="store_true")
    args = ap.parse_args()

    cam = carregar_camera(args.camera)
    zonas = [ZonaLoja(z["id"], z["nome"], z["tipo"], [tuple(p) for p in z["poligono"]]) for z in cam["zonas"]]
    if args.trajetorias:
        so_trajetorias(cam, zonas)
        return

    video = RAIZ / cam["fonte"]
    loja = PrevencaoLoja(zonas, com_postura=not args.sem_postura)
    destino = PAINEL_PUBLIC / cam["id"]
    if destino.exists():
        shutil.rmtree(destino)
    (destino / "evidencias").mkdir(parents=True)
    (destino / "clipes").mkdir()

    t0 = time.time()
    linha_do_tempo = []
    quadro_por_ts: dict[float, int] = {}
    tamanho = (0, 0)
    for indice, ts, img, pessoas, (w, h) in rastrear(video, cam["fps_analise"]):
        if tamanho == (0, 0):
            salvar_jpg(destino / "camera.jpg", cv2.resize(img, (1280, int(1280 * h / w))), 80)
        tamanho = (w, h)
        quadro_por_ts[round(ts, 2)] = indice
        novos = loja.processar(ts, img, pessoas)
        linha_do_tempo.append({
            "t": round(ts, 2),
            "p": [[pid, round(c[0] / w, 4), round(c[1] / h, 4), round(c[2] / w, 4), round(c[3] / h, 4), sorted(loja.sessoes.sessoes[pid].zonas_atuais)] for pid, (_, c) in pessoas.items()],
        })
        for a in novos:
            print(f"  {ts:6.1f}s  {a.gravidade:7s} {a.nome} · pessoa #{a.pessoa_id} · {a.zona_nome} · {a.detalhes}")
            nome = f"{a.id}-quadro.jpg"
            salvar_jpg(destino / "evidencias" / nome, cv2.resize(anotar(img, zonas, pessoas, loja.sessoes, a.pessoa_id), (1280, int(1280 * h / w))), 82)
            a.detalhes["_quadro"] = nome
            recortes = []
            for i, r in enumerate(a.evidencias):
                n = f"{a.id}-recorte-{i + 1}.jpg"
                salvar_jpg(destino / "evidencias" / n, r.imagem)
                recortes.append({"arquivo": n, "t": round(r.ts, 2)})
            a.detalhes["_recortes"] = recortes

    duracao = linha_do_tempo[-1]["t"] if linha_do_tempo else 0
    print(f"análise: {time.time() - t0:.0f}s para {duracao:.0f}s de vídeo; poses: {loja.postura.poses_calculadas if loja.postura else 0}; consultas à IA: {loja.postura.ia.chamadas if loja.postura else 0}")

    # Vídeo para o player (H.264, 1280 px) e um clipe anotado por alerta.
    subprocess.run([ffmpeg(), "-y", "-loglevel", "error", "-i", str(video), "-an", "-vf", "scale=1280:-2", "-c:v", "libx264", "-crf", "26", "-preset", "veryfast", "-movflags", "+faststart", str(destino / "video.mp4")], check=True)
    gravar_clipes(video, loja.alertas, linha_do_tempo, zonas, destino, tamanho)

    dados = {
        "camera": {"id": cam["id"], "nome": cam["nome"], "credito": cam.get("credito"), "largura": tamanho[0], "altura": tamanho[1], "duracao_s": duracao, "fps_analise": cam["fps_analise"]},
        "zonas": [{"id": z.id, "nome": z.nome, "tipo": z.tipo, "poligono": z.poligono} for z in zonas],
        "alertas": [alerta_json(a) for a in loja.alertas],
        "analises_postura": [
            {"pessoa_id": r.pessoa_id, "zona_id": r.zona_id, "t": round(r.ts, 2), "status": r.status, "confianca": round(r.confianca, 2), "mensagem": r.mensagem, "quadros": r.quadros}
            for r in loja.resultados_postura
        ],
        "resumo": {
            "pessoas": len({p[0] for q in linha_do_tempo for p in q["p"]}),
            "eventos": loja.eventos_contados,
            "poses": loja.postura.poses_calculadas if loja.postura else 0,
            "consultas_ia": loja.postura.ia.chamadas if loja.postura else 0,
        },
        "configuracao": configuracao(loja),
        "linha_do_tempo": linha_do_tempo,
    }
    (destino / "dados.json").write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(loja.alertas)} alertas; arquivos em {destino}")


def configuracao(loja: PrevencaoLoja) -> dict:
    """Cópia do que o motor usou (regras.yaml, padroes.yaml, alertas.yaml), para o painel mostrar."""
    padroes = yaml.safe_load((CONFIG / "padroes.yaml").read_text(encoding="utf-8"))
    return {
        "ajustes": loja.cfg_regras.get("ajustes") or {},
        "variaveis": loja.cfg_regras.get("variaveis") or {},
        "regras": [
            {"id": r["id"], "nome": r.get("nome", r["id"]), "ligada": r.get("ligada", True), "gatilho": r["gatilho"], "condicoes": r.get("condicoes") or [],
             "acoes": [{"tipo": a["tipo"], **{k: v for k, v in (a.get("params") or {}).items() if k != "detalhes"}} for a in r.get("acoes") or []]}
            for r in loja.cfg_regras["regras"]
        ],
        "alertas": loja.cfg_alertas,
        "padroes": {
            k: {"descricao": v.get("descricao"), "ligado": v.get("ligado", True), "fases": v.get("postura", {}).get("fases", []),
                "confianca_minima_alerta": v.get("postura", {}).get("confianca_minima_alerta"),
                "ia_quadros": (v.get("ia") or {}).get("quadros"), "ia_confianca_minima": (v.get("ia") or {}).get("confianca_minima")}
            for k, v in (padroes.get("padroes") or {}).items()
        },
        "ia_modelo": (padroes.get("ia_imagem") or {}).get("modelo"),
    }


def alerta_json(a: Alerta) -> dict:
    d = dict(a.detalhes)
    return {
        "id": a.id, "tipo": a.tipo, "nome": a.nome, "gravidade": a.gravidade, "regra": a.regra_id, "pessoa": a.pessoa_id,
        "t": a.ts, "zona_id": a.zona_id, "zona": a.zona_nome, "entrega": a.entrega,
        "quadro": d.pop("_quadro", None), "recortes": d.pop("_recortes", []), "clipe": f"{a.id}.mp4", "detalhes": d,
    }


def gravar_clipes(video: Path, alertas: list[Alerta], linha, zonas, destino: Path, tamanho) -> None:
    if not alertas:
        return
    w, h = tamanho
    cap = cv2.VideoCapture(str(video))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    for a in alertas:
        ini, fim = max(0.0, a.ts - CLIPE_ANTES_S), a.ts + CLIPE_DEPOIS_S
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(ini * fps))
        tmp = Path(tempfile.gettempdir()) / f"prevencao-{a.id}.avi"  # VideoWriter também não aceita acento
        out = cv2.VideoWriter(str(tmp), cv2.VideoWriter_fourcc(*"MJPG"), fps, (1280, int(1280 * h / w)))
        i = int(ini * fps)
        while i / fps <= fim:
            ok, img = cap.read()
            if not ok:
                break
            t = i / fps
            q = min(linha, key=lambda x: abs(x["t"] - t))
            pessoas = {p[0]: (None, (p[1] * w, p[2] * h, p[3] * w, p[4] * h)) for p in q["p"]}
            quadro = anotar(img, zonas, pessoas, None, a.pessoa_id)
            if t >= a.ts:
                cv2.rectangle(quadro, (0, 0), (w, 70), (30, 30, 200), -1)
                cv2.putText(quadro, f"ALERTA: {a.nome}", (24, 48), cv2.FONT_HERSHEY_SIMPLEX, 1.4, (255, 255, 255), 3, cv2.LINE_AA)
            out.write(cv2.resize(quadro, (1280, int(1280 * h / w))))
            i += 1
        out.release()
        subprocess.run([ffmpeg(), "-y", "-loglevel", "error", "-i", str(tmp), "-c:v", "libx264", "-crf", "27", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(destino / "clipes" / f"{a.id}.mp4")], check=True)
        tmp.unlink()
    cap.release()


if __name__ == "__main__":
    main()
