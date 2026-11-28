"""Testes do comparador câmera x PDV (sem vídeo).

Rodar de visao-ia/:  PYTHONPATH=src .venv/Scripts/python.exe -m unittest tests.test_autoatendimento -v
"""

from __future__ import annotations

import unittest

from aip_visao.autoatendimento.comparador import Bip, Comparador, ItemParado, PassagemCamera, fundir_passagens, mesmo_produto

CFG = {"ajustes": {"bip_antes_s": 1.5, "bip_depois_s": 2.5, "prazo_correcao_s": 30}, "divergencias": {"ITEM_FORA_DO_FLUXO": {"limite_s": 15}, "ITEM_NO_CESTO": {"limite_ocupacao": 8}}}


def pc(cam, ini, fim, itens=1):
    return PassagemCamera(cam, ini, fim, itens, (ini + fim) / 2, [0.1, 0.1, 0.2, 0.2])


def passagens(*itens):
    """Passagens confirmadas: (ini, fim, itens) vistas pelas duas câmeras."""
    a = [pc("leitor", i, f, n) for i, f, n in itens]
    b = [pc("sacola", i, f, n) for i, f, n in itens]
    return fundir_passagens(a, b, 1.5)


class TestFusao(unittest.TestCase):
    def test_so_vale_o_que_as_duas_veem(self):
        a = [pc("leitor", 5, 6), pc("leitor", 41.7, 42.3), pc("leitor", 15.8, 16.4, 2), pc("leitor", 68, 73, 2)]
        b = [pc("sacola", 4.7, 6), pc("sacola", 16, 16.4, 2), pc("sacola", 67.7, 73, 1)]
        f = fundir_passagens(a, b, 1.5)
        self.assertEqual([(round(p.ini, 1), p.itens) for p in f], [(4.7, 1), (15.8, 2), (67.7, 1)])


class TestComparador(unittest.TestCase):
    def comparar(self, ps, bips, pag=100.0, **kw):
        return Comparador(CFG).comparar(ps, bips, pag, **kw)

    def test_tudo_registrado_sem_divergencia(self):
        ps = passagens((5, 6, 1), (20, 21, 1))
        self.assertEqual(self.comparar(ps, [Bip(5.5, "Pão", 1, 8), Bip(21.3, "Leite", 1, 5)]), [])

    def test_item_sem_bip_vai_ao_fiscal_no_pagamento(self):
        ps = passagens((5, 6, 1), (34.6, 37, 1))
        d = self.comparar(ps, [Bip(5.5, "Pão", 1, 8)], identificar=lambda p: "pacote de chocolate")
        self.assertEqual([(x.tipo, x.status, x.t_fiscal) for x in d], [("ITEM_SEM_BIP", "fiscal", 100.0)])
        self.assertEqual(d[0].produto_visto, "pacote de chocolate")

    def test_item_sem_bip_corrigido_quando_registra_o_mesmo_produto(self):
        ps = passagens((34.6, 37, 1), (50, 51, 1))
        bips = [Bip(50.5, "Leite", 1, 5), Bip(55, "Chocolate ao leite 87 g", 1, 8.99)]
        d = self.comparar(ps, bips, identificar=lambda p: "pacote amarelo de chocolate")
        self.assertEqual([(x.tipo, x.status, x.t_resolucao) for x in d], [("ITEM_SEM_BIP", "corrigida_pelo_cliente", 55)])

    def test_bip_de_outro_produto_nao_corrige(self):
        ps = passagens((34.6, 37, 1))
        d = self.comparar(ps, [Bip(80, "Azeite", 1, 39.9)], identificar=lambda p: "chocolate")
        self.assertEqual(d[0].status, "fiscal")

    def test_dois_juntos_um_bip(self):
        ps = passagens((15.8, 16.4, 2))
        d = self.comparar(ps, [Bip(16.5, "Milho em conserva", 1, 6.99)])
        self.assertEqual([(x.tipo, x.detalhes["vistos"], x.detalhes["registrados"], x.status) for x in d], [("ITENS_JUNTOS", 2, 1, "fiscal")])

    def test_dois_juntos_dois_bips_ok(self):
        ps = passagens((15.8, 16.4, 2))
        self.assertEqual(self.comparar(ps, [Bip(16.5, "Milho", 2, 6.99)]), [])

    def test_quilo_conta_como_uma_unidade(self):
        self.assertEqual(Bip(1, "Banana (kg)", 1.12, 7.49).unidades, 1)
        self.assertEqual(Bip(1, "Lata", 2, 6.99).unidades, 2)

    def test_fora_do_fluxo_corrigido(self):
        ps = passagens((102.3, 103.7, 1))
        it = ItemParado("cesto", 46.7, 98.3, [0.3, 0.7, 0.4, 0.9])
        d = self.comparar(ps, [Bip(5.4, "Pão", 1, 8.49), Bip(103.4, "Vodca 1 L", 1, 69.9)], pag=107.5, parados=[it])
        self.assertEqual([(x.tipo, x.t_tela, x.status, x.t_resolucao) for x in d], [("ITEM_FORA_DO_FLUXO", 61.7, "corrigida_pelo_cliente", 103.4)])

    def test_fora_do_fluxo_curto_nao_conta(self):
        it = ItemParado("cesto", 40, 50, [0, 0, 1, 1])
        self.assertEqual(self.comparar([], [], parados=[it]), [])

    def test_cesto_com_item_no_pagamento_e_corrigido(self):
        cesto = {"tem_produto": True, "descricao": "bananas", "t_vazio": 82.0}
        d = self.comparar([], [Bip(10, "Pão", 1, 8), Bip(86, "Banana prata (kg)", 1.12, 7.49)], pag=77, cesto=cesto)
        self.assertEqual([(x.tipo, x.status, x.t_resolucao) for x in d], [("ITEM_NO_CESTO", "corrigida_pelo_cliente", 86)])

    def test_cesto_vazio_no_pagamento(self):
        self.assertEqual(self.comparar([], [], pag=77, cesto={"tem_produto": False}), [])

    def test_cesto_nao_esvazia_vai_ao_fiscal(self):
        d = self.comparar([], [], pag=77, cesto={"tem_produto": True, "descricao": "bananas", "t_vazio": None})
        self.assertEqual([(x.tipo, x.status, x.t_fiscal) for x in d], [("ITEM_NO_CESTO", "fiscal", 107.3)])

    def test_objeto_da_bancada_nao_conta(self):
        it = ItemParado("cesto", 0.0, 68.7, [0, 0, 1, 1])
        self.assertEqual(self.comparar([], [Bip(10, "Azeite", 1, 39.9)], pag=77, parados=[it]), [])

    def test_mesmo_produto(self):
        self.assertTrue(mesmo_produto("Chocolate ao leite 87 g", "pacote amarelo de chocolate"))
        self.assertFalse(mesmo_produto("Azeite extra virgem", "chocolate"))


if __name__ == "__main__":
    unittest.main()
