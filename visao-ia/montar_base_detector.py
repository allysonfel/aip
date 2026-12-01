"""Base de treino do detector rápido (RF-DETR) a partir do cache do Grounding DINO.

O Grounding DINO (vocabulário aberto) acha produto e mão sem treino, mas leva
~4 s por quadro em CPU. Aqui ele vira PROFESSOR: as caixas que ele marcou em
casos/varejo/<video>.det.json viram rótulos para treinar um RF-DETR nano
(Apache 2.0), que roda em tempo real. Mesma ideia da pesquisa de 2026-12-01
(Grounding DINO só como rotulador offline).

Classes: produto (bottle/fruit/package/box/grocery item) e mao (hand).
Mesmos limites do motor (config/autoatendimento/terminal.yaml): confiança do
produto >= 0,28 e caixa <= 20% da imagem. Rótulos compostos com "basket" ou
"bag" são o cesto ou a sacola, não produto: ficam de fora.

Zona do leitor/balança (câmera de cima): produto parado pesando recebe nota
baixa do Grounding DINO (0,25 a 0,29, medido em 2026-12-01); com o limite
geral de 0,28 o detector aprendia a NÃO ver fruta na balança. Lá dentro vale
LIMIAR_LEITOR (0,22), só para caixa pequena (até AREA_LEITOR_MAX da imagem),
para não ensinar o corpo do leitor como produto.

Separação honesta: o vídeo de TESTE (compra 4, serie-32658419) não entra no
treino; ele mostra se o detector generaliza para um vídeo que nunca viu.

Uso (de visao-ia/): .venv/Scripts/python.exe montar_base_detector.py
Saída: treino/base-detector/{train,valid,test}/ no formato COCO (Roboflow).
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

import cv2
import yaml

RAIZ = Path(__file__).resolve().parent
ORIGEM = RAIZ / "uploads" / "bonanza" / "intel"
CACHE = RAIZ / "casos" / "varejo"
SAIDA = RAIZ / "treino" / "base-detector"
TESTE = {"serie-32658419"}
LIMIAR_LEITOR = 0.22
AREA_LEITOR_MAX = 0.08
LADO_MAIOR = 640
PRODUTO_TXT = ("grocery item", "bottle", "fruit", "package", "box")
CATEGORIAS = [
    {"id": 0, "name": "objetos", "supercategory": "none"},
    {"id": 1, "name": "produto", "supercategory": "objetos"},
    {"id": 2, "name": "mao", "supercategory": "objetos"},
]


def classe(texto: str, s: float, b: list[float], conf_produto: float, area_max: float, zona_leitor=None) -> int | None:
    area = (b[2] - b[0]) * (b[3] - b[1])
    if texto == "hand":
        return 2 if s >= 0.30 and area <= area_max else None
    if "basket" in texto or "bag" in texto:
        return None
    if texto.startswith(PRODUTO_TXT) and s >= conf_produto and area <= area_max:
        return 1
    if zona_leitor and texto.startswith(PRODUTO_TXT) and s >= LIMIAR_LEITOR and area <= AREA_LEITOR_MAX:
        cx, cy = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
        if zona_leitor[0] <= cx <= zona_leitor[2] and zona_leitor[1] <= cy <= zona_leitor[3]:
            return 1
    return None


def iou(a, b) -> float:
    x1, y1, x2, y2 = max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])
    inter = max(0.0, x2 - x1) * max(0.0, y2 - y1)
    u = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / u if u > 0 else 0.0


def rotulos(dets: list[dict], conf_produto: float, area_max: float, zona_leitor=None) -> list[tuple[int, list[float]]]:
    """Caixas de produto e mão do quadro, sem duplicata (mesma classe, IoU > 0,6)."""
    cand = sorted(((classe(x["r"], x["s"], x["b"], conf_produto, area_max, zona_leitor), x["s"], x["b"]) for x in dets), key=lambda c: -c[1])
    fica: list[tuple[int, list[float]]] = []
    for c, _, b in cand:
        if c is not None and all(c != c2 or iou(b, b2) <= 0.6 for c2, b2 in fica):
            fica.append((c, b))
    return fica


def parte(video: str, t: float) -> str:
    if video in TESTE:
        return "test"
    return "valid" if int(t // 10) % 7 == 3 else "train"  # blocos de 10 s, não quadros vizinhos


def main() -> None:
    terminal = yaml.safe_load((RAIZ / "config" / "autoatendimento" / "terminal.yaml").read_text(encoding="utf-8")) or {}
    det = terminal.get("deteccao") or {}
    # qual câmera é cada vídeo (compras.yaml) -> zona do leitor daquela câmera
    compras = yaml.safe_load((RAIZ / "config" / "autoatendimento" / "compras.yaml").read_text(encoding="utf-8"))["compras"]
    papel_do_video = {v: papel for c in compras for papel, v in c["cameras"].items()}
    conf_produto, area_max = float(det.get("produto_confianca", 0.28)), float(det.get("produto_area_max", 0.2))
    if SAIDA.exists():
        shutil.rmtree(SAIDA)
    coco = {p: {"images": [], "annotations": [], "categories": CATEGORIAS} for p in ("train", "valid", "test")}
    for p in coco:
        (SAIDA / p).mkdir(parents=True)
    contagem = {p: {"quadros": 0, "produto": 0, "mao": 0} for p in coco}
    for arq in sorted(CACHE.glob("*.det.json")):
        video = arq.name.removesuffix(".det.json")
        mp4 = ORIGEM / f"{video}.mp4"
        if not mp4.exists():
            continue
        quadros = json.loads(arq.read_text())["quadros"]
        zona_leitor = (terminal["cameras"].get(papel_do_video.get(video, ""), {}).get("zonas") or {}).get("leitor")
        cap = cv2.VideoCapture(str(mp4))
        for q in quadros:
            cap.set(cv2.CAP_PROP_POS_MSEC, q["t"] * 1000)
            ok, img = cap.read()
            if not ok:
                continue
            esc = LADO_MAIOR / max(img.shape[:2])
            img = cv2.resize(img, (round(img.shape[1] * esc), round(img.shape[0] * esc)))
            h, w = img.shape[:2]
            p = parte(video, q["t"])
            iid = len(coco[p]["images"])
            nome = f"{video}_{q['t']:07.2f}.jpg"
            # cv2.imwrite falha em silêncio em caminho com acento no Windows ("André")
            (SAIDA / p / nome).write_bytes(cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 90])[1].tobytes())
            coco[p]["images"].append({"id": iid, "file_name": nome, "width": w, "height": h})
            contagem[p]["quadros"] += 1
            for c, b in rotulos(q["d"], conf_produto, area_max, zona_leitor):
                x, y, bw, bh = b[0] * w, b[1] * h, (b[2] - b[0]) * w, (b[3] - b[1]) * h
                coco[p]["annotations"].append({"id": len(coco[p]["annotations"]), "image_id": iid, "category_id": c, "bbox": [round(x, 1), round(y, 1), round(bw, 1), round(bh, 1)], "area": round(bw * bh, 1), "iscrowd": 0})
                contagem[p]["produto" if c == 1 else "mao"] += 1
        cap.release()
        print(f"{video}: {len(quadros)} quadros")
    for p, d in coco.items():
        (SAIDA / p / "_annotations.coco.json").write_text(json.dumps(d), encoding="utf-8")
    print(json.dumps(contagem, ensure_ascii=False))


if __name__ == "__main__":
    main()
