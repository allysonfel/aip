"""Aparência pelo SigLIP 2 (Google; código Apache 2.0, pesos CC BY 4.0), uma vez por pessoa, fora do laço de vídeo.
- vetor de 768 números (média das melhores fotos) para "buscar parecidas";
- cor de cima (frases "parte de cima X e calça Y" no corpo inteiro), cor da calça (recorte das pernas) e chapéu/boné,
  por comparação com frases fixas calculadas antes (textos_siglip.npz). Mochila/bolsa continua com o detector.
Sem rosto, sem nome, sem identificar ninguém: só roupa e acessórios."""
import os
import numpy as np

CORES = ['preto', 'branco', 'cinza', 'vermelho', 'laranja', 'amarelo', 'verde', 'azul', 'roxo', 'rosa', 'marrom/bege']
NAO_VISIVEL = "não visível"
DIR = os.path.dirname(os.path.abspath(__file__))


class AparenciaIA:
    def __init__(self, xml: str, textos: str, threads: int = 1) -> None:
        from siglip_ov import Visao
        self.visao = Visao(xml, threads)
        t = np.load(textos)
        self.T = {k: t[k] for k in t.files}
        self.escala, self.vies = float(self.T["escala"][0]), float(self.T["vies"][0])

    def _lg(self, v: np.ndarray, chave: str) -> np.ndarray:
        return v @ self.T[chave].T * self.escala + self.vies

    @staticmethod
    def _duas(lg: np.ndarray) -> tuple[str, str | None, float]:
        o = np.argsort(-lg)
        p = np.exp(lg - lg.max()); p /= p.sum()
        return CORES[int(o[0])], (CORES[int(o[1])] if lg[o[0]] - lg[o[1]] < 1.0 else None), round(float(p[o[0]]), 3)

    def analisar(self, crops: list, baixo_visivel: bool, a: dict) -> dict:
        """Completa o dicionário da análise (aparencia.analisar) com vetor, cores e chapéu/boné.
        crops: as melhores fotos (a 1ª é a melhor)."""
        b = crops[0]
        h, w = b.shape[:2]
        pernas = b[int(0.62 * h):max(int(0.62 * h) + 1, int(0.97 * h)), int(0.1 * w):max(int(0.1 * w) + 1, int(0.9 * w))]
        vs = self.visao.vetores(list(crops) + ([pernas] if baixo_visivel else []))
        vp = vs[len(crops)] if baixo_visivel else None
        v = vs[:len(crops)].mean(0)
        v = v / max(1e-6, float(np.linalg.norm(v)))
        a["vetor"] = v.astype(np.float32)
        # cores: frases "parte de cima X e calça Y" (11 x 11) no corpo inteiro
        lg = self._lg(v, "par").reshape(11, 11)
        m = lg.max()
        cima = np.log(np.exp(lg - m).sum(1)) + m
        a["cor_cima"], a["cor_cima_2"], a["cor_cima_conf"] = self._duas(cima)
        if vp is not None:
            lp = self._lg(vp, "pernas")
            g = self.T["pernas_grupo"]
            baixo = np.array([lp[g == i].max() for i in range(11)])
            a["cor_baixo"], a["cor_baixo_2"], a["cor_baixo_conf"] = self._duas(baixo)
        else:
            a["cor_baixo"], a["cor_baixo_2"], a["cor_baixo_conf"] = NAO_VISIVEL, None, 0.0
        ch = float(self._lg(v, "chapeu").max() - self._lg(v, "sem_chapeu").max())
        a["chapeu_bone"] = "sim" if ch > LIMIAR_CHAPEU_SIM else ("não" if ch < LIMIAR_CHAPEU_NAO else NAO_VISIVEL)
        return a


# calibrado nos trechos de desenvolvimento (MEVA 09/03): entre os dois fica "não visível"
LIMIAR_CHAPEU_SIM, LIMIAR_CHAPEU_NAO = -1.2, -2.0
