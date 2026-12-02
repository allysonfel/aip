"""EPI no açougue (protótipo Bonanza), passo 2: quem está sem touca.

Em cima do cache de detecção (detectar_epi.py):
1. segue cada pessoa entre os quadros (ByteTrack, do pacote supervision);
2. recorta a cabeça (caixa "head" do detector dentro da pessoa ou, sem ela,
   o topo da caixa da pessoa) e pergunta ao CLIP se está coberta por touca,
   rede de cabelo ou gorro branco de cozinha. Boné, capuz e lenço NÃO contam;
3. junta os quadros de cada pessoa (média) e decide: com touca, sem touca
   ou não deu para ver;
4. pessoa sem touca na área por um tempo mínimo vira ALERTA, com a foto do
   momento e o recorte da cabeça.

Uso (de dentro de visao-ia/):
    .venv/Scripts/python.exe processar_epi.py epi-sala-cortes epi-cozinha epi-acougue epi-frios
Saída:
    ../public/bonanza/epi/<camera>/dados.json, video.mp4, evidencias/*.jpg
    (copiar para ../bonanza-demo/public/epi/)
"""

from __future__ import annotations

import json
import shutil
import sys
import tempfile
from pathlib import Path

import cv2
import numpy as np
import supervision as sv
import torch
from transformers import CLIPModel, CLIPProcessor

RAIZ = Path(__file__).resolve().parent
ORIGEM = RAIZ / "uploads" / "bonanza" / "epi"
CACHE = RAIZ / "casos" / "epi"
SAIDA = RAIZ.parent / "public" / "bonanza" / "epi"
CLIP = "openai/clip-vit-base-patch32"

COM = [
    "a photo of a person wearing a hairnet",
    "a photo of a person wearing a white disposable cap",
    "a photo of a person wearing a white chef hat",
    "a photo of hair covered by a hair net",
]
SEM = [
    "a photo of a person with bare head and visible hair",
    "a photo of a person wearing a baseball cap",
    "a photo of a person wearing a blue cap with a visor",
    "a photo of a worker wearing a colored uniform cap",
    "a photo of a person wearing a hood",
    "a photo of a person wearing a headscarf",
    "a photo of a bald head",
]

CAMERAS = {
    "epi-sala-cortes": {"nome": "Sala de cortes", "setor": "Açougue", "credito": "Câmera de segurança de açougue (reportagem do SBT, trecho recortado)"},
    "epi-cozinha": {"nome": "Cozinha da rotisseria", "setor": "Rotisseria", "credito": "Câmera de cozinha (demonstração AIVID, trecho)"},
    "epi-acougue": {"nome": "Bancada do açougue", "setor": "Açougue", "credito": "Vídeo Pexels 36635548 (Travel Oyo)"},
    "epi-frios": {"nome": "Balcão de frios e peixaria", "setor": "Frios e peixaria", "credito": "Amostra de câmera 4K (AUCOM Surveillance)",
                  # área de trabalho = atrás do balcão de vidro; quem está no corredor é cliente e não entra na regra
                  "zona": [[0.08, 1.0], [0.62, 0.0], [1.0, 0.0], [1.0, 1.0]]},
}

PROB_SEM = 0.40      # média de "touca" abaixo disto = sem touca
PROB_COM = 0.60      # acima disto = com touca
MIN_AMOSTRAS = 3     # quadros com cabeça visível para decidir
ALERTA_APOS_S = 1.0  # sem touca visível por pelo menos isto vira alerta
MIN_CABECA_PX = 22   # cabeça menor que isto (no vídeo de 1280) não é avaliada


def abrir(caminho: Path) -> cv2.VideoCapture:
    cap = cv2.VideoCapture(str(caminho))
    if cap.isOpened():
        return cap
    tmp = Path(tempfile.gettempdir()) / f"epi-{caminho.name}"
    shutil.copyfile(caminho, tmp)
    return cv2.VideoCapture(str(tmp))


def gravar_jpg(caminho: Path, img: np.ndarray, q: int = 85) -> None:
    caminho.parent.mkdir(parents=True, exist_ok=True)
    caminho.write_bytes(cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, q])[1].tobytes())


def cabeca_da_pessoa(p: list[float], cabecas: list[list[float]]) -> list[float]:
    """Caixa da cabeça (0-1): a "head" detectada no topo da pessoa ou o topo da própria caixa."""
    x1, y1, x2, y2 = p
    alt = y2 - y1
    melhor, area = None, 0.0
    for c in cabecas:
        cx, cy = (c[0] + c[2]) / 2, (c[1] + c[3]) / 2
        if x1 <= cx <= x2 and y1 - 0.05 * alt <= cy <= y1 + 0.45 * alt:
            a = (c[2] - c[0]) * (c[3] - c[1])
            if a > area:
                melhor, area = c, a
    if melhor is None:
        larg = min(x2 - x1, alt * 0.35)
        cx = (x1 + x2) / 2
        melhor = [cx - larg / 2, y1, cx + larg / 2, y1 + min(alt * 0.22, larg * 1.2)]
    # margem para pegar a touca inteira
    mx, my = (melhor[2] - melhor[0]) * 0.25, (melhor[3] - melhor[1]) * 0.3
    return [max(0, melhor[0] - mx), max(0, melhor[1] - my), min(1, melhor[2] + mx), min(1, melhor[3] + my * 0.5)]


def main() -> None:
    proc = CLIPProcessor.from_pretrained(CLIP)
    modelo = CLIPModel.from_pretrained(CLIP).eval()
    txt = proc(text=COM + SEM, return_tensors="pt", padding=True)

    def prob_touca(recortes: list[np.ndarray]) -> list[float]:
        if not recortes:
            return []
        with torch.no_grad():
            ims = proc(images=[cv2.cvtColor(r, cv2.COLOR_BGR2RGB) for r in recortes], return_tensors="pt")
            pr = modelo(input_ids=txt["input_ids"], attention_mask=txt["attention_mask"], pixel_values=ims["pixel_values"]).logits_per_image.softmax(dim=-1)
        return pr[:, : len(COM)].sum(dim=1).tolist()

    for nome in sys.argv[1:]:
        processar(nome, prob_touca)


def processar(nome: str, prob_touca) -> None:
    det = json.loads((CACHE / f"{nome}.det.json").read_text())
    cap = abrir(ORIGEM / f"{nome}.mp4")
    fps = cap.get(cv2.CAP_PROP_FPS) or 15
    W, H = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    dur = cap.get(cv2.CAP_PROP_FRAME_COUNT) / fps
    trilha = sv.ByteTrack(frame_rate=det["fps_analise"], lost_track_buffer=int(det["fps_analise"] * 3), minimum_matching_threshold=0.7)
    destino = SAIDA / nome
    if destino.exists():
        shutil.rmtree(destino)
    (destino / "evidencias").mkdir(parents=True)

    zona = CAMERAS.get(nome, {}).get("zona")
    zona = np.array(zona, dtype=np.float32) if zona else None
    quadros_saida, amostras = [], {}  # amostras[id] = [(t, prob, caixa_pessoa, caixa_cabeca)]
    imagens = {}
    for q in det["quadros"]:
        pessoas = [d for d in q["d"] if "person" in d["r"] and d["s"] >= 0.3]
        if zona is not None:
            # o ponto dos pés (centro da base da caixa) precisa estar dentro da área de trabalho
            pessoas = [d for d in pessoas if cv2.pointPolygonTest(zona, ((d["b"][0] + d["b"][2]) / 2, d["b"][3]), False) >= 0]
        cabecas = [d["b"] for d in q["d"] if "head" in d["r"]]
        if pessoas:
            xyxy = np.array([[p["b"][0] * W, p["b"][1] * H, p["b"][2] * W, p["b"][3] * H] for p in pessoas])
            dets = sv.Detections(xyxy=xyxy, confidence=np.array([p["s"] for p in pessoas]), class_id=np.zeros(len(pessoas), dtype=int))
        else:
            dets = sv.Detections.empty()
        dets = trilha.update_with_detections(dets)
        cap.set(cv2.CAP_PROP_POS_MSEC, q["t"] * 1000)
        ok, img = cap.read()
        if not ok:
            continue
        imagens[q["t"]] = img
        itens, recortes, chaves = [], [], []
        for xyxy, tid in zip(dets.xyxy, dets.tracker_id):
            b = [float(xyxy[0] / W), float(xyxy[1] / H), float(xyxy[2] / W), float(xyxy[3] / H)]
            c = cabeca_da_pessoa(b, cabecas)
            px = [int(c[0] * W), int(c[1] * H), int(c[2] * W), int(c[3] * H)]
            item = {"id": int(tid), "b": [round(v, 4) for v in b], "c": [round(v, 4) for v in c]}
            if min(px[2] - px[0], px[3] - px[1]) >= MIN_CABECA_PX:
                recortes.append(img[px[1]:px[3], px[0]:px[2]].copy())
                chaves.append(item)
            itens.append(item)
        for item, p in zip(chaves, prob_touca(recortes)):
            item["p"] = round(p, 3)
            amostras.setdefault(item["id"], []).append((q["t"], p, item["b"], item["c"]))
        quadros_saida.append({"t": q["t"], "p": itens})

    # decisão por pessoa: média móvel; status muda só com evidência
    pessoas, alertas = [], []
    for tid, am in sorted(amostras.items()):
        probs = [a[1] for a in am]
        media = float(np.mean(probs))
        status = "?" if len(am) < MIN_AMOSTRAS else ("sem" if media < PROB_SEM else "com" if media > PROB_COM else "?")
        todos_t = [q["t"] for q in quadros_saida if any(i["id"] == tid for i in q["p"])]
        pessoas.append({"id": tid, "ini": min(todos_t), "fim": max(todos_t), "status": status, "prob": round(media, 3), "amostras": len(am)})
        if status == "sem":
            # alerta quando a média acumulada já passou do limite e a pessoa está há ALERTA_APOS_S visível
            acc = []
            for t, p, b, c in am:
                acc.append(p)
                if len(acc) >= MIN_AMOSTRAS and np.mean(acc) < PROB_SEM and t - am[0][0] >= ALERTA_APOS_S:
                    alertas.append((t, tid, b, c))
                    break

    # o rastreador às vezes parte a mesma pessoa em duas trilhas: se, no instante do
    # alerta, já existe outra pessoa alertada praticamente no mesmo lugar, é a mesma
    def iou(a, b):
        ix = max(0, min(a[2], b[2]) - max(a[0], b[0]))
        iy = max(0, min(a[3], b[3]) - max(a[1], b[1]))
        inter = ix * iy
        return inter / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter + 1e-9)

    unicos = []
    for t, tid, b, c in sorted(alertas):
        dup = False
        for _, tid2, _, _ in unicos:
            for t2, _, b2, _ in amostras[tid2]:
                if abs(t2 - t) <= 0.5 and iou(b, b2) > 0.3:
                    dup = True
        if dup:
            pessoas = [{**p, "status": "sem", "duplicada_de": tid2} if p["id"] == tid else p for p in pessoas]
        else:
            unicos.append((t, tid, b, c))
    alertas = unicos

    for item in (i for q in quadros_saida for i in q["p"]):
        item["s"] = next(p["status"] for p in pessoas if p["id"] == item["id"]) if any(p["id"] == item["id"] for p in pessoas) else "?"

    alertas_saida = []
    for n, (t, tid, b, c) in enumerate(sorted(alertas), 1):
        aid = f"E{n:02d}"
        img = imagens[t].copy()
        x1, y1, x2, y2 = int(b[0] * W), int(b[1] * H), int(b[2] * W), int(b[3] * H)
        cv2.rectangle(img, (x1, y1), (x2, y2), (54, 65, 255), 3)
        hx1, hy1, hx2, hy2 = int(c[0] * W), int(c[1] * H), int(c[2] * W), int(c[3] * H)
        cv2.rectangle(img, (hx1, hy1), (hx2, hy2), (54, 65, 255), 2)
        gravar_jpg(destino / "evidencias" / f"{aid}.jpg", img)
        rec = imagens[t][max(0, y1 - 10):min(H, y1 + int((y2 - y1) * 0.6)), max(0, x1 - 10):min(W, x2 + 10)]
        gravar_jpg(destino / "evidencias" / f"{aid}-pessoa.jpg", cv2.resize(rec, (int(rec.shape[1] * 240 / max(rec.shape[0], 1)), 240)) if rec.size else img)
        alertas_saida.append({"id": aid, "t": round(t, 2), "pessoa": tid, "caixa": [round(v, 4) for v in b], "quadro": f"{aid}.jpg", "recorte": f"{aid}-pessoa.jpg", "prob": next(p["prob"] for p in pessoas if p["id"] == tid)})

    shutil.copyfile(ORIGEM / f"{nome}.mp4", destino / "video.mp4")
    gravar_jpg(destino / "capa.jpg", imagens[min(imagens, key=lambda t: abs(t - 1.0))], 80)
    info = {k: v for k, v in CAMERAS.get(nome, {"nome": nome, "setor": "", "credito": ""}).items() if k != "zona"}
    dados = {
        "camera": {"id": nome, **info, "video": f"/bonanza/epi/{nome}/video.mp4", "capa": f"/bonanza/epi/{nome}/capa.jpg", "largura": W, "altura": H, "duracao": round(dur, 2), "regra": "Touca, rede de cabelo ou gorro de cozinha obrigatório para qualquer pessoa na área"},
        "quadros": quadros_saida,
        "pessoas": pessoas,
        "alertas": alertas_saida,
        "motor": {"detector": det["modelo"], "classificador": CLIP, "fps_analise": det["fps_analise"], "prob_sem": PROB_SEM, "prob_com": PROB_COM},
    }
    (destino / "dados.json").write_text(json.dumps(dados, ensure_ascii=False), encoding="utf-8")
    print(f"[{nome}] {len(pessoas)} pessoas: " + ", ".join(f"#{p['id']} {p['status']} ({p['prob']:.2f}, {p['amostras']}x, {p['ini']:.0f}-{p['fim']:.0f}s)" for p in pessoas) + f" · alertas: {len(alertas_saida)}", flush=True)


if __name__ == "__main__":
    main()
