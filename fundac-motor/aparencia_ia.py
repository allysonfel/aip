"""Aparência pelo SigLIP 2 (Google; código Apache 2.0, pesos CC BY 4.0), uma vez por pessoa, fora do laço de vídeo.
- vetor de 768 números (média das melhores fotos) para "buscar parecidas";
- cor de cima (frases "parte de cima X e calça Y" no corpo inteiro), cor da calça em grupos (recorte da canela; "não visível" quando não dá para ver bem) e chapéu/boné,
  por comparação com frases fixas calculadas antes (textos_siglip.npz). Mochila/bolsa continua com o detector.
Sem rosto, sem nome, sem identificar ninguém: só roupa e acessórios."""
import os
import numpy as np
import cv2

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

    def analisar(self, crops: list, info: list, a: dict) -> dict:
        """Completa o dicionário da análise (aparencia.analisar) com vetor, cores e chapéu/boné.
        crops: as melhores fotos (a 1ª é a melhor); info: (pernas à vista, altura em px) de cada foto."""
        # calça: só as fotos com as pernas à vista, recorte da canela (abaixo da barra de casaco e jaqueta)
        com_pernas = [k for k, (bv, _) in enumerate(info) if bv and k < len(crops)]
        pernas = [_recorte(crops[k], *CALCA_RECORTE) for k in com_pernas]
        vs = self.visao.vetores(list(crops) + pernas)
        v = vs[:len(crops)].mean(0)
        v = v / max(1e-6, float(np.linalg.norm(v)))
        a["vetor"] = v.astype(np.float32)
        # cor de cima: frases "parte de cima X e calça Y" (11 x 11) no corpo inteiro
        lg = self._lg(v, "par").reshape(11, 11)
        m = lg.max()
        cima = np.log(np.exp(lg - m).sum(1)) + m
        a["cor_cima"], a["cor_cima_2"], a["cor_cima_conf"] = self._duas(cima)
        a["cor_baixo"], a["cor_baixo_2"], a["cor_baixo_conf"] = self._calca(crops, info, com_pernas, vs[len(crops):])
        ch = float(self._lg(v, "chapeu").max() - self._lg(v, "sem_chapeu").max())
        a["chapeu_bone"] = "sim" if ch > LIMIAR_CHAPEU_SIM else ("não" if ch < LIMIAR_CHAPEU_NAO else NAO_VISIVEL)
        return a

    def _calca(self, crops: list, info: list, com_pernas: list, vp: np.ndarray) -> tuple[str, str | None, float]:
        """Cor da calça em grupos (escura, clara, azul, marrom/bege ou a cor, quando dá para ver bem).
        "não visível" quando as pernas não aparecem, a pessoa está pequena ou com pouca luz, o casaco cobre ou há dúvida."""
        nv = (NAO_VISIVEL, None, 0.0)
        if not com_pernas:
            return nv
        if float(np.median([info[k][1] for k in com_pernas])) < CALCA_ALTURA_MIN:
            return nv
        if float(np.mean([cv2.cvtColor(crops[k], cv2.COLOR_BGR2GRAY).mean() for k in com_pernas])) < CALCA_LUZ_MIN:
            return nv
        g = self.T["calca_grupo"]
        n = len(GRUPOS_CALCA)
        por_foto, casaco = [], []
        for x in vp:
            l = self._lg(x, "calca")
            gl = np.array([np.log(np.exp(l[g == i]).mean()) for i in range(n)])
            por_foto.append(gl)
            casaco.append(float(self._lg(x, "casaco_pernas").max() - gl.max()))
        if float(np.mean(casaco)) > CALCA_CASACO:
            return nv
        L = np.mean(por_foto, 0) + VIES_CALCA
        o = np.argsort(-L)
        margem = float(L[o[0]] - L[o[1]])
        if margem < CALCA_MARGEM:
            return nv
        p = np.exp(L - L.max()); p /= p.sum()
        return GRUPOS_CALCA[int(o[0])], (GRUPOS_CALCA[int(o[1])] if margem < 1.0 else None), round(float(p[o[0]]), 3)


def _recorte(im: np.ndarray, y0: float, y1: float, x0: float, x1: float) -> np.ndarray:
    h, w = im.shape[:2]
    a, b = int(y0 * h), int(x0 * w)
    return im[a:max(a + 1, int(y1 * h)), b:max(b + 1, int(x1 * w))]


# calibrado nos trechos de desenvolvimento (MEVA 09/03): entre os dois fica "não visível"
LIMIAR_CHAPEU_SIM, LIMIAR_CHAPEU_NAO = -1.2, -2.0
# calça (calibrado só no desenvolvimento: MEVA 09/03 e entardecer de 16/05 20h50)
GRUPOS_CALCA = ['escura', 'clara', 'azul', 'marrom/bege', 'vermelho', 'verde', 'amarelo', 'rosa', 'roxo', 'laranja']
VIES_CALCA = np.array([0.0, 0.5, 0.5, 0.0, -3.0, -3.0, -3.0, -3.0, -3.0, -3.0])
CALCA_RECORTE = (0.70, 0.97, 0.20, 0.80)  # canela: linhas 70-97% e colunas 20-80% da foto
CALCA_ALTURA_MIN = 60    # px da pessoa no quadro de análise; menor que isso a calça fica "não visível"
CALCA_LUZ_MIN = 40       # brilho médio da foto (0-255); menos que isso é pouca luz
CALCA_CASACO = 1.5       # o recorte parece mais casaco/saia/vestido do que calça
CALCA_MARGEM = 0.5       # diferença mínima entre o 1º e o 2º grupo para decidir
