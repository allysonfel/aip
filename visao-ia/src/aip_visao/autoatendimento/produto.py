"""O produto que passou no leitor é o mesmo que foi bipado? (troca de etiqueta)

Modelo das empresas consolidadas (Everseen, Scandit, GK Vision, NVIDIA
few-shot) e do artigo IBM WACV 2011: cada produto do catálogo tem algumas
"impressões" visuais (vetores do DINOv2, Apache 2.0); na hora da compra, o
recorte do produto que passou no leitor é comparado com as impressões do
produto que o PDV registrou.

Sem treino por produto: produto novo entra no catálogo com poucas fotos (no
piloto, as fotos do cadastro do Bonanza ou as primeiras passagens dele no
próprio terminal). A busca usa FAISS (produto interno de vetores
normalizados = semelhança de cosseno).

Regra: só aponta troca quando OUTRO produto do catálogo é claramente mais
parecido com o que a câmera viu do que o produto bipado (diferença maior que
`margem`). Produtos da mesma família (ex.: maçã gala x maçã red, vendidas
pela balança) não contam como troca.
"""

from __future__ import annotations

import unicodedata
from dataclasses import dataclass

import cv2
import faiss
import numpy as np
import torch
from PIL import Image
from transformers import AutoImageProcessor, AutoModel

MODELO = "facebook/dinov2-small"


def familia(produto: str) -> str:
    """Produtos de balança com o mesmo nome base são a mesma família
    ("Maçã gala (kg)" e "Maçã red (kg)" -> "maca")."""
    s = unicodedata.normalize("NFKD", produto.lower()).encode("ascii", "ignore").decode()
    return s.split()[0] if "(kg)" in s else s


class Impressoes:
    """Vetor visual (DINOv2) de um recorte BGR."""

    def __init__(self, modelo: str = MODELO) -> None:
        torch.set_num_threads(max(1, torch.get_num_threads()))
        self.proc = AutoImageProcessor.from_pretrained(modelo)
        self.rede = AutoModel.from_pretrained(modelo).eval()

    @torch.inference_mode()
    def vetores(self, recortes: list[np.ndarray]) -> np.ndarray:
        imgs = [Image.fromarray(cv2.cvtColor(r, cv2.COLOR_BGR2RGB)) for r in recortes]
        out = self.rede(**self.proc(images=imgs, return_tensors="pt"))
        # CLS + média dos pedaços: o CLS resume a forma, a média pesa cor e embalagem
        v = torch.cat([out.last_hidden_state[:, 0], out.last_hidden_state[:, 1:].mean(1)], dim=1).numpy().astype("float32")
        faiss.normalize_L2(v)
        return v


@dataclass
class Conferencia:
    produto_bipado: str
    parecido_bipado: float  # 0 a 1
    mais_parecido: str  # produto do catálogo mais parecido com o que a câmera viu
    parecido_mais: float
    troca: bool


class Catalogo:
    """Impressões de cada produto, indexadas no FAISS."""

    def __init__(self, dimensao: int) -> None:
        self.indice = faiss.IndexFlatIP(dimensao)
        self.produtos: list[str] = []

    def adicionar(self, produto: str, vetores: np.ndarray) -> None:
        self.indice.add(vetores)
        self.produtos += [produto] * len(vetores)

    def conhece(self, produto: str) -> bool:
        return produto in self.produtos

    def conferir(self, vetores: np.ndarray, produto_bipado: str, margem: float) -> Conferencia | None:
        """`vetores`: impressões do produto que passou (1 ou mais recortes).
        Nota de cada produto = melhor semelhança entre qualquer recorte e
        qualquer impressão dele."""
        if not self.conhece(produto_bipado) or self.indice.ntotal == 0:
            return None
        sim, idx = self.indice.search(vetores, self.indice.ntotal)
        nota: dict[str, float] = {}
        for linha_s, linha_i in zip(sim, idx):
            for s, i in zip(linha_s, linha_i):
                if i >= 0:
                    p = self.produtos[i]
                    nota[p] = max(nota.get(p, -1.0), float(s))
        fam = familia(produto_bipado)
        bip = max(v for p, v in nota.items() if familia(p) == fam)
        outros = {p: v for p, v in nota.items() if familia(p) != fam}
        if not outros:
            return Conferencia(produto_bipado, bip, produto_bipado, bip, False)
        melhor = max(outros, key=outros.get)
        return Conferencia(produto_bipado, round(bip, 3), melhor, round(outros[melhor], 3), outros[melhor] - bip > margem)
