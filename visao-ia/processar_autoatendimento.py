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

from aip_visao.autoatendimento.comparador import Bip, Comparador, Divergencia, Passagem
from aip_visao.autoatendimento.visao import Visao, carregar_deteccoes, carregar_maos, ocupacao_leitor
from aip_visao.config import RAIZ
from aip_visao.prevencao.comportamento import ClienteIaImagem

CONFIG = RAIZ / "config" / "autoatendimento"
ORIGEM = RAIZ / "uploads" / "bonanza" / "intel"
CACHE = RAIZ / "casos" / "varejo"
PAINEL = RAIZ.parent / "public" / "bonanza" / "autoatendimento"
ANTES_S, DEPOIS_S = 6.0, 4.0
NOME_DIV = {
    "ITEM_SEM_BIP": "Produto passou e não registrou",
    "ITENS_JUNTOS": "Dois produtos juntos, um bip",
    "ITEM_FORA_DO_FLUXO": "Produto deixado fora do fluxo",
    "ITEM_NO_CESTO": "Produto esquecido no cesto",
    "PRODUTO_DIFERENTE": "Produto diferente do registrado",
}
RECORTES_POR_PASSAGEM = 3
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


INSTRUCAO_JUNTOS = (
    "Top-down frames from a supermarket self-checkout camera, over the barcode scanner. Count the SEPARATE grocery products in the customer's hand(s) "
    "or on the scanner right now. Two cans or two packages held together in one hand count as 2. Do not count reflections on the glass, the bag, the scale or the hand. "
    'JSON only: {"quantidade":1,"motivo":"curto","confianca":0.0-1.0}'
)


def confirmar_juntos(ia, videos: dict, p) -> bool | None:
    """A câmera contou 2+ produtos numa passagem: a IA de imagem confirma no
    recorte mais nítido de cada câmera. None = não conseguiu olhar (o aviso segue)."""
    imgs = []
    for papel, vista in p.vistas.items():
        if vista.caixa and papel in videos:
            r = recorte_mais_nitido(videos[papel], vista.t_max, vista.caixa)
            if r is not None:
                imgs.append(r)
    r = ia.analisar(imgs[:1], INSTRUCAO_JUNTOS) if imgs else None
    if not r:
        return None
    try:
        return int(r.get("quantidade", 1)) >= 2
    except (TypeError, ValueError):
        return None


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


def recortes_da_passagem(video: Path, quadros: list[dict], zona, ini: float, fim: float, visao: Visao) -> list[np.ndarray]:
    """Até 3 recortes nítidos do produto na zona do leitor durante a passagem,
    em instantes diferentes (o produto gira na mão: ângulos diferentes)."""
    cand = []
    for q in quadros:
        if ini - 0.3 <= q["t"] <= fim + 0.3:
            cand += [(q["t"], x["s"], x["b"]) for x in visao.produtos_na_zona(q["d"], zona)]
    cap = cv2.VideoCapture(str(video))
    saida = []
    for t, s, b in sorted(cand, key=lambda c: -c[1])[: RECORTES_POR_PASSAGEM * 3]:
        cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
        ok, img = cap.read()
        if ok:
            r = recortar(img, b, margem=0.15)
            if r.size and min(r.shape[:2]) >= 24:
                saida.append((t, nitidez(r), r))
    cap.release()
    escolhidos: list[tuple[float, np.ndarray]] = []
    for t, _, r in sorted(saida, key=lambda c: -c[1]):
        if all(abs(t - t2) >= 0.3 for t2, _ in escolhidos):
            escolhidos.append((t, r))
        if len(escolhidos) >= RECORTES_POR_PASSAGEM:
            break
    return [r for _, r in escolhidos]


_TERMINAIS: dict[str, dict] = {}


def terminal_da(compra: dict) -> dict:
    """Instalação do terminal da compra (`instalacao` em compras.yaml, padrão
    config/autoatendimento/terminal.yaml). Cada terminal tem as suas câmeras e zonas."""
    nome = compra.get("instalacao", "terminal")
    if nome not in _TERMINAIS:
        _TERMINAIS[nome] = yaml.safe_load((CONFIG / f"{nome}.yaml").read_text(encoding="utf-8"))
    return _TERMINAIS[nome]


def ocupacao_da_camera(terminal: dict, papel: str, video: str):
    """Ocupação da zona do leitor dessa câmera (None se a instalação não tiver a foto vazia)."""
    cam = terminal["cameras"][papel]
    vazio = cam.get("leitor_vazio")
    if not vazio or "leitor" not in cam["zonas"]:
        return None
    return ocupacao_leitor(ORIGEM / f"{video}.mp4", cam["zonas"]["leitor"], ORIGEM / f"{vazio['video']}.mp4", float(vazio["t"]), cache=CACHE / f"{video}.ocupacao-leitor.json")


def montar_catalogo(imp, compras: list[dict], video_excluido: str, regras: dict, terminal: dict, visao: Visao, instalacao: str = "terminal"):
    """Catálogo do terminal aprendido sozinho com as compras HONESTAS de outras
    sessões: passagem com 1 produto e 1 bip = impressões daquele produto,
    rotuladas pelo próprio PDV (sem conferência manual). No piloto, entram
    também as fotos do cadastro de produtos do Bonanza."""
    from aip_visao.autoatendimento.produto import Catalogo

    principal = regras["ajustes"].get("camera_principal", "sacola")
    cat = None
    for c in compras:
        nome = c["cameras"].get(principal)
        if not nome or nome == video_excluido or not (CACHE / f"{nome}.det.json").exists():
            continue
        # Só compras do MESMO terminal (mesma câmera e ângulo): o produto visto de
        # outro ângulo vira outra "impressão" e gera aviso falso (2026-12-01:
        # banana tomada por salgadinho no Autoatendimento 2 com catálogo do 1).
        if c.get("instalacao", "terminal") != instalacao:
            continue
        terminal = terminal_da(c)  # zonas da instalação DESSA compra
        zona = terminal["cameras"][principal]["zonas"]["leitor"]
        quadros = carregar_deteccoes(CACHE / f"{nome}.det.json")
        pcs = visao.passagens(quadros, zona, principal, maos=carregar_maos(CACHE / f"{nome}.maos.json"), ocupacao=ocupacao_da_camera(terminal, principal, nome))
        ps = [Passagem(p.ini, p.fim, p.itens, p.t_max, {principal: p}) for p in pcs]
        bips = [Bip(float(b["t"]), b["produto"], float(b["qtd"]), float(b["preco"])) for b in c["cupom"]]
        Comparador(regras).comparar(ps, bips, float(c["pagamento_t"]))  # só para casar bip com passagem
        for p in ps:
            if len(p.bips) == 1 and p.itens == 1:
                rs = recortes_da_passagem(ORIGEM / f"{nome}.mp4", quadros, zona, p.ini, p.fim, visao)
                if rs:
                    v = imp.vetores(rs)
                    cat = cat or Catalogo(v.shape[1])
                    cat.adicionar(p.bips[0].produto, v)
    return cat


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


INSTRUCAO_CESTO = (
    "Top-down frame of a supermarket self-checkout shopping basket. Is there any grocery product still inside the basket? "
    "Ignore the empty basket mesh itself, hands and shadows. Answer in Brazilian Portuguese. "
    'JSON only: {"tem_produto":true|false,"produtos":"o que está no cesto, curto","confianca":0.0-1.0}'
)


def estado_do_cesto(ia, video: Path, zona, t_pag: float, passo: float, prazo: float) -> dict:
    """No Pagar, a IA de imagem olha o cesto. Se ainda há produto, olha de novo a
    cada `passo` segundos (até o prazo) para saber quando o cliente o tirou."""
    def olhar(t):
        img = quadro(video, t)
        if img is None:
            return None
        h, w = img.shape[:2]
        x1, y1, x2, y2 = zona
        mx, my = (x2 - x1) * 0.08, (y2 - y1) * 0.25
        cr = img[int(max(0, y1 - my) * h): int(min(1, y2 + my) * h), int(max(0, x1 - mx) * w): int(min(1, x2 + mx) * w)]
        return ia.analisar([cr], INSTRUCAO_CESTO)

    r = olhar(t_pag)
    if not r or not r.get("tem_produto") or float(r.get("confianca", 0) or 0) < 0.6:
        return {"tem_produto": False, "descricao": str((r or {}).get("produtos", ""))[:80]}
    estado = {"tem_produto": True, "descricao": str(r.get("produtos", ""))[:80], "caixa": None, "t_vazio": None}
    t = t_pag + passo
    while t <= t_pag + prazo:
        r2 = olhar(t)
        if r2 is None:
            break
        if not r2.get("tem_produto"):
            estado["t_vazio"] = round(t, 2)
            break
        t += passo
    return estado


def suavizar(serie, k=2):
    return [(t, float(np.median([o for _, o, *_ in serie[max(0, i - k): i + k + 1]]))) for i, (t, *_) in enumerate(serie)]


def processar(compra: dict, regras: dict, terminal: dict, compras: list[dict] | None = None, imp=None) -> None:
    cid = compra["id"]
    destino = PAINEL / cid
    if destino.exists():
        shutil.rmtree(destino)
    (destino / "clipes").mkdir(parents=True)
    (destino / "evidencias").mkdir()
    # Câmeras: zonas e nomes da INSTALAÇÃO do terminal; da compra, só qual vídeo é cada câmera
    cams = {papel: {**terminal["cameras"][papel], "video": video} for papel, video in compra["cameras"].items()}
    videos = {papel: ORIGEM / f"{c['video']}.mp4" for papel, c in cams.items()}
    visao = Visao(terminal.get("deteccao") or {})

    # 1) O que as câmeras viram. Passagens: câmera de cima (vê leitor e sacolas
    #    inteiros). A câmera de perto do leitor, se houver, só dá o recorte do produto.
    principal = regras["ajustes"].get("camera_principal", "sacola")
    ia = ClienteIaImagem({"modelo": "qwen/qwen3.8-27b", "max_tokens": 80, "tamanho_max_imagem": 320})
    fundidas: list[Passagem] = []
    por_cam = {}
    if principal in cams:
        c = cams[principal]
        if (terminal.get("deteccao") or {}).get("passagem_por_mao"):
            # caixa com operador visto do alto e de lado: passagem = mão entrando no leitor
            det = terminal.get("deteccao") or {}
            pcs = Visao.passagens_por_mao(json.loads((CACHE / f"{c['video']}.maos.json").read_text(encoding="utf-8")), c["zonas"]["leitor"], principal, juntar_s=float(det.get("passagem_mao_juntar_s", 0.5)))
        else:
            pcs = visao.passagens(carregar_deteccoes(CACHE / f"{c['video']}.det.json"), c["zonas"]["leitor"], principal, maos=carregar_maos(CACHE / f"{c['video']}.maos.json"), ocupacao=ocupacao_da_camera(terminal, principal, c["video"]))
        por_cam[principal] = pcs
        perto = []
        if "leitor" in cams and principal != "leitor":
            perto = visao.passagens(carregar_deteccoes(CACHE / f"{cams['leitor']['video']}.det.json"), cams["leitor"]["zonas"]["leitor"], "leitor")
            por_cam["leitor"] = perto
        for pc in pcs:
            vistas = {principal: pc}
            outra = next((x for x in perto if x.ini - 1.5 <= pc.fim and pc.ini - 1.5 <= x.fim), None)
            if outra:
                vistas["leitor"] = outra
            fundidas.append(Passagem(pc.ini, pc.fim, pc.itens, pc.t_max, vistas))
    parados, cesto = [], None
    if "cesto" in cams:
        c = cams["cesto"]
        if "fora_do_fluxo" in c["zonas"]:
            parados = visao.parados(carregar_deteccoes(CACHE / f"{c['video']}.det.json"), c["zonas"]["fora_do_fluxo"], "cesto")
        cesto = estado_do_cesto(ia, videos["cesto"], c["zonas"]["cesto"], float(compra["pagamento_t"]), float(regras["ajustes"].get("cesto_verificar_a_cada_s", 3)), float(regras["ajustes"].get("prazo_correcao_s", 30)))
        print(f"  cesto no Pagar: {cesto}")
    for papel, ps in por_cam.items():
        print(f"  {papel}: {len(ps)} passagens")
    print(f"  passagens: {len(fundidas)}; parados: {[(round(p.ini, 1), round(p.fim, 1)) for p in parados]}")

    # 2) Comparação com o cupom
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

    # Conferência do produto bipado (troca de etiqueta): catálogo das OUTRAS compras
    conferir = None
    if imp is not None and compras and principal in cams:
        cat = montar_catalogo(imp, compras, cams[principal]["video"], regras, terminal, visao, compra.get("instalacao", "terminal"))
        margem = float(regras["ajustes"].get("conferencia_margem", 0.05))
        quadros_p = carregar_deteccoes(CACHE / f"{cams[principal]['video']}.det.json")
        zona_p = cams[principal]["zonas"]["leitor"]
        print(f"  catálogo: {len(set(cat.produtos)) if cat else 0} produtos, {len(cat.produtos) if cat else 0} impressões")

        def conferir(p, bip):
            rs = recortes_da_passagem(videos[principal], quadros_p, zona_p, p.ini, p.fim, visao)
            return cat.conferir(imp.vetores(rs), bip.produto, margem) if cat and rs else None

    bips = [Bip(float(b["t"]), b["produto"], float(b["qtd"]), float(b["preco"])) for b in compra["cupom"]]
    # A instalação pode apertar a janela bip x passagem (caixa com operador: o bip sai na hora)
    regras_cmp = {**regras, "ajustes": {**regras.get("ajustes", {}), **(terminal.get("comparacao") or {})}}
    divs = Comparador(regras_cmp).comparar(fundidas, bips, float(compra["pagamento_t"]), parados=parados, cesto=cesto, identificar=identificar, confirmar_juntos=lambda p: confirmar_juntos(ia, videos, p), conferir_produto=conferir)
    # Caixa com operador: não há tela de cliente para avisar. Toda divergência vai
    # direto ao fiscal no momento em que acontece (o operador não "corrige" sozinho).
    if compra.get("tipo") == "operador":
        # Se depois do alerta entra no PDV um bip que não casou com nenhuma passagem
        # (dentro do prazo), é o fiscal registrando o produto na tela: corrigido.
        faltaram = {f["produto"] for f in compra.get("faltou_no_cupom") or []}
        soltos = sorted((b for b in bips if b.produto in faltaram and not any(b is x for p in fundidas for x in p.bips)), key=lambda b: b.t)
        prazo = float(regras["ajustes"].get("prazo_correcao_s", 30))
        for d in sorted(divs, key=lambda d: d.t):
            d.status, d.t_resolucao, d.bip_resolucao, d.t_fiscal = "fiscal", None, None, d.t_tela
            b = next((b for b in soltos if d.t_tela <= b.t <= d.t_tela + prazo), None)
            if b is not None:
                soltos.remove(b)
                d.status, d.t_resolucao, d.bip_resolucao, d.produto_visto = "corrigida_pelo_fiscal", b.t, b, b.produto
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
        "compra": {**{k: compra[k] for k in ("id", "nome", "terminal", "credito", "pagamento_t")}, "tipo": compra.get("tipo", "autoatendimento"), "resumo": compra.get("resumo", ""), "cupom_simulado": compra.get("cupom_simulado", "")},
        "cameras": [
            {"papel": papel, "nome": c["nome"], "video": f"/bonanza/autoatendimento/{cid}/camera-{papel}.mp4", "largura": tamanhos[papel][0], "altura": tamanhos[papel][1], "duracao": tamanhos[papel][2],
             "zonas": [{"id": z, "poli": ret_para_poli(r)} for z, r in c["zonas"].items()], "arquivo": c["video"]}
            for papel, c in cams.items()
        ],
        "cupom": compra["cupom"],
        "faltou_no_cupom": compra.get("faltou_no_cupom") or [],
        "passagens": [{"ini": round(p.ini, 2), "fim": round(p.fim, 2), "itens": p.itens, "bips": [b.produto for b in p.bips]} for p in fundidas],
        "passagens_por_camera": {papel: len(ps) for papel, ps in por_cam.items()},
        "cesto": cesto,
        "divergencias": [div_json(d) for d in divs],
        "placar": {"itens": placar, "extras": [div_json(d) for d in extras], "passagens_reais": len(compra.get("passagens_reais") or []) or None, "passagens_confirmadas": len(fundidas)},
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
    from aip_visao.autoatendimento.produto import Impressoes

    imp = Impressoes()
    for c in compras:
        if not pedidas or c["id"] in pedidas:
            print(f"== {c['id']}")
            processar(c, regras, terminal_da(c), compras, imp)
    (PAINEL / "regras.json").write_text(json.dumps(regras, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
