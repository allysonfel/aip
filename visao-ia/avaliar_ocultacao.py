"""Mede falso alarme do detector de ocultação: roda postura + IA de imagem em
vídeos SEM furto, com a imagem inteira marcada como alto valor (o pior caso:
todo mundo é analisado o tempo todo). Tudo o que alertar aqui é falso alarme.

Uso: PYTHONPATH=src .venv/Scripts/python.exe avaliar_ocultacao.py uploads/demo/fast-food.mp4 ...
Salva a grade de cada consulta à IA em videos/prevencao/avaliacao/ para conferir.
"""

from __future__ import annotations

import sys
from pathlib import Path

from aip_visao.config import RAIZ
from aip_visao.prevencao.comportamento import montar_grade
from aip_visao.prevencao.loja import PrevencaoLoja
from aip_visao.prevencao.sessoes import ZonaLoja
from processar_prevencao import rastrear, salvar_jpg

SAIDA = RAIZ / "videos" / "prevencao" / "avaliacao"


def main(videos: list[str]) -> None:
    SAIDA.mkdir(parents=True, exist_ok=True)
    total = {"pessoas": 0, "poses": 0, "ia": 0, "alertas": 0, "segundos": 0.0}
    for v in videos:
        caminho = RAIZ / v
        loja = PrevencaoLoja([ZonaLoja("tudo", "Imagem inteira", "ALTO_VALOR", [(0, 0), (1, 0), (1, 1), (0, 1)])])
        pessoas, ultimo = set(), 0.0
        for _, ts, img, ps, _ in rastrear(caminho, 5):
            pessoas |= set(ps)
            ultimo = ts
            loja.processar(ts, img, ps)
        for i, r in enumerate(loja.resultados_postura):
            salvar_jpg(SAIDA / f"{caminho.stem}-{i + 1}-{r.status}.jpg", montar_grade([x.imagem for x in r.evidencias], 320))
        al = [a for a in loja.alertas if a.tipo == "OCULTACAO"]
        print(f"{caminho.name}: {ultimo:.0f}s, {len(pessoas)} pessoas, {loja.postura.poses_calculadas} posturas, {loja.postura.ia.chamadas} consultas à IA, {len(al)} alertas de ocultação")
        for r in loja.resultados_postura:
            print(f"    {r.ts:5.1f}s #{r.pessoa_id} {r.status} {r.confianca:.2f} {r.mensagem[:140]}")
        total["pessoas"] += len(pessoas)
        total["poses"] += loja.postura.poses_calculadas
        total["ia"] += loja.postura.ia.chamadas
        total["alertas"] += len(al)
        total["segundos"] += ultimo
    print(f"TOTAL: {total['segundos'] / 60:.1f} min, {total['pessoas']} pessoas, {total['poses']} posturas, {total['ia']} consultas à IA, {total['alertas']} falsos alarmes")


if __name__ == "__main__":
    main(sys.argv[1:])
