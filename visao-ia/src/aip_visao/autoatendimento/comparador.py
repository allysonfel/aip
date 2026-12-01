"""O que a câmera viu x o que o PDV registrou, no autoatendimento.

Modelo Everseen (Evercheck / "Missed Scan Detection" do Walmart):
  1. as câmeras de cima do terminal acompanham cada produto;
  2. cada passagem pelo leitor é casada com os bips do PDV pelo tempo;
  3. o que passou e não entrou no cupom vira DIVERGÊNCIA e a tela do cliente
     pede para corrigir na hora (o "empurrão");
  4. se o cliente corrige, o caso fecha sozinho; se ele vai pagar sem
     corrigir, o FISCAL recebe o alerta.
Os 4 tipos são os cenários que a Intel encenou (intel-retail/loss-prevention):
Fake-Scan, Multi-Product, Hidden Items, Items-in-Basket.

Este módulo não lê vídeo nem modelo: recebe o que a visão extraiu e o cupom.
"""

from __future__ import annotations

import unicodedata
from dataclasses import dataclass, field


@dataclass
class PassagemCamera:
    """Produto em movimento sobre o leitor, visto por UMA câmera."""

    camera: str
    ini: float
    fim: float
    itens: int  # produtos distintos em movimento ao mesmo tempo (2+ = juntos)
    t_max: float  # instante com mais produtos
    caixa: list[float] | None = None  # 0-1 na imagem dessa câmera


@dataclass
class Passagem:
    """Passagem confirmada pelas duas câmeras."""

    ini: float
    fim: float
    itens: int
    t_max: float
    vistas: dict[str, PassagemCamera]
    bips: list["Bip"] = field(default_factory=list)


@dataclass
class Bip:
    t: float
    produto: str
    qtd: float
    preco: float

    @property
    def unidades(self) -> int:
        return int(round(self.qtd)) if abs(self.qtd - round(self.qtd)) < 1e-6 and self.qtd >= 1 else 1


@dataclass
class ItemParado:
    camera: str
    ini: float
    fim: float
    caixa: list[float]


@dataclass
class Divergencia:
    id: str
    tipo: str  # ITEM_SEM_BIP | ITENS_JUNTOS | ITEM_FORA_DO_FLUXO | ITEM_NO_CESTO
    t: float  # quando a câmera viu
    t_tela: float  # quando a tela do cliente avisou
    camera: str
    caixa: list[float] | None
    produto_visto: str = ""  # o que a câmera viu (IA de imagem) ou o produto do bip
    status: str = "pendente"  # corrigida_pelo_cliente | fiscal
    t_resolucao: float | None = None
    bip_resolucao: Bip | None = None
    t_fiscal: float | None = None
    detalhes: dict = field(default_factory=dict)


def _norm(s: str) -> set[str]:
    s = unicodedata.normalize("NFKD", s.lower()).encode("ascii", "ignore").decode()
    return {p for p in "".join(c if c.isalnum() else " " for c in s).split() if len(p) >= 4}


def mesmo_produto(a: str, b: str) -> bool:
    """Casamento simples por palavra (chocolate x Chocolate ao leite 87 g)."""
    return bool(_norm(a) & _norm(b))


def fundir_passagens(cam_a: list[PassagemCamera], cam_b: list[PassagemCamera], tolerancia_s: float) -> list[Passagem]:
    """Só vale a passagem que as DUAS câmeras viram (consenso). Produtos juntos:
    o menor número que as duas contaram (as duas precisam ver os 2 itens)."""
    saida: list[Passagem] = []
    usados: set[int] = set()
    for a in cam_a:
        for j, b in enumerate(cam_b):
            if j in usados:
                continue
            if a.ini - tolerancia_s <= b.fim and b.ini - tolerancia_s <= a.fim:
                usados.add(j)
                itens = min(a.itens, b.itens)
                t_max = a.t_max if a.itens >= b.itens else b.t_max
                saida.append(Passagem(min(a.ini, b.ini), max(a.fim, b.fim), itens, t_max, {a.camera: a, b.camera: b}))
                break
    return sorted(saida, key=lambda p: p.ini)


class Comparador:
    def __init__(self, cfg: dict) -> None:
        aj = cfg.get("ajustes") or {}
        self.antes = float(aj.get("bip_antes_s", 1.5))
        self.depois = float(aj.get("bip_depois_s", 2.5))
        self.prazo = float(aj.get("prazo_correcao_s", 30))
        div = cfg.get("divergencias") or {}
        self.limite_parado = float((div.get("ITEM_FORA_DO_FLUXO") or {}).get("limite_s", 15))
        self.limite_cesto = float((div.get("ITEM_NO_CESTO") or {}).get("limite_ocupacao", 8))
        self._n = 0

    def _id(self) -> str:
        self._n += 1
        return f"D{self._n:02d}"

    def comparar(
        self,
        passagens: list[Passagem],
        bips: list[Bip],
        pagamento_t: float,
        parados: list[ItemParado] | None = None,
        cesto: dict | None = None,
        cesto_camera: str = "cesto",
        identificar=None,
        confirmar_juntos=None,
        conferir_produto=None,
    ) -> list[Divergencia]:
        """`cesto`: {tem_produto, descricao, caixa, t_vazio} medido no Pagar. `identificar(passagem)` (opcional)
        devolve o nome do produto visto (IA de imagem) para a passagem.
        `confirmar_juntos(passagem)` (opcional): a IA de imagem confirma se são
        mesmo 2+ produtos; False descarta o aviso (ex.: reflexo no vidro).
        `conferir_produto(passagem, bip)` (opcional): compara o recorte do produto
        com o catálogo (produto.py) e devolve uma Conferencia ou None; troca=True
        vira PRODUTO_DIFERENTE (etiqueta trocada, produto caro pesado como barato)."""
        bips = sorted(bips, key=lambda b: b.t)
        livres = list(range(len(bips)))
        divs: list[Divergencia] = []

        # 1) Passagens x bips (cada bip casa com uma passagem só, a mais próxima)
        for p in passagens:
            janela = [i for i in livres if p.ini - self.antes <= bips[i].t <= p.fim + self.depois]
            janela.sort(key=lambda i: abs(bips[i].t - p.fim))
            unidades = 0
            for i in janela:
                if unidades >= p.itens:
                    break
                p.bips.append(bips[i])
                unidades += bips[i].unidades
                livres.remove(i)
            cam, vista = self._melhor_vista(p)
            if not p.bips:
                nome = identificar(p) if identificar else ""
                divs.append(Divergencia(self._id(), "ITEM_SEM_BIP", round(p.fim, 2), round(p.fim + 0.5, 2), cam, vista.caixa, nome, detalhes={"passagem": [round(p.ini, 2), round(p.fim, 2)], "t_camera": round(vista.t_max, 2)}))
            elif unidades < p.itens and (confirmar_juntos is None or confirmar_juntos(p) is not False):
                nome = p.bips[0].produto
                divs.append(Divergencia(self._id(), "ITENS_JUNTOS", round(p.t_max, 2), round(p.fim + 0.5, 2), cam, vista.caixa, nome, detalhes={"vistos": p.itens, "registrados": unidades, "passagem": [round(p.ini, 2), round(p.fim, 2)], "t_camera": round(vista.t_max, 2)}))
            elif conferir_produto is not None and len(p.bips) == 1 and p.itens == 1:
                conf = conferir_produto(p, p.bips[0])
                if conf is not None and conf.troca:
                    divs.append(Divergencia(self._id(), "PRODUTO_DIFERENTE", round(vista.t_max, 2), round(p.bips[0].t + 0.5, 2), cam, vista.caixa, conf.mais_parecido, detalhes={
                        "registrado": conf.produto_bipado, "parecido_registrado": conf.parecido_bipado, "parecido_visto": conf.parecido_mais,
                        "passagem": [round(p.ini, 2), round(p.fim, 2)], "t_camera": round(vista.t_max, 2)}))

        # 2) Produto deixado fora do fluxo (parado ao lado do leitor)
        inicio_compra = bips[0].t if bips else 0.0
        for it in parados or []:
            # já estava ali antes do primeiro produto: é da bancada, não da compra
            if it.ini <= inicio_compra:
                continue
            if it.fim - it.ini >= self.limite_parado and it.ini + self.limite_parado < pagamento_t:
                d = Divergencia(self._id(), "ITEM_FORA_DO_FLUXO", round(it.ini, 2), round(it.ini + self.limite_parado, 2), it.camera, it.caixa, detalhes={"parado_s": round(it.fim - it.ini, 1), "saiu_t": round(it.fim, 2)})
                # resolve: o item sai dali, passa no leitor e um bip acontece logo depois
                p = next((p for p in passagens if it.fim - 1 <= p.ini <= it.fim + 10 and p.bips), None)
                if p:
                    d.status, d.t_resolucao, d.bip_resolucao = "corrigida_pelo_cliente", p.bips[0].t, p.bips[0]
                    d.produto_visto = p.bips[0].produto
                divs.append(d)

        # 3) Produto no cesto na hora de pagar (estado medido pela IA de imagem
        #    no instante do Pagar e, se houver produto, a cada poucos segundos)
        if cesto and cesto.get("tem_produto"):
            d = Divergencia(self._id(), "ITEM_NO_CESTO", round(pagamento_t, 2), round(pagamento_t + 0.3, 2), cesto_camera, cesto.get("caixa"), cesto.get("descricao", ""), detalhes={"visto_pela_ia": cesto.get("descricao", "")})
            vazio = cesto.get("t_vazio")
            if vazio is not None:
                d.detalhes["cesto_vazio_t"] = round(vazio, 2)
                bip = next((b for b in bips if b.t >= pagamento_t and vazio - 4 <= b.t <= vazio + 10), None)
                if bip:
                    d.status, d.t_resolucao, d.bip_resolucao, d.produto_visto = "corrigida_pelo_cliente", bip.t, bip, bip.produto
            divs.append(d)

        # 4) Correção pelo cliente nos casos de leitor: bip do mesmo produto depois do aviso
        #    (na troca: o produto que a câmera viu é registrado do jeito certo)
        for d in divs:
            if d.tipo in ("ITEM_SEM_BIP", "ITENS_JUNTOS", "PRODUTO_DIFERENTE") and d.produto_visto:
                prazo_fim = (pagamento_t if d.t_tela < pagamento_t else d.t_tela) + self.prazo
                for i in list(livres):
                    b = bips[i]
                    if d.t_tela <= b.t <= prazo_fim and mesmo_produto(b.produto, d.produto_visto):
                        d.status, d.t_resolucao, d.bip_resolucao = "corrigida_pelo_cliente", b.t, b
                        livres.remove(i)
                        break

        # 5) O que sobrou vai para o fiscal: na hora de pagar (Everseen alerta
        #    quando o pagamento começa) ou, se o aviso veio depois, ao fim do prazo.
        for d in divs:
            if d.status == "pendente":
                d.status = "fiscal"
                d.t_fiscal = round(pagamento_t if d.t_tela < pagamento_t else d.t_tela + self.prazo, 2)
        return sorted(divs, key=lambda d: d.t)

    @staticmethod
    def _melhor_vista(p: Passagem) -> tuple[str, PassagemCamera]:
        cam = max(p.vistas, key=lambda c: (p.vistas[c].itens, c == "sacola"))
        return cam, p.vistas[cam]
