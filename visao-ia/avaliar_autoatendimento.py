"""Avaliação geral do autoatendimento, compra a compra, SEM nenhum ajuste por
vídeo (mesma instalação do terminal e mesmos parâmetros para todas).

Para cada compra com gabarito (passagens_reais em compras.yaml):
  1. passagens: quantas das reais a câmera achou e quantas achou a mais;
  2. cupom completo (todos os produtos registrados na hora em que passaram):
     o certo é NENHUM aviso;
  3. "tira um": para cada produto, o cupom sem ele. O certo é UM aviso de
     "passou sem registrar" exatamente na passagem desse produto.
O vídeo não mostra o bip: quem diferencia um registro certo de um fake-scan é
o PDV. Por isso o teste troca o cupom e mantém o vídeo.

Uso (de visao-ia/): PYTHONPATH="src;." .venv/Scripts/python.exe avaliar_autoatendimento.py [--sem-maos] [--sem-balanca] [--cache pasta]
Grava o resultado em public/bonanza/autoatendimento/avaliacao.json.
"""

from __future__ import annotations

import json

import yaml

from aip_visao.autoatendimento.comparador import Bip, Comparador, Passagem
import sys

from aip_visao.autoatendimento.visao import Visao, carregar_deteccoes, carregar_maos
from aip_visao.prevencao.comportamento import ClienteIaImagem
from processar_autoatendimento import CACHE as CACHE_PADRAO, CONFIG, ORIGEM, PAINEL, confirmar_juntos, ocupacao_da_camera, terminal_da
from pathlib import Path

# --cache pasta: avalia outro detector (ex.: casos/varejo-rapido); as mãos vêm sempre de casos/varejo
CACHE = Path(sys.argv[sys.argv.index("--cache") + 1]) if "--cache" in sys.argv else CACHE_PADRAO

FOLGA_S = 1.5


def sobrepoe(a_ini, a_fim, b_ini, b_fim, folga=FOLGA_S):
    return a_ini - folga <= b_fim and b_ini - folga <= a_fim


def main() -> None:
    regras = yaml.safe_load((CONFIG / "regras.yaml").read_text(encoding="utf-8"))
    terminal = yaml.safe_load((CONFIG / "terminal.yaml").read_text(encoding="utf-8"))
    compras = yaml.safe_load((CONFIG / "compras.yaml").read_text(encoding="utf-8"))["compras"]
    compras = [c for c in compras if c.get("tipo") != "operador"]  # caixa com operador tem seção própria
    visao = Visao(terminal.get("deteccao") or {})
    principal = regras["ajustes"].get("camera_principal", "sacola")
    ia = ClienteIaImagem({"modelo": "qwen/qwen3.8-27b", "max_tokens": 60, "tamanho_max_imagem": 320})
    saida = []
    for c in compras:
        reais = c.get("passagens_reais") or []
        if not reais or principal not in c["cameras"]:
            continue
        if not (CACHE / f"{c['cameras'][principal]}.det.json").exists():
            print(f"{c['id']}: detecção ainda não feita, pulando")
            continue
        terminal = terminal_da(c)
        visao = Visao(terminal.get("deteccao") or {})
        zona = terminal["cameras"][principal]["zonas"]["leitor"]
        maos = None if "--sem-maos" in sys.argv else carregar_maos(CACHE_PADRAO / f"{c['cameras'][principal]}.maos.json")
        ocup = None if "--sem-balanca" in sys.argv else ocupacao_da_camera(terminal, principal, c["cameras"][principal])
        pcs = visao.passagens(carregar_deteccoes(CACHE / f"{c['cameras'][principal]}.det.json"), zona, principal, maos=maos, ocupacao=ocup)
        passagens = lambda: [Passagem(p.ini, p.fim, p.itens, p.t_max, {principal: p}) for p in pcs]
        achadas = [r for r in reais if any(sobrepoe(r[0], r[1], p.ini, p.fim) for p in pcs)]
        a_mais = [p for p in pcs if not any(sobrepoe(r[0], r[1], p.ini, p.fim) for r in reais)]
        # cupom completo: cada produto registrado no fim da sua passagem
        completo = [Bip(r[1] - 0.2, r[2], float(r[3]), 1.0) for r in reais]
        # (para "tira um" das latas, conta a passagem de 2 itens como um produto só)
        pag = max(r[1] for r in reais) + 4
        videos = {principal: ORIGEM / f"{c['cameras'][principal]}.mp4"}
        cache_ia: dict = {}

        def conf(p):
            k = round(p.ini, 2)
            if k not in cache_ia:
                cache_ia[k] = confirmar_juntos(ia, videos, p)
                print(f"    IA confere 'dois juntos' em {p.ini:.1f}s: {cache_ia[k]}")
            return cache_ia[k]
        avisos_completo = Comparador(regras).comparar(passagens(), completo, pag, confirmar_juntos=conf)
        # tira um
        tira_um = []
        for i, r in enumerate(reais):
            bips = [b for j, b in enumerate(completo) if j != i]
            todas = Comparador(regras).comparar(passagens(), bips, pag, confirmar_juntos=conf)
            divs = [d for d in todas if d.tipo == "ITEM_SEM_BIP"]
            extras_juntos = [d for d in todas if d.tipo != "ITEM_SEM_BIP"]
            certo = [d for d in divs if sobrepoe(r[0], r[1], *d.detalhes["passagem"])]
            tira_um.append({"produto": r[2], "t": r[0], "achou": bool(certo), "avisos_errados": len(divs) - len(certo) + len(extras_juntos)})
        res = {
            "compra": c["id"], "terminal": c["terminal"], "video": c["cameras"][principal],
            "passagens_reais": len(reais), "passagens_achadas": len(achadas), "passagens_a_mais": len(a_mais),
            "perdidas": [r[2] for r in reais if r not in achadas],
            "avisos_com_cupom_completo": [f"{d.tipo} {d.t:.1f}s" for d in avisos_completo],
            "tira_um": tira_um,
        }
        saida.append(res)
        ok = sum(x["achou"] for x in tira_um)
        err = sum(x["avisos_errados"] for x in tira_um)
        print(f"{c['id']} ({c['cameras'][principal]}): passagens {len(achadas)}/{len(reais)} (+{len(a_mais)} a mais; perdidas: {res['perdidas']}); "
              f"cupom completo: {len(avisos_completo)} aviso(s) {res['avisos_com_cupom_completo']}; tira um: {ok}/{len(tira_um)} achados, {err} aviso(s) errado(s)")
    tot = {
        "produtos": sum(len(r["tira_um"]) for r in saida),
        "achados": sum(x["achou"] for r in saida for x in r["tira_um"]),
        "avisos_errados": sum(x["avisos_errados"] for r in saida for x in r["tira_um"]),
        "avisos_com_cupom_completo": sum(len(r["avisos_com_cupom_completo"]) for r in saida),
        "compras": len(saida),
    }
    print(f"TOTAL: {tot}")
    (PAINEL / ("avaliacao.json" if CACHE == CACHE_PADRAO else f"avaliacao-{CACHE.name}.json")).write_text(json.dumps({"compras": saida, "total": tot}, ensure_ascii=False), encoding="utf-8")


if __name__ == "__main__":
    main()
