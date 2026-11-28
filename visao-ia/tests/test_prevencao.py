"""Testes da prevenção de perdas (sem modelos: postura desligada ou falsa).

Rodar de visao-ia/:  PYTHONPATH=src .venv/Scripts/python.exe -m unittest tests.test_prevencao -v
"""

from __future__ import annotations

import unittest

import numpy as np

from aip_visao.prevencao.comportamento import ResultadoPostura
from aip_visao.prevencao.loja import PrevencaoLoja
from aip_visao.prevencao.motor_regras import MotorRegras, _resolver_variaveis
from aip_visao.prevencao.postura import PONTOS, AvaliadorPadroes, Pose
from aip_visao.prevencao.sessoes import Sessoes, ZonaLoja

# Loja de mentira, em faixas verticais: alto valor | caixa | saída | restrita
ZONAS = [
    ZonaLoja("av", "Bebidas", "ALTO_VALOR", [(0.0, 0.0), (0.25, 0.0), (0.25, 1.0), (0.0, 1.0)]),
    ZonaLoja("cx", "Caixa 1", "CAIXA", [(0.25, 0.0), (0.5, 0.0), (0.5, 1.0), (0.25, 1.0)]),
    ZonaLoja("sd", "Saída", "SAIDA", [(0.5, 0.0), (0.75, 0.0), (0.75, 1.0), (0.5, 1.0)]),
    ZonaLoja("rs", "Estoque", "RESTRITA", [(0.75, 0.0), (1.0, 0.0), (1.0, 1.0), (0.75, 1.0)]),
]
CAIXA_PX = (0.0, 0.0, 10.0, 10.0)


def andar(loja: PrevencaoLoja, pid: int, xs: list[float], t0: float = 0.0, passo: float = 0.2) -> tuple[list, float]:
    """Pessoa `pid` passa pelos x dados (uma amostra a cada `passo` s)."""
    alertas, t = [], t0
    for x in xs:
        alertas += loja.processar(t, None, {pid: ((x, 0.5), CAIXA_PX)})
        t += passo
    return alertas, t


def ficar(x: float, segundos: float, passo: float = 0.2) -> list[float]:
    return [x] * int(segundos / passo)


class TestMotorRegras(unittest.TestCase):
    def test_operadores_e_colchete(self):
        m = MotorRegras([{"id": "r", "gatilho": {"evento": "entrada_zona", "tipo_zona": "ALTO_VALOR"},
                          "condicoes": [{"campo": "visitas_por_zona[zona_id]", "op": "maior_igual", "valor": 4}],
                          "acoes": [{"tipo": "alerta", "params": {"tipo_alerta": "X"}}]}])
        self.assertEqual(m.avaliar("entrada_zona", "ALTO_VALOR", {"visitas_por_zona": {"z": 3}, "zona_id": "z"}), [])
        self.assertEqual(len(m.avaliar("entrada_zona", "ALTO_VALOR", {"visitas_por_zona": {"z": 4}, "zona_id": "z"})), 1)
        self.assertEqual(m.avaliar("entrada_zona", "CAIXA", {"visitas_por_zona": {"z": 9}, "zona_id": "z"}), [])

    def test_variaveis(self):
        self.assertEqual(_resolver_variaveis({"v": "${a:4}"}, {}), {"v": 4})
        self.assertEqual(_resolver_variaveis({"v": "${a:4}"}, {"a": 7}), {"v": 7})


class TestSessoes(unittest.TestCase):
    def test_histerese_nao_duplica_entrada(self):
        s = Sessoes(ZONAS[:1])
        ev = []
        # pé tremendo na borda: dentro, fora por 0,4 s, dentro de novo
        for t, x in enumerate([0.1, 0.1, 0.1, 0.3, 0.3, 0.1, 0.1]):
            ev += s.atualizar(t * 0.2, {1: ((x, 0.5), CAIXA_PX)})
        self.assertEqual([e.tipo for e in ev if e.tipo != "permanencia_zona"], ["entrada_zona"])

    def test_saida_confirmada(self):
        s = Sessoes(ZONAS[:1])
        ev = []
        for t, x in enumerate([0.1, 0.1] + [0.4] * 8):
            ev += s.atualizar(t * 0.2, {1: ((x, 0.5), CAIXA_PX)})
        self.assertEqual([e.tipo for e in ev if e.tipo != "permanencia_zona"], ["entrada_zona", "saida_zona"])


class TestRegrasDaLoja(unittest.TestCase):
    def setUp(self):
        self.loja = PrevencaoLoja(ZONAS, com_postura=False)

    def tipos(self, alertas):
        return [a.tipo for a in alertas]

    def test_saiu_sem_pagar(self):
        al, _ = andar(self.loja, 1, ficar(0.1, 2) + ficar(0.6, 2))
        self.assertEqual(self.tipos(al), ["SAIU_SEM_PAGAR"])
        self.assertEqual(al[0].gravidade, "AVISO")

    def test_passou_no_caixa_nao_alerta(self):
        al, _ = andar(self.loja, 1, ficar(0.1, 2) + ficar(0.4, 2) + ficar(0.6, 2))
        self.assertEqual(self.tipos(al), [])

    def test_saida_sem_ir_ao_alto_valor_nao_alerta(self):
        al, _ = andar(self.loja, 1, ficar(0.6, 2))
        self.assertEqual(self.tipos(al), [])

    def test_saiu_sem_pagar_vira_critico_com_ocultacao(self):
        andar(self.loja, 1, ficar(0.1, 2))
        s = self.loja.sessoes.sessoes[1]
        r = ResultadoPostura(1, "av", 2.0, "suspeito", 0.9, "escondeu", 15, "prateleira_para_cintura")
        al = self.loja._resultado_postura(r)
        self.assertEqual(self.tipos(al), ["OCULTACAO"])
        self.assertTrue(s.marcas.get("ocultacao_suspeita"))
        al, _ = andar(self.loja, 1, ficar(0.6, 2), t0=3.0)
        self.assertEqual([(a.tipo, a.gravidade) for a in al], [("SAIU_SEM_PAGAR", "CRITICO")])

    def test_area_restrita(self):
        al, _ = andar(self.loja, 1, ficar(0.9, 1))
        self.assertEqual([(a.tipo, a.gravidade) for a in al], [("AREA_RESTRITA", "CRITICO")])

    def test_permanencia_uma_vez(self):
        al, _ = andar(self.loja, 1, ficar(0.1, 70))
        self.assertEqual(self.tipos(al), ["PERMANENCIA"])
        self.assertGreater(al[0].detalhes["permanencia_s"], 40)

    def test_visitas_repetidas(self):
        xs = []
        for _ in range(4):
            xs += ficar(0.1, 1) + ficar(0.4, 1.6)
        al, _ = andar(self.loja, 1, xs)
        self.assertEqual(self.tipos(al), ["VISITAS_REPETIDAS"])
        self.assertEqual(al[0].detalhes["visitas"], 4)


class TestPadraoPostura(unittest.TestCase):
    def pose(self, punho_na_cintura: bool) -> Pose:
        p = np.zeros((17, 2))
        p[PONTOS["ombro_esquerdo"]], p[PONTOS["ombro_direito"]] = (40, 40), (60, 40)
        p[PONTOS["quadril_esquerdo"]], p[PONTOS["quadril_direito"]] = (42, 100), (58, 100)
        p[PONTOS["cotovelo_direito"]] = (70, 70)
        p[PONTOS["punho_direito"]] = (55, 98) if punho_na_cintura else (72, 100)
        p[PONTOS["cotovelo_esquerdo"]], p[PONTOS["punho_esquerdo"]] = (38, 70), (37, 100)  # braço solto
        return Pose(p, np.ones(17))

    def test_prateleira_para_cintura(self):
        import yaml
        from aip_visao.prevencao.loja import CONFIG

        padrao = yaml.safe_load((CONFIG / "padroes.yaml").read_text(encoding="utf-8"))["padroes"]["prateleira_para_cintura"]
        av = AvaliadorPadroes()
        r = av.avaliar([self.pose(True)] * 6 + [self.pose(False)] * 9, padrao)
        self.assertTrue(r.bateu)
        self.assertIn("direito", r.descricao)
        self.assertFalse(av.avaliar([self.pose(False)] * 15, padrao).bateu)
        self.assertFalse(av.avaliar([self.pose(True)] * 4 + [self.pose(False)] * 11, padrao).bateu)


if __name__ == "__main__":
    unittest.main()
