"""Avaliação da conferência do produto bipado (troca de etiqueta), SEM ajuste
por vídeo.

Para cada compra com gabarito, o catálogo é montado SÓ com as outras compras
(o produto nunca é comparado com recortes do próprio vídeo). Depois:
  1. cupom certo: cada passagem conferida com o produto que de fato passou.
     O certo é NENHUMA troca apontada (aviso errado = cliente honesto incomodado);
  2. etiqueta trocada: cada passagem conferida como se o PDV tivesse registrado
     cada um dos outros produtos (de outra família). O certo é apontar a troca.
Mostra o resultado para várias margens, para escolher a do terminal.

Uso (de visao-ia/): PYTHONPATH="src;." .venv/Scripts/python.exe avaliar_produto.py [cache_deteccoes]
  cache_deteccoes: pasta dos .det.json (padrão casos/varejo, do Grounding DINO).
Grava public/bonanza/autoatendimento/avaliacao-produto.json.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import yaml

from aip_visao.autoatendimento.produto import Catalogo, Impressoes, familia
from aip_visao.autoatendimento.visao import Visao, carregar_deteccoes
from processar_autoatendimento import CACHE, CONFIG, ORIGEM, PAINEL, recortes_da_passagem, terminal_da

FOLGA_S = 1.5
MARGENS = [0.0, 0.02, 0.04, 0.05, 0.06, 0.08, 0.10]


def main() -> None:
    cache = Path(sys.argv[1]) if len(sys.argv) > 1 else CACHE
    regras = yaml.safe_load((CONFIG / "regras.yaml").read_text(encoding="utf-8"))
    terminal = yaml.safe_load((CONFIG / "terminal.yaml").read_text(encoding="utf-8"))
    compras = yaml.safe_load((CONFIG / "compras.yaml").read_text(encoding="utf-8"))["compras"]
    compras = [c for c in compras if c.get("tipo") != "operador"]  # caixa com operador tem seção própria
    principal = regras["ajustes"].get("camera_principal", "sacola")
    zona = terminal["cameras"][principal]["zonas"]["leitor"]
    visao = Visao(terminal.get("deteccao") or {})
    imp = Impressoes()

    # 1) Impressões de cada passagem real (recortes guiados pelo detector)
    passagens: dict[str, list[dict]] = {}
    for c in compras:
        reais = c.get("passagens_reais") or []
        if not reais or principal not in c["cameras"]:
            continue
        nome = c["cameras"][principal]
        zona = terminal_da(c)["cameras"][principal]["zonas"]["leitor"]
        quadros = carregar_deteccoes(cache / f"{nome}.det.json")
        lista = []
        for ini, fim, produto, _ in reais:
            rs = recortes_da_passagem(ORIGEM / f"{nome}.mp4", quadros, zona, ini - FOLGA_S / 2, fim + FOLGA_S / 2, visao)
            if rs:
                lista.append({"produto": produto, "t": ini, "vetores": imp.vetores(rs)})
            print(f"  {c['id']} {ini:5.1f}s {produto}: {len(rs)} recorte(s)")
        passagens[c["id"]] = lista

    # 2) Deixa uma compra de fora por vez
    resultado = {m: {"cupom_certo": 0, "avisos_errados": 0, "trocas": 0, "trocas_achadas": 0, "erros": []} for m in MARGENS}
    for cid, lista in passagens.items():
        cat = Catalogo(lista[0]["vetores"].shape[1] if lista else 768)
        inst = {c["id"]: c.get("instalacao", "terminal") for c in compras}
        for outra, ps in passagens.items():
            if outra != cid and inst[outra] == inst[cid]:  # catálogo do MESMO terminal
                for p in ps:
                    cat.adicionar(p["produto"], p["vetores"])
        todos = sorted(set(cat.produtos))
        for p in lista:
            for m in MARGENS:
                r = resultado[m]
                conf = cat.conferir(p["vetores"], p["produto"], m)
                if conf is None:
                    continue
                r["cupom_certo"] += 1
                if conf.troca:
                    r["avisos_errados"] += 1
                    r["erros"].append(f"{cid} {p['t']}s {p['produto']} parecido com {conf.mais_parecido} ({conf.parecido_mais} x {conf.parecido_bipado})")
                for falso in todos:
                    if familia(falso) == familia(p["produto"]):
                        continue
                    conf2 = cat.conferir(p["vetores"], falso, m)
                    if conf2 is None:
                        continue
                    r["trocas"] += 1
                    r["trocas_achadas"] += int(conf2.troca)
    print()
    for m, r in resultado.items():
        print(f"margem {m:.2f}: cupom certo {r['cupom_certo']} passagens, {r['avisos_errados']} aviso(s) errado(s); etiqueta trocada {r['trocas_achadas']}/{r['trocas']} achadas ({100 * r['trocas_achadas'] / max(1, r['trocas']):.0f}%)")
        for e in r["erros"][:5]:
            print(f"     erro: {e}")
    (PAINEL / "avaliacao-produto.json").write_text(json.dumps({"modelo": "DINOv2 small + FAISS", "cache": cache.name, "margens": {str(m): {k: v for k, v in r.items()} for m, r in resultado.items()}}, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
