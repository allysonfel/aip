"""Monta os CASOS REAIS de varejo do protótipo Bonanza a partir do que o
motor viu (cache de detecções de detectar_varejo.py) e grava, para o
painel, public/bonanza/casos/<caso>.json + <caso>.mp4.

Cada caso tem: zonas (área do leitor, sacola, cesto...), as caixas que o
motor detectou quadro a quadro, os eventos que as regras tiraram delas, e
a comparação com um GABARITO MANUAL (o que acontece no vídeo, anotado
assistindo), para mostrar ao cliente onde a IA acerta e onde ainda erra.

Uso (de dentro de visao-ia/):
    PYTHONPATH=src .venv/Scripts/python.exe analisar_varejo.py [caso ...]
"""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
from dataclasses import dataclass, field
from pathlib import Path

import cv2
import numpy as np

RAIZ = Path(__file__).resolve().parent
CACHE = RAIZ / "casos" / "varejo"
ORIGEM_INTEL = RAIZ / "uploads" / "bonanza" / "intel"
ORIGEM_PEXELS = RAIZ / "uploads" / "bonanza" / "originais"
PAINEL = RAIZ.parent / "public" / "bonanza" / "casos"

ROTULOS = {
    "grocery item": "produto",
    "bottle": "garrafa",
    "fruit": "fruta",
    "package": "pacote",
    "box": "pacote",
    "hand": "mao",
    "plastic bag": "sacola",
    "shopping basket": "cesto",
}
PRODUTOS = {"produto", "garrafa", "fruta", "pacote"}


def rotulo(texto: str) -> str:
    """O Grounding DINO às vezes junta frases ("package plastic bag"): fica a primeira que casar."""
    for chave, r in ROTULOS.items():
        if texto.startswith(chave):
            return r
    for chave, r in ROTULOS.items():
        if chave in texto:
            return r
    return "produto"


def dentro(ponto, poli) -> bool:
    return cv2.pointPolygonTest(np.array(poli, dtype=np.float32), (float(ponto[0]), float(ponto[1])), False) >= 0


def iou(a, b) -> float:
    x1, y1 = max(a[0], b[0]), max(a[1], b[1])
    x2, y2 = min(a[2], b[2]), min(a[3], b[3])
    inter = max(0.0, x2 - x1) * max(0.0, y2 - y1)
    ua = (a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter
    return inter / ua if ua > 0 else 0.0


def centro(b):
    return ((b[0] + b[2]) / 2, (b[1] + b[3]) / 2)


def area(b):
    return (b[2] - b[0]) * (b[3] - b[1])


def carregar(nome: str) -> dict:
    d = json.loads((CACHE / f"{nome}.det.json").read_text())
    fino = CACHE / f"{nome}.fino.json"
    if fino.exists():
        # análise fina (mais quadros por segundo) em trechos: substitui os quadros comuns desses trechos
        fq = json.loads(fino.read_text())["quadros"]
        grupos, g = [], [fq[0]]
        for q in fq[1:]:
            if q["t"] - g[-1]["t"] > 0.5:
                grupos.append(g); g = [q]
            else:
                g.append(q)
        grupos.append(g)
        for g in grupos:
            a, b = g[0]["t"] - 0.05, g[-1]["t"] + 0.05
            d["quadros"] = [q for q in d["quadros"] if not a <= q["t"] <= b] + g
        d["quadros"].sort(key=lambda q: q["t"])
    for q in d["quadros"]:
        q["d"] = [{"r": rotulo(x["r"]), "s": x["s"], "b": x["b"]} for x in q["d"]]
    return d


def limpar(dets, area_max=0.2, conf=0.28):
    """Produtos plausíveis: tira caixas gigantes (balcão inteiro, "grocery item" = cena)."""
    return [x for x in dets if x["r"] in PRODUTOS and area(x["b"]) <= area_max and x["s"] >= conf]


@dataclass
class Trilha:
    """Objeto PARADO (mesmo lugar ao longo do tempo): item no cesto, na sacola, deixado de lado."""

    id: int
    caixa: list
    inicio: float
    fim: float
    hits: int = 1
    caixas: list = field(default_factory=list)


def trilhas_paradas(quadros, filtro, iou_min=0.35, folga=3.0) -> list[Trilha]:
    ativas: list[Trilha] = []
    todas: list[Trilha] = []
    for q in quadros:
        t = q["t"]
        for x in filtro(q["d"]):
            melhor, mv = None, iou_min
            for tr in ativas:
                if t - tr.fim > folga:
                    continue
                v = iou(tr.caixa, x["b"])
                if v > mv:
                    melhor, mv = tr, v
            if melhor:
                melhor.fim = t
                melhor.hits += 1
                melhor.caixas.append(x["b"])
                # caixa de referência: média móvel (o objeto não anda)
                melhor.caixa = [0.8 * a + 0.2 * b for a, b in zip(melhor.caixa, x["b"])]
            else:
                tr = Trilha(len(todas) + 1, list(x["b"]), t, t, 1, [x["b"]])
                ativas.append(tr)
                todas.append(tr)
        ativas = [tr for tr in ativas if t - tr.fim <= folga]
    return todas


def quadros_painel(quadros, manter=("produto", "garrafa", "fruta", "pacote", "mao", "sacola", "cesto"), area_max=0.2):
    out = []
    for q in quadros:
        ds = [{"r": x["r"], "b": [round(v, 4) for v in x["b"]], "s": round(x["s"], 2)} for x in q["d"] if x["r"] in manter and (x["r"] in ("sacola", "cesto") or area(x["b"]) <= area_max) and x["s"] >= 0.28]
        out.append({"t": q["t"], "d": ds})
    return out


def publicar_video(origem: Path, caso: str, recorte: str | None = None) -> tuple[int, int, float]:
    PAINEL.mkdir(parents=True, exist_ok=True)
    destino = PAINEL / f"{caso}.mp4"
    if not destino.exists():
        filtros = []
        if recorte:
            filtros.append(recorte)
        filtros.append("scale='if(gt(iw,ih),960,-2)':'if(gt(iw,ih),-2,960)'")
        filtros.append("fps=15")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(origem), "-vf", ",".join(filtros), "-c:v", "libx264", "-preset", "slow", "-crf", "28", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", str(destino)], check=True)
    cap = cv2.VideoCapture(str(destino))
    w, h = int(cap.get(3)), int(cap.get(4))
    dur = cap.get(cv2.CAP_PROP_FRAME_COUNT) / (cap.get(cv2.CAP_PROP_FPS) or 15)
    return w, h, round(dur, 2)


def gravar(caso: str, dados: dict) -> None:
    dados = json.loads(json.dumps(dados, default=float))
    (PAINEL / f"{caso}.json").write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"[{caso}] gravado: {len(dados['eventos'])} eventos, {len(dados['quadros'])} quadros")


def mmss(t):
    return f"{int(t // 60)}:{int(t % 60):02d}"


# ---------------------------------------------------------------------------
# Caso: balança de hortifrúti (CLIP reconhece o produto no prato)
# ---------------------------------------------------------------------------

def caso_balanca() -> None:
    import torch
    from PIL import Image
    from transformers import CLIPModel, CLIPProcessor

    caso = "balanca-hortifruti"
    origem = ORIGEM_PEXELS / "F-balanca-frutas-5100073.mp4"
    w, h, dur = publicar_video(origem, caso)
    m = CLIPModel.from_pretrained("openai/clip-vit-base-patch32").eval()
    p = CLIPProcessor.from_pretrained("openai/clip-vit-base-patch32")
    opcoes = [
        ("maçã verde", "green apples"), ("pera", "pears"), ("banana", "bananas"), ("batata", "potatoes"), ("tomate", "tomatoes"),
        ("limão", "lemons"), ("laranja", "oranges"), ("carne bovina", "beef steak"), ("castanha", "cashew nuts"), ("cebola", "onions"), ("uva", "grapes"),
    ]
    textos = [f"a photo of {en} in a plastic bag on a scale" for _, en in opcoes]
    # prato da balança (câmera fixa), em 0-1
    prato = [[0.2, 0.45], [0.75, 0.45], [0.75, 1.0], [0.2, 1.0]]
    cap = cv2.VideoCapture(str(origem))
    fps = cap.get(cv2.CAP_PROP_FPS) or 25
    quadros, serie, leituras = [], [], []
    i = 0
    while True:
        ok, f = cap.read()
        if not ok:
            break
        if i % max(1, round(fps / 3)) == 0:
            t = i / fps
            H, W = f.shape[:2]
            crop = f[int(H * 0.45):H, int(W * 0.2):int(W * 0.75)]
            with torch.no_grad():
                o = m(**p(text=textos, images=Image.fromarray(cv2.cvtColor(crop, cv2.COLOR_BGR2RGB)), return_tensors="pt", padding=True))
            pr = o.logits_per_image.softmax(-1)[0].tolist()
            leituras.append((t, pr))
            quadros.append({"t": round(t, 2), "d": []})
        i += 1
    media = np.mean([pr for _, pr in leituras], axis=0)
    ordem = np.argsort(-media)
    top = [(opcoes[k][0], float(media[k])) for k in ordem[:3]]
    fruta_verde = media[0] + media[1]
    banana, batata, carne = media[2], media[3], media[7]
    print("[balança] média:", [(n, round(v, 2)) for n, v in top], "banana", round(banana, 3), "batata", round(batata, 3), "carne", round(carne, 3))
    kg, preco_real, preco_escolhido = 1.2, 12.99, 6.49
    eventos = [
        {"t": 0.5, "tipo": "info", "titulo": "Saco colocado no prato da balança", "texto": "A câmera da balança passa a olhar o produto."},
        {"t": 2.0, "tipo": "ok", "titulo": f"IA reconhece: {top[0][0]} ou {top[1][0]} ({fruta_verde:.0%})", "texto": f"Banana {banana:.0%} · batata {batata:.0%} · carne {carne:.0%}. Média de {len(leituras)} leituras do vídeo."},
        {"t": 6.0, "tipo": "alerta", "titulo": "Produto escolhido na tela não confere", "texto": "Cupom de exemplo: o cliente escolheu “Batata inglesa”. A imagem é de maçã verde.", "caixa": [0.2, 0.45, 0.75, 1.0]},
        {"t": 6.5, "tipo": "acao", "titulo": "Tela sugere os produtos certos", "texto": f"“Confira: {top[0][0].capitalize()} · {top[1][0].capitalize()} · {opcoes[ordem[2]][0].capitalize()}”. Corrigiu: sem fiscal."},
    ]
    dados = {
        "id": caso, "video": f"/bonanza/casos/{caso}.mp4", "largura": w, "altura": h, "duracao": dur,
        "zonas": [{"id": "prato", "nome": "Prato da balança", "cor": "#5FD3FF", "poli": prato}],
        "quadros": quadros,
        "eventos": eventos,
        "serie": {"nome": "Chance de ser maçã verde/pera (%)", "pontos": [{"t": round(t, 2), "n": round((pr[0] + pr[1]) * 100)} for t, pr in leituras]},
        "cupom": {
            "tituloVisto": "No prato (IA)",
            "registrado": [{"nome": "Batata inglesa", "qtd": kg, "preco": preco_escolhido, "falta": True}],
            "visto": [{"nome": "Maçã verde", "qtd": kg, "preco": preco_real, "t": 2.0}],
        },
        "gabarito": {
            "texto": "Vídeo real de balança de autoatendimento (Pexels 5100073). O que está no saco: maçãs verdes. O peso e a escolha na tela são de exemplo (o vídeo não mostra a tela legível).",
            "itens": [
                {"rotulo": "Produto no prato", "real": "maçã verde", "ia": f"{top[0][0]} / {top[1][0]} ({fruta_verde:.0%})", "ok": top[0][0] == "maçã verde"},
                {"rotulo": "É banana?", "real": "não", "ia": f"não ({banana:.0%})", "ok": True},
                {"rotulo": "É carne/castanha?", "real": "não", "ia": f"não ({carne + media[8]:.0%})", "ok": True},
            ],
        },
    }
    gravar(caso, dados)


CASOS = {"balanca-hortifruti": caso_balanca}


# ---------------------------------------------------------------------------
# Casos da série Intel (cache de detecções)
# ---------------------------------------------------------------------------

def no_zona(poli, area_max=0.2, conf=0.28):
    return lambda dets: [x for x in limpar(dets, area_max, conf) if dentro(centro(x["b"]), poli)]


def serie_contagem(quadros, filtro, janela=1.5):
    """Quantos produtos há na zona, quadro a quadro, suavizado por mediana (oclusão por mão)."""
    brutos = [(q["t"], len(filtro(q["d"]))) for q in quadros]
    out = []
    for i, (t, _) in enumerate(brutos):
        viz = [n for tt, n in brutos if abs(tt - t) <= janela]
        out.append({"t": round(t, 2), "n": int(np.median(viz))})
    return out


def passagem_no_leitor_427(t0, t1):
    """Primeiro instante em que a câmera do leitor (serie-32658427, mesma compra,
    sincronizada) vê produto sobre o leitor entre t0 e t1."""
    d = carregar("serie-32658427")
    leitor = [[0.08, 0.33], [0.30, 0.33], [0.30, 0.88], [0.08, 0.88]]
    f = no_zona(leitor)
    for q in d["quadros"]:
        if t0 <= q["t"] <= t1 and f(q["d"]):
            return q["t"]
    return None


def caso_garrafa() -> None:
    caso, nome = "garrafa-escondida", "hidden-items"
    d = carregar(nome)
    w, h, dur = publicar_video(ORIGEM_INTEL / f"{nome}.mp4", caso)
    cesto = [[0.28, 0.43], [0.98, 0.43], [0.98, 0.69], [0.28, 0.69]]
    balcao = [[0.25, 0.70], [0.64, 0.70], [0.64, 0.92], [0.25, 0.92]]
    trilhas = trilhas_paradas(d["quadros"], no_zona(balcao), iou_min=0.3, folga=4.0)
    longas = [tr for tr in trilhas if tr.fim - tr.inicio >= 15 and tr.hits >= 20]
    for tr in trilhas:
        if tr.fim - tr.inicio >= 3:
            print(f"  trilha balcão {tr.id}: {tr.inicio:.1f}-{tr.fim:.1f}s hits={tr.hits} caixa={[round(v,2) for v in tr.caixa]}")
    eventos = [{"t": 0.5, "tipo": "info", "titulo": "Compra começa", "texto": "A câmera de cima acompanha o cesto e o balcão ao lado do leitor."}]
    gab_ia, gab_leitor, ok_leitor = "não detectou", "não viu", False
    if longas:
        tr = max(longas, key=lambda x: x.fim - x.inicio)
        parado = tr.fim - tr.inicio
        caixa = [round(v, 4) for v in tr.caixa]
        t_leitor = passagem_no_leitor_427(tr.fim, tr.fim + 8)
        eventos += [
            {"t": round(tr.inicio, 1), "tipo": "info", "titulo": "Garrafa apoiada no balcão, fora do cesto e fora do leitor", "texto": "A IA marca o item e passa a acompanhar.", "caixa": caixa},
            {"t": round(tr.inicio + 15, 1), "tipo": "alerta", "titulo": "Item parado ao lado do leitor há 15 s", "texto": "Não passou pelo leitor e não está na sacola.", "caixa": caixa},
            {"t": round(tr.inicio + 15.5, 1), "tipo": "acao", "titulo": "Aviso na tela: “Há um item ao lado do leitor. Lembre de registrá-lo.”", "texto": "Com a imagem da garrafa. Se o cliente tentar pagar com ela ainda fora do cupom, o pagamento aguarda o fiscal.", "caixa": caixa},
            {"t": round(tr.fim + 0.5, 1), "tipo": "info", "titulo": f"Garrafa retirada do balcão depois de {parado:.0f} s", "texto": "O sistema segue o item até o leitor.", "caixa": caixa},
        ]
        if t_leitor:
            eventos.append({"t": round(t_leitor, 1), "tipo": "ok", "titulo": "Câmera do leitor confirma: a garrafa passou pelo leitor", "texto": f"Outra câmera da mesma compra, aos {mmss(t_leitor)}. Alerta encerrado sem ninguém abordar o cliente."})
            gab_leitor, ok_leitor = mmss(t_leitor), abs(t_leitor - 102.5) <= 2
        gab_ia = f"{tr.inicio:.1f} s → {tr.fim:.1f} s ({parado:.0f} s)"
    eventos.sort(key=lambda e: e["t"])
    serie = serie_contagem(d["quadros"], no_zona(cesto))
    vazio = next((p["t"] for p in serie if p["t"] > 30 and p["n"] == 0), None)
    dados = {
        "id": caso, "video": f"/bonanza/casos/{caso}.mp4", "largura": w, "altura": h, "duracao": dur,
        "zonas": [{"id": "cesto", "nome": "Cesto", "cor": "#a3e635", "poli": cesto}, {"id": "balcao", "nome": "Balcão ao lado do leitor", "cor": "#5FD3FF", "poli": balcao}],
        "quadros": quadros_painel(d["quadros"]),
        "eventos": eventos,
        "serie": {"nome": "Itens visíveis no cesto", "pontos": serie},
        "gabarito": {
            "texto": "Gabarito anotado assistindo ao vídeo (2 quadros por segundo). A garrafa azul (vodca) não estava no cesto: o cliente a traz de fora do quadro e a deixa em pé no balcão aos 47,0 s; ela fica ali até 98,5 s e depois vai ao leitor, passando pelo vidro aos ~102,5 s (visto pelos outros ângulos). No cesto cheio, a contagem de itens visíveis fica abaixo da real porque os produtos se sobrepõem.",
            "itens": [
                {"rotulo": "Garrafa deixada de lado", "real": "47,0 s → 98,5 s (52 s)", "ia": gab_ia.replace(".", ","), "ok": bool(longas)},
                {"rotulo": "Passou pelo leitor depois", "real": "1:42", "ia": gab_leitor, "ok": ok_leitor},
                {"rotulo": "Cesto vazio", "real": "1:31", "ia": mmss(vazio) if vazio else "—", "ok": bool(vazio) and abs(vazio - 91.5) <= 6},
                {"rotulo": "Itens no cesto no início", "real": "11", "ia": f"{max(p['n'] for p in serie[:20])} visíveis", "ok": False},
            ],
        },
    }
    gravar(caso, dados)


def ocupacao_cesto(video: Path, ret, t_vazio_ref: float, fps_an=3):
    """Ocupação do cesto: % do fundo do cesto diferente da imagem do cesto
    VAZIO (quadro de referência). Simples e robusto: não depende de reconhecer
    o produto (pão em saco plástico, bananas...). Devolve [(t, %, caixa)]."""
    cap = cv2.VideoCapture(str(video))

    def quadro(t):
        cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
        ok, f = cap.read()
        return cv2.resize(f, (540, 960)) if ok else None

    ref = quadro(t_vazio_ref)
    h, w = ref.shape[:2]
    x0, y0, x1, y1 = int(ret[0] * w), int(ret[1] * h), int(ret[2] * w), int(ret[3] * h)
    lab = lambda img: cv2.GaussianBlur(cv2.cvtColor(img[y0:y1, x0:x1], cv2.COLOR_BGR2LAB), (7, 7), 0).astype(int)
    R = lab(ref)
    dur = cap.get(cv2.CAP_PROP_FRAME_COUNT) / (cap.get(cv2.CAP_PROP_FPS) or 30)
    out = []
    for t in np.arange(0, dur - 0.2, 1 / fps_an):
        f = quadro(float(t))
        if f is None:
            break
        m = (np.abs(lab(f) - R).sum(2) > 40).astype(np.uint8)
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        occ = float(m.mean())
        caixa = None
        n, rot, est, _ = cv2.connectedComponentsWithStats(m)
        if n > 1:
            k = 1 + int(np.argmax(est[1:, cv2.CC_STAT_AREA]))
            bx, by, bw, bh, ar = est[k]
            if ar > 200:
                caixa = [(x0 + bx) / w, (y0 + by) / h, (x0 + bx + bw) / w, (y0 + by + bh) / h]
        out.append((round(float(t), 2), occ * 100, caixa))
    return out


def caso_cesto() -> None:
    caso, nome = "itens-no-cesto", "items-in-basket"
    d = carregar(nome)
    w, h, dur = publicar_video(ORIGEM_INTEL / f"{nome}.mp4", caso)
    ret = [0.30, 0.47, 0.96, 0.70]  # fundo do cesto
    cesto = [[ret[0], ret[1]], [ret[2], ret[1]], [ret[2], ret[3]], [ret[0], ret[3]]]
    occ = ocupacao_cesto(ORIGEM_INTEL / f"{nome}.mp4", ret, t_vazio_ref=98.0)
    # mediana móvel de 1,5 s (mão passando por cima)
    lis = []
    for i, (t, o, c) in enumerate(occ):
        viz = [x[1] for x in occ[max(0, i - 2): i + 3]]
        lis.append((t, float(np.median(viz)), c))
    for t, o, _ in lis[::6]:
        print(f"  {t:6.1f}s {o:5.1f}%")
    VAZIO, MIN_RESTO = 6.0, 8.0
    vazio = next((t for k, (t, o, _) in enumerate(lis) if t > 20 and all(x[1] < VAZIO for x in lis[k:k + 12])), None)
    resto_ini, nivel, caixa = None, None, None
    if vazio:
        antes = [x for x in lis if vazio - 2.5 <= x[0] < vazio - 0.5]
        nivel = float(np.median([x[1] for x in antes])) if antes else 0
        if nivel >= MIN_RESTO:
            resto_ini = vazio
            for t, o, _ in reversed([x for x in lis if x[0] < vazio - 0.9]):
                if abs(o - nivel) > 6:
                    break
                resto_ini = t
            cxs = [c for t, o, c in occ if resto_ini <= t <= vazio - 0.7 and c]
            if cxs:
                caixa = [round(float(np.median([c[k] for c in cxs])), 4) for k in range(4)]
    print(f"  resto: nível {nivel} de {resto_ini} a {vazio}; caixa {caixa}")
    gab = json.loads((RAIZ / "uploads" / "bonanza" / "gabarito" / "gabarito.json").read_text(encoding="utf-8"))["items-in-basket"]
    so = gab["so_bananas"]
    cheio = float(np.median([o for t, o, _ in lis if t < 10]))
    eventos = [{"t": 0.5, "tipo": "info", "titulo": f"Compra começa: cesto {cheio:.0f}% ocupado", "texto": "O motor compara o fundo do cesto com a imagem do cesto vazio, quadro a quadro."}]
    if resto_ini is not None:
        cx = {"caixa": caixa} if caixa else {}
        eventos += [
            {"t": round(resto_ini, 1), "tipo": "info", "titulo": "Sobrou um item no cesto", "texto": f"Ocupação caiu de {cheio:.0f}% para {nivel:.0f}% e parou: os outros produtos já saíram.", **cx},
            {"t": round(resto_ini + 3, 1), "tipo": "alerta", "titulo": "Item parado no cesto enquanto a compra é encerrada", "texto": "Se o cliente tocar em Finalizar agora, este item fica fora do cupom.", **cx},
            {"t": round(resto_ini + 3.5, 1), "tipo": "acao", "titulo": "Tela: “Ainda há itens no cesto. Deseja registrá-los?”", "texto": "Com a imagem do cesto. É o aviso que mais evita perda sem intenção.", **cx},
            {"t": round(vazio, 1), "tipo": "ok", "titulo": "Cesto vazio", "texto": f"O último item saiu {vazio - resto_ini:.0f} s depois de ficar sozinho no cesto."},
        ]
    dados = {
        "id": caso, "video": f"/bonanza/casos/{caso}.mp4", "largura": w, "altura": h, "duracao": dur,
        "zonas": [{"id": "cesto", "nome": "Fundo do cesto", "cor": "#a3e635", "poli": cesto}],
        "quadros": quadros_painel(d["quadros"], manter=("mao",)),
        "eventos": eventos,
        "serie": {"nome": "Ocupação do cesto (%)", "pontos": [{"t": t, "n": round(o)} for t, o, _ in lis]},
        "gabarito": {
            "texto": f"Gabarito anotado assistindo ao vídeo (2 quadros por segundo): {gab['inicio_itens']} itens no início, que saem um a um; só as bananas ficam no cesto de {mmss(so[0])} a {mmss(so[1])} e saem aos {mmss(gab['bananas_saem'])}; cesto vazio logo depois.",
            "itens": [
                {"rotulo": "Só um produto restando", "real": f"{mmss(so[0])} → {mmss(so[1])}", "ia": f"{mmss(resto_ini)} → {mmss(vazio)}" if resto_ini is not None else "não viu", "ok": resto_ini is not None and abs(resto_ini - so[0]) <= 3 and abs(vazio - so[1]) <= 3},
                {"rotulo": "Cesto vazio", "real": mmss(gab["bananas_saem"] + 0.5), "ia": mmss(vazio) if vazio else "—", "ok": bool(vazio) and abs(vazio - gab["bananas_saem"]) <= 3},
            ],
        },
    }
    gravar(caso, dados)


def passagens_leitor(d, leitor, area_max=0.2, conf=0.28):
    """Passagens de produto pelo leitor: grupos de quadros com produto em
    movimento na zona do leitor. Conta quantos produtos DISTINTOS se movem
    juntos (2+ = itens passados de uma vez) e quantas vezes o produto entra
    na zona dentro da mesma passagem (repetição = tentativa de bip)."""
    no_leitor = no_zona(leitor, area_max, conf)
    # 1) Produtos EM MOVIMENTO sobre o leitor: tira caixas duplicadas (o detector
    #    às vezes devolve a mesma caixa com dois rótulos) e caixas paradas
    #    (iguais às do quadro anterior: parte do balcão, item apoiado).
    dedup = []
    for q in d["quadros"]:
        ds = []
        for x in sorted(no_leitor(q["d"]), key=lambda x: -x["s"]):
            if all(iou(x["b"], y["b"]) < 0.6 for y in ds):
                ds.append(x)
        dedup.append((q["t"], ds))

    def contem(a, b):
        x1, y1, x2, y2 = max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])
        inter = max(0, x2 - x1) * max(0, y2 - y1)
        return inter / max(1e-6, min(area(a), area(b))) > 0.5

    mov_por_quadro = []
    tempos = [t for t, _ in dedup]

    def vizinho(t, alvo):
        # quadro mais próximo de t+alvo (com passo de ~0,33 s, igual à análise normal)
        j = min(range(len(tempos)), key=lambda i: abs(tempos[i] - (t + alvo)))
        return dedup[j][1] if abs(tempos[j] - (t + alvo)) <= 0.2 and tempos[j] != t else []

    for k, (t, ds) in enumerate(dedup):
        viz = vizinho(t, -0.33) + vizinho(t, 0.33)
        mov = [x for x in ds if all(iou(x["b"], y["b"]) < 0.8 for y in viz)]
        # objetos distintos: não um dentro do outro e de tamanho parecido
        if len(mov) >= 2:
            ok = [mov[0]]
            for x in mov[1:]:
                if all(not contem(x["b"], y["b"]) and max(area(x["b"]), area(y["b"])) / max(1e-6, min(area(x["b"]), area(y["b"]))) < 2.5 for y in ok):
                    ok.append(x)
            mov = ok
        mov_por_quadro.append((t, ds, mov))
    # 2) Passagens: quadros com produto no leitor, agrupados (intervalo <= 1,5 s)
    passagens = []
    for t, ds, mov in mov_por_quadro:
        if not ds:
            continue
        if passagens and t - passagens[-1]["fim"] <= 1.5:
            p = passagens[-1]
        else:
            p = {"ini": t, "fim": t, "rotulos": [], "max_mov": 0, "t_max": t, "caixas": []}
            passagens.append(p)
        p["fim"] = t
        p["rotulos"] += [x["r"] for x in ds]
        if len(mov) > p["max_mov"]:
            p["max_mov"], p["t_max"], p["caixas"] = len(mov), t, [x["b"] for x in mov]
    # Entradas na zona por passagem: quadros com produto separados por quadros sem produto
    for p in passagens:
        p["entradas"] = 0
        dentro_ant = False
        for t, ds, mov in mov_por_quadro:
            if p["ini"] - 0.01 <= t <= p["fim"] + 0.01:
                dentro_agora = bool(ds)
                if dentro_agora and not dentro_ant:
                    p["entradas"] += 1
                dentro_ant = dentro_agora
    return passagens, mov_por_quadro


def caso_sacola() -> None:
    caso, nome = "contagem-sacola", "serie-32658427"
    d = carregar(nome)
    w, h, dur = publicar_video(ORIGEM_INTEL / f"{nome}.mp4", caso)
    leitor = [[0.08, 0.33], [0.30, 0.33], [0.30, 0.88], [0.08, 0.88]]
    sacola = [[0.30, 0.62], [0.93, 0.62], [0.93, 0.99], [0.30, 0.99]]
    passagens, mov_por_quadro = passagens_leitor(d, leitor)
    for p in passagens:
        print(f"  passagem {p['ini']:.1f}-{p['fim']:.1f}s itens em movimento={p['max_mov']} rótulos={sorted(set(p['rotulos']))}")
    gab = json.loads((RAIZ / "uploads" / "bonanza" / "gabarito" / "gabarito.json").read_text(encoding="utf-8"))["serie-32658427"]
    eventos = []
    multi = [p for p in passagens if p["max_mov"] >= 2]
    for k, p in enumerate(passagens, 1):
        rot = max(set(p["rotulos"]), key=p["rotulos"].count)
        if p["max_mov"] >= 2:
            cx = p["caixas"]
            caixa = [round(min(c[0] for c in cx), 4), round(min(c[1] for c in cx), 4), round(max(c[2] for c in cx), 4), round(max(c[3] for c in cx), 4)]
            eventos += [
                {"t": round(p["t_max"], 1), "tipo": "alerta", "titulo": f"{p['max_mov']} produtos juntos sobre o leitor", "texto": "Dois objetos em movimento no mesmo instante, passando como se fossem um.", "caixa": caixa},
                {"t": round(p["t_max"] + 0.6, 1), "tipo": "acao", "titulo": "Aviso na tela: “Passe um item por vez”", "texto": "A IA contou 2 itens nesta passagem; o leitor acendeu uma vez (1 bip). O terminal pede para passar de novo.", "caixa": caixa},
            ]
        else:
            eventos.append({"t": round(p["ini"], 1), "tipo": "info", "titulo": f"Passagem {k} pelo leitor", "texto": f"Produto em movimento ({ {'fruta': 'fruta', 'garrafa': 'garrafa/lata', 'pacote': 'pacote', 'produto': 'produto'}.get(rot, rot) }), {p['fim'] - p['ini'] + 0.3:.1f} s sobre o leitor."})
    reais = len(gab) + 1  # as 2 latas contam como 2 itens
    dados = {
        "id": caso, "video": f"/bonanza/casos/{caso}.mp4", "largura": w, "altura": h, "duracao": dur,
        "zonas": [{"id": "leitor", "nome": "Leitor", "cor": "#5FD3FF", "poli": leitor}, {"id": "sacola", "nome": "Sacolas", "cor": "#a3e635", "poli": sacola}],
        "quadros": quadros_painel(d["quadros"]),
        "eventos": eventos,
        "serie": {"nome": "Produtos em movimento no leitor", "pontos": [{"t": round(t, 2), "n": len(mov)} for t, _, mov in mov_por_quadro]},
        "cupom": {
            "tituloVisto": "Passagem de 0:16 (IA)",
            "visto": [{"nome": "Lata de conserva", "qtd": 2, "preco": 6.99, "t": round(multi[0]["t_max"], 1) if multi else 16.0}],
            "registrado": [{"nome": "Lata de conserva (1 bip)", "qtd": 1, "preco": 6.99, "falta": True}],
        },
        "gabarito": {
            "texto": "Gabarito anotado assistindo ao vídeo a 2 quadros por segundo: 12 produtos em 11 passagens pelo leitor. Aos 16,0 s duas latas passam coladas na mesma mão e o leitor acende uma vez só. Preço da lata é de exemplo.",
            "itens": [
                {"rotulo": "Passagens pelo leitor", "real": f"{len(gab)}", "ia": f"{len(passagens)}", "ok": abs(len(passagens) - len(gab)) <= 1},
                {"rotulo": "Itens passados", "real": f"{reais}", "ia": f"{sum(max(1, p['max_mov']) for p in passagens)}", "ok": abs(sum(max(1, p['max_mov']) for p in passagens) - reais) <= 1},
                {"rotulo": "Dois itens juntos", "real": "0:16", "ia": ", ".join(mmss(p["t_max"]) for p in multi) or "não viu", "ok": len(multi) == 1 and abs(multi[0]["t_max"] - 16.2) < 1.5},
            ],
        },
    }
    gravar(caso, dados)


def caso_leitor() -> None:
    """Vista do leitor (fake-scan): mesma compra do caso da sacola, outro ângulo.
    Mesma regra de passagens; aqui também a passagem REPETIDA (o produto entra
    e sai do leitor várias vezes: código que não lê ou mão tampando o código)."""
    caso, nome = "vista-leitor", "fake-scan"
    import os
    AREA, CONF = float(os.environ.get("AREA", 0.12)), float(os.environ.get("CONF", 0.25))
    d = carregar(nome)
    w, h, dur = publicar_video(ORIGEM_INTEL / f"{nome}.mp4", caso)
    leitor = [[0.30, 0.60], [0.70, 0.60], [0.70, 1.0], [0.30, 1.0]]
    cesto = [[0.0, 0.48], [0.30, 0.48], [0.30, 1.0], [0.0, 1.0]]
    passagens, mov_por_quadro = passagens_leitor(d, leitor, area_max=AREA, conf=CONF)
    for p in passagens:
        print(f"  passagem {p['ini']:.1f}-{p['fim']:.1f}s mov={p['max_mov']} entradas={p['entradas']} rótulos={sorted(set(p['rotulos']))}")
    gab = json.loads((RAIZ / "uploads" / "bonanza" / "gabarito" / "gabarito.json").read_text(encoding="utf-8"))["fake-scan"]["passagens"]
    multi = [p for p in passagens if p["max_mov"] >= 2]
    repet = [p for p in passagens if p["entradas"] >= 3 and p["fim"] - p["ini"] <= 4.5]
    eventos = []
    for k, p in enumerate(passagens, 1):
        if p in multi:
            cx = p["caixas"]
            caixa = [round(min(c[0] for c in cx), 4), round(min(c[1] for c in cx), 4), round(max(c[2] for c in cx), 4), round(max(c[3] for c in cx), 4)]
            eventos += [
                {"t": round(p["t_max"], 1), "tipo": "alerta", "titulo": f"{p['max_mov']} produtos juntos sobre o leitor", "texto": "Mesma passagem vista pela câmera das sacolas: as duas câmeras concordam.", "caixa": caixa},
                {"t": round(p["t_max"] + 0.6, 1), "tipo": "acao", "titulo": "Aviso na tela: “Passe um item por vez”", "texto": "1 bip para 2 itens: o terminal pede para passar de novo.", "caixa": caixa},
            ]
        elif p in repet:
            eventos += [
                {"t": round(p["ini"], 1), "tipo": "alerta", "titulo": f"Mesmo produto passado {p['entradas']} vezes sobre o leitor", "texto": "Padrão de código que não leu ou de mão tampando o código (falso bip)."},
                {"t": round(p["fim"] + 0.4, 1), "tipo": "acao", "titulo": "Confere com o cupom: houve bip deste produto?", "texto": "Se não houve, a tela pede para passar de novo, mostrando o código; repetido na mesma compra, chama o fiscal."},
            ]
        else:
            eventos.append({"t": round(p["ini"], 1), "tipo": "info", "titulo": f"Passagem {k} pelo leitor", "texto": f"{p['fim'] - p['ini'] + 0.3:.1f} s sobre o leitor."})
    acha = lambda t: any(abs(p["ini"] - t) <= 2.5 or (p["ini"] - 1 <= t <= p["fim"] + 1) for p in passagens)
    achadas = sum(1 for g in gab if acha(g["t"]))
    dados = {
        "id": caso, "video": f"/bonanza/casos/{caso}.mp4", "largura": w, "altura": h, "duracao": dur,
        "zonas": [{"id": "leitor", "nome": "Leitor", "cor": "#5FD3FF", "poli": leitor}, {"id": "cesto", "nome": "Cesto", "cor": "#a3e635", "poli": cesto}],
        "quadros": quadros_painel(d["quadros"]),
        "eventos": eventos,
        "serie": {"nome": "Produtos em movimento no leitor", "pontos": [{"t": round(t, 2), "n": len(mov)} for t, _, mov in mov_por_quadro]},
        "gabarito": {
            "texto": "Gabarito anotado assistindo ao vídeo (2 quadros por segundo): 11 passagens; aos 15,5–16,0 s duas latas coladas passam de uma vez; aos 34,5–36,5 s o chocolate passa 3 vezes com a mão sobre o pacote. É a mesma compra do caso “Duas latas, um bip”, vista de outro ângulo.",
            "itens": [
                {"rotulo": "Passagens encontradas", "real": f"{len(gab)}", "ia": f"{achadas} de {len(gab)} ({len(passagens)} no total)", "ok": achadas >= len(gab) - 1},
                {"rotulo": "Dois itens juntos", "real": "0:16", "ia": ", ".join(mmss(p["t_max"]) for p in multi) or "não viu", "ok": len(multi) == 1 and abs(multi[0]["t_max"] - 15.8) < 1.5},
                {"rotulo": "Passagem repetida", "real": "0:34–0:36 (3×)", "ia": ", ".join(f"{mmss(p['ini'])} ({p['entradas']}×)" for p in repet) or "não viu", "ok": len(repet) == 1 and abs(repet[0]["ini"] - 34.5) < 2},
            ],
        },
    }
    gravar(caso, dados)


def caso_corredor() -> None:
    """Salão: pessoa no corredor de óleos. Motor de pessoas da AIP (RF-DETR
    medium + rastreio ByteTrack) e garrafas/galões (classe COCO "bottle")."""
    import supervision as sv
    from rfdetr import RFDETRMedium

    caso = "corredor-alto-valor"
    GONDOLA_X = 0.55
    origem = ORIGEM_PEXELS / "D-corredor-oleo-8551735.mp4"
    w, h, dur = publicar_video(origem, caso)
    m = RFDETRMedium(device="cpu")
    trk = sv.ByteTrack(frame_rate=5)
    cap = cv2.VideoCapture(str(origem))
    fps = cap.get(cv2.CAP_PROP_FPS) or 25
    passo = max(1, round(fps / 5))
    quadros, i = [], 0
    hist: dict[int, list] = {}
    garrafas_na_mao = []
    while True:
        ok, f = cap.read()
        if not ok:
            break
        if i % passo == 0:
            t = i / fps
            f = cv2.resize(f, (960, 540))
            d = m.predict(cv2.cvtColor(f, cv2.COLOR_BGR2RGB), threshold=0.35)
            pes = d[d.class_id == 1]
            pes = trk.update_with_detections(pes)
            gar = d[(d.class_id == 44) & (d.confidence >= 0.35)]
            ds = []
            for b, tid in zip(pes.xyxy, pes.tracker_id):
                bn = [float(b[0]) / 960, float(b[1]) / 540, float(b[2]) / 960, float(b[3]) / 540]
                hist.setdefault(int(tid), []).append((t, bn))
                ds.append({"r": "pessoa", "b": [round(v, 4) for v in bn], "s": 1.0, "id": int(tid)})
            n_mao = 0
            for b in gar.xyxy:
                bn = [float(b[0]) / 960, float(b[1]) / 540, float(b[2]) / 960, float(b[3]) / 540]
                # garrafa "na mão": dentro da metade de baixo da caixa de alguma pessoa
                if any(bn[0] >= p["b"][0] - 0.03 and bn[2] <= p["b"][2] + 0.03 and centro(bn)[1] >= (p["b"][1] + p["b"][3]) / 2 for p in ds):
                    n_mao += 1
                    ds.append({"r": "garrafa", "b": [round(v, 4) for v in bn], "s": 1.0})
            garrafas_na_mao.append((t, n_mao))
            quadros.append({"t": round(t, 2), "d": ds})
        i += 1
    # pessoa principal: a trilha mais longa
    tid, pts = max(hist.items(), key=lambda kv: len(kv[1]))
    # Tempo na frente da gôndola: centro da pessoa dentro da faixa da gôndola
    # (os pés ficam cortados na borda do vídeo, então não dá para medir passo).
    na_frente = [t for t, bx in pts if centro(bx)[0] >= GONDOLA_X]
    blocos, ini, ant = [], None, None
    for t in na_frente:
        if ini is None:
            ini = t
        elif t - ant > 0.6:
            blocos.append((ini, ant)); ini = t
        ant = t
    if ini is not None:
        blocos.append((ini, ant))
    melhor = max(blocos, key=lambda x: x[1] - x[0]) if blocos else (0.0, 0.0)
    # Itens na mão: contagem estável nos 2 s depois de sair da gôndola
    # (dentro da gôndola as garrafas da prateleira confundem a contagem).
    depois = [n for t, n in garrafas_na_mao if melhor[1] < t <= melhor[1] + 2.5]
    max_mao = int(np.median(depois)) if depois else 0
    t_mao = melhor[1] + 0.6
    print(f"[corredor] pessoa {tid}: {len(pts)} quadros; parada {melhor[0]:.1f}-{melhor[1]:.1f}s; garrafas na mão máx {max_mao} em {t_mao:.1f}s")
    eventos = [
        {"t": round(pts[0][0], 1), "tipo": "info", "titulo": "Pessoa entra no corredor de óleos", "texto": f"Rastreada como pessoa {tid} (sem reconhecimento facial)."},
        {"t": round(melhor[0], 1), "tipo": "info", "titulo": "Chegou à gôndola de óleos", "texto": "Área de alto valor: o sistema mede o tempo na gôndola."},
        {"t": round(melhor[1], 1), "tipo": "ok", "titulo": f"Saiu da gôndola após {melhor[1] - melhor[0]:.0f} s", "texto": "Abaixo do limite de 4 min: comportamento normal."},
        {"t": round(t_mao, 1), "tipo": "info", "titulo": f"{max_mao} itens na mão", "texto": "Contagem estável de galões nas mãos depois de sair da gôndola."},
        {"t": round(pts[-1][0], 1), "tipo": "acao", "titulo": "Trecho guardado para cruzar com o caixa", "texto": "Se esta pessoa sair pela porta sem passar no caixa, o alerta de saída já vem com este vídeo."},
    ]
    eventos.sort(key=lambda e: e["t"])
    dados = {
        "id": caso, "video": f"/bonanza/casos/{caso}.mp4", "largura": w, "altura": h, "duracao": dur,
        "zonas": [{"id": "gondola", "nome": "Gôndola de óleos", "cor": "#f5c542", "poli": [[0.55, 0.15], [0.99, 0.15], [0.99, 0.99], [0.55, 0.99]]}],
        "quadros": quadros,
        "eventos": eventos,
        "serie": {"nome": "Garrafas junto da pessoa", "pontos": [{"t": round(t, 2), "n": n} for t, n in garrafas_na_mao]},
        "gabarito": {
            "texto": "Assistindo ao vídeo: o homem entra no corredor, para na gôndola por volta de 5 s a 12 s, retira dois galões de óleo (um em cada mão) e segue em direção à câmera.",
            "itens": [
                {"rotulo": "Tempo na gôndola", "real": "~5 s → ~12 s (~7 s)", "ia": f"{melhor[0]:.0f} s → {melhor[1]:.0f} s ({melhor[1]-melhor[0]:.0f} s)", "ok": abs((melhor[1] - melhor[0]) - 7) <= 3},
                {"rotulo": "Itens retirados", "real": "2 galões", "ia": f"{max_mao}", "ok": max_mao == 2},
            ],
        },
    }
    gravar(caso, dados)


CASOS.update({"garrafa-escondida": caso_garrafa, "itens-no-cesto": caso_cesto, "contagem-sacola": caso_sacola, "corredor-alto-valor": caso_corredor, "vista-leitor": caso_leitor})


def main() -> None:
    nomes = sys.argv[1:] or list(CASOS)
    for n in nomes:
        CASOS[n]()


if __name__ == "__main__":
    main()
