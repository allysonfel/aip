"""Detecção de mãos em vídeos de autoatendimento (protótipo Bonanza): roda o
MediaPipe Hand Landmarker (float16, Apache 2.0) em CPU quadro a quadro e grava
um cache JSON por vídeo para apoiar a regra "pegou, passou pelo leitor, soltou
na sacola".

Vídeos lidos de:
    uploads/bonanza/intel/<nome>.mp4

Uso (de dentro de visao-ia/):
    PYTHONPATH="src;." .venv/Scripts/python.exe detectar_maos.py fake-scan serie-32658427
    PYTHONPATH="src;." .venv/Scripts/python.exe detectar_maos.py --fps 10 --amostras fake-scan

Saída:
    casos/varejo/<nome>.maos.json                  cache de mãos por quadro (0-1)
    casos/varejo/maos-amostras/<video>-<t>.jpg     amostras visuais (quando --amostras)
"""

from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

import cv2

from aip_visao.autoatendimento.maos import DetectorMaos, fechamento

RAIZ = Path(__file__).resolve().parent
ORIGEM = RAIZ / "uploads" / "bonanza" / "intel"
SAIDA = RAIZ / "casos" / "varejo"
PASTA_AMOSTRAS = SAIDA / "maos-amostras"
FPS_PADRAO = 10.0
LADO_MAIOR = 960
MODELO_NOME = "mediapipe hand_landmarker float16"

# Conexões padrão dos 21 pontos da mão para desenhar nas amostras visuais.
CONEXOES_MAO = (
    (0, 1), (1, 2), (2, 3), (3, 4),
    (0, 5), (5, 6), (6, 7), (7, 8),
    (5, 9), (9, 10), (10, 11), (11, 12),
    (9, 13), (13, 14), (14, 15), (15, 16),
    (13, 17), (17, 18), (18, 19), (19, 20),
    (0, 17),
)


def redimensionar(quadro):
    h, w = quadro.shape[:2]
    k = LADO_MAIOR / max(h, w)
    return cv2.resize(quadro, (int(w * k), int(h * k)))


def desenhar_maos(quadro, maos: list[dict], tempo_s: float):
    img = quadro.copy()
    h, w = img.shape[:2]
    for m in maos:
        x1, y1, x2, y2 = m["caixa"]
        p1 = (int(x1 * w), int(y1 * h))
        p2 = (int(x2 * w), int(y2 * h))
        cor = (0, 220, 0) if m["lado"] == "Right" else (255, 170, 0)
        cv2.rectangle(img, p1, p2, cor, 2)

        pts_px = [(int(px * w), int(py * h)) for px, py in m["pts"]]
        for a, b in CONEXOES_MAO:
            if a < len(pts_px) and b < len(pts_px):
                cv2.line(img, pts_px[a], pts_px[b], cor, 1)
        for px, py in pts_px:
            cv2.circle(img, (px, py), 3, (0, 0, 255), -1)

        rotulo = f"{m['lado']} s={m['s']:.2f} fech={m['fechamento']:.2f}"
        cv2.putText(
            img,
            rotulo,
            (p1[0], max(20, p1[1] - 6)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.55,
            cor,
            2,
            cv2.LINE_AA,
        )

    status = f"t={tempo_s:.2f}s | maos={len(maos)}"
    cv2.putText(
        img,
        status,
        (12, 28),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.75,
        (255, 255, 255),
        2,
        cv2.LINE_AA,
    )
    return img


def escolher_indices(lista: list[int], n: int = 3) -> list[int]:
    if len(lista) <= n:
        return lista
    # Escolhe posições bem distribuídas (início, meio e fim da lista)
    return [lista[int((k + 0.5) * len(lista) / n)] for k in range(n)]


def salvar_amostras(nome: str, quadros_json: list[dict], fps_video: float) -> None:
    PASTA_AMOSTRAS.mkdir(parents=True, exist_ok=True)
    com_mao = [idx for idx, q in enumerate(quadros_json) if q["m"]]
    sem_mao = [idx for idx, q in enumerate(quadros_json) if not q["m"]]

    escolhidos = set(escolher_indices(com_mao, 3) + escolher_indices(sem_mao, 3))
    if not escolhidos:
        return

    alvo_por_t = {quadros_json[idx]["t"]: quadros_json[idx] for idx in escolhidos}
    cap = cv2.VideoCapture(str(ORIGEM / f"{nome}.mp4"))
    for t_alvo, reg in sorted(alvo_por_t.items()):
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(round(t_alvo * fps_video)))
        ok, f = cap.read()
        if not ok:
            continue
        f = redimensionar(f)
        img = desenhar_maos(f, reg["m"], t_alvo)
        tag_t = f"{t_alvo:.2f}".replace(".", "_")
        destino = PASTA_AMOSTRAS / f"{nome}-{tag_t}.jpg"
        ok_enc, buf = cv2.imencode(".jpg", img)
        if ok_enc:
            destino.write_bytes(buf.tobytes())
    cap.release()


def processar_video(nome: str, fps_analise: float, conf: float, gerar_amostras: bool) -> None:
    caminho_video = ORIGEM / f"{nome}.mp4"
    if not caminho_video.exists():
        raise FileNotFoundError(f"Vídeo não encontrado: {caminho_video}")

    cap = cv2.VideoCapture(str(caminho_video))
    fps_video = cap.get(cv2.CAP_PROP_FPS) or 30.0
    passo = fps_video / fps_analise

    quadros: list[dict] = []
    alvo = 0.0
    i = 0
    tempo_inferencia_total = 0.0

    with DetectorMaos(
        num_hands=4,
        conf_deteccao=conf,
        conf_presenca=conf,
        conf_rastreio=conf,
    ) as detector:
        while True:
            ok, f = cap.read()
            if not ok:
                break
            if i + 0.5 >= alvo:
                alvo += passo
                f = redimensionar(f)
                t_s = i / fps_video
                t_ms = int(round(t_s * 1000))

                t0 = time.perf_counter()
                maos = detector.detectar(f, t_ms)
                tempo_inferencia_total += time.perf_counter() - t0

                for m in maos:
                    m["fechamento"] = fechamento(m["pts"])

                quadros.append({"t": round(t_s, 3), "m": maos})
            i += 1
    cap.release()

    total_quadros = len(quadros)
    com_mao = sum(1 for q in quadros if q["m"])
    pct_mao = (100.0 * com_mao / total_quadros) if total_quadros else 0.0
    seg_por_quadro = (tempo_inferencia_total / total_quadros) if total_quadros else 0.0

    SAIDA.mkdir(parents=True, exist_ok=True)
    destino = SAIDA / f"{nome}.maos.json"
    saida = {
        "video": nome,
        "fps": fps_analise,
        "modelo": MODELO_NOME,
        "segundos_por_quadro": round(seg_por_quadro, 5),
        "quadros": quadros,
    }
    destino.write_text(json.dumps(saida), encoding="utf-8")

    print(
        f"[{nome}] quadros={total_quadros} | com_mao={com_mao} ({pct_mao:.1f}%) | "
        f"tempo_medio={seg_por_quadro * 1000:.1f} ms/quadro | salvo em {destino.name}",
        flush=True,
    )

    if gerar_amostras:
        salvar_amostras(nome, quadros, fps_video)


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Detecta mãos nos vídeos de autoatendimento usando MediaPipe Hand Landmarker."
    )
    parser.add_argument("videos", nargs="+", help="Nomes dos vídeos sem extensão (ex.: fake-scan)")
    parser.add_argument("--fps", type=float, default=FPS_PADRAO, help="Quadros por segundo (padrão: 10)")
    parser.add_argument("--conf", type=float, default=0.3, help="Confiança mínima do MediaPipe (padrão: 0.3)")
    parser.add_argument(
        "--amostras",
        action="store_true",
        help="Salva 3 quadros com mão e 3 sem mão em casos/varejo/maos-amostras/",
    )
    args = parser.parse_args()

    for nome in args.videos:
        processar_video(nome, args.fps, args.conf, args.amostras)


if __name__ == "__main__":
    main()
