/*
 * Dados e cálculo da cena do checkout (sem React): projeção isométrica, rotas
 * dos produtos e o que cada situação mostra a cada instante.
 * Tudo é simulação ilustrativa.
 */

export type V3 = [number, number, number];
export type Tipo = "leite" | "cafe" | "choco";
export type Modo = "auto" | "operador";

/** Projeção isométrica (mesma das cenas da AIP): faces visíveis +y (esquerda) e +x (direita). */
export const p = (x: number, y: number, z = 0): [number, number] => [Math.round((x - y) * 0.866 * 100) / 100, Math.round(((x + y) * 0.5 - z) * 100) / 100];
export const pts = (l: V3[]) => l.map((v) => p(v[0], v[1], v[2]).join(",")).join(" ");

export const PRODUTO: Record<Tipo, { nome: string; preco: number; w: number; d: number; h: number }> = {
  leite: { nome: "Leite 1 L", preco: 5, w: 2.9, d: 2.9, h: 5.6 },
  cafe: { nome: "Café 500 g", preco: 19, w: 4.2, d: 2.2, h: 4.8 },
  choco: { nome: "Chocolate", preco: 8, w: 5.4, d: 2.4, h: 1.3 },
};

/* ---------- pontos fixos da cena ---------- */

const CARRINHO: [number, number][] = [
  [-13.4, 16.6],
  [-9.6, 16.8],
  [-13.2, 20.6],
  [-9.4, 20.8],
  [-11.4, 23.4],
];
const ALTO: V3 = [-2.5, 13, 15];
export const LEITOR: V3 = [21, 6, 10.2];
const SACOLA: [number, number][] = [
  [36, 5.2],
  [38.2, 6.9],
  [35.9, 7.2],
  [38.1, 4.9],
  [37, 6.1],
];
const Z_CARRINHO = 6.2;
const Z_SACOLA = 9.2;

export type Item = {
  id: string;
  tipo: Tipo;
  /** Quantas unidades juntas (dois produtos passados juntos). */
  n?: number;
  inicio: number;
  rota: "leitor" | "desvio" | "fica";
  /** Instante em que o leitor registra (relativo ao início da rota); null = não registra. */
  bip: boolean;
  /** Linha que entra no cupom quando o leitor registra (padrão: o próprio produto). */
  registra?: { tipo: Tipo | "bala"; qtd: number };
  /** Correção: instante em que o produto passa de novo pelo leitor (ou é ajustado). */
  corrige?: number;
  /** A correção só ajusta a linha, sem mover o produto. */
  corrigeSoLinha?: boolean;
  vaga: number;
};

export type Situacao = {
  id: string;
  nome: string;
  dur: number;
  itens: Item[];
  /** Diferença percebida (sem diferença: compra certa). */
  div?: number;
  /** Itens marcados em vermelho na diferença. */
  divItens?: string[];
  /** Aviso (tela do caixa ou celular do fiscal). */
  aviso?: number;
  /** No autoatendimento: o cliente não confere e o alerta sobe para o fiscal. */
  escala?: number;
  sol?: number;
  reg: number;
  /** Instante em que o cliente toca em Pagar (para "ficou no carrinho"). */
  pagar?: number;
  /** Contadores com nome em vez de número (código diferente). */
  porNome?: boolean;
  frase: string;
  diferenca: string;
  telaCaixa: string;
  produtoAlerta: string;
};

const L = (id: string, tipo: Tipo, inicio: number, vaga: number, extra: Partial<Item> = {}): Item => ({ id, tipo, inicio, rota: "leitor", bip: true, vaga, ...extra });

export const SITUACOES: Situacao[] = [
  {
    id: "certa",
    nome: "Compra certa",
    dur: 7.6,
    itens: [L("a", "leite", 0.3, 0), L("b", "cafe", 1.9, 1), L("c", "choco", 3.5, 2)],
    reg: 5.6,
    frase: "Três produtos passaram e três entraram no cupom.",
    diferenca: "",
    telaCaixa: "",
    produtoAlerta: "",
  },
  {
    id: "sem-registro",
    nome: "Passou sem registrar",
    dur: 9.6,
    itens: [L("a", "leite", 0.3, 0), L("b", "cafe", 1.9, 1), { ...L("c", "choco", 3.4, 2), rota: "desvio", bip: false, corrige: 6.7 }],
    div: 5.2,
    divItens: ["c"],
    aviso: 5.8,
    sol: 7.2,
    reg: 8.0,
    frase: "O chocolate foi para a sacola sem passar no leitor.",
    diferenca: "Chocolate na sacola, fora do cupom",
    telaCaixa: "Um item parece não ter sido registrado. Vamos conferir?",
    produtoAlerta: "Chocolate",
  },
  {
    id: "dois-um",
    nome: "Dois produtos, um registro",
    dur: 9.4,
    itens: [{ ...L("a", "cafe", 0.5, 0), n: 2, registra: { tipo: "cafe", qtd: 1 }, corrige: 6.3 }],
    div: 2.4,
    divItens: ["a"],
    aviso: 3.0,
    escala: 4.6,
    sol: 6.8,
    reg: 7.6,
    frase: "Dois cafés passaram juntos e só um foi lido.",
    diferenca: "2 cafés passaram, 1 registro",
    telaCaixa: "Um item parece não ter sido registrado. Vamos conferir?",
    produtoAlerta: "Café 500 g",
  },
  {
    id: "codigo",
    nome: "Código diferente",
    dur: 8.0,
    itens: [{ ...L("a", "cafe", 0.5, 0), registra: { tipo: "bala", qtd: 1 }, corrige: 4.2 }],
    div: 1.9,
    divItens: ["a"],
    aviso: 2.5,
    sol: 4.7,
    reg: 5.6,
    porNome: true,
    frase: "Na mão estava o café, mas o cupom registrou uma bala.",
    diferenca: "Café na mão, bala no cupom",
    telaCaixa: "Um item parece diferente do registrado. Vamos conferir?",
    produtoAlerta: "Café 500 g",
  },
  {
    id: "quantidade",
    nome: "Quantidade diferente",
    dur: 9.6,
    itens: [
      L("a", "leite", 0.4, 0, { registra: { tipo: "leite", qtd: 2 }, corrige: 7.0, corrigeSoLinha: true }),
      L("b", "leite", 1.0, 1, { bip: false }),
      L("c", "leite", 1.6, 2, { bip: false }),
      L("d", "leite", 2.2, 3, { bip: false }),
      L("e", "leite", 2.8, 4, { bip: false }),
    ],
    div: 4.6,
    divItens: ["a", "b", "c", "d", "e"],
    aviso: 5.1,
    escala: 6.2,
    sol: 7.0,
    reg: 7.8,
    frase: "Cinco leites passaram, mas foi digitado 2.",
    diferenca: "5 leites passaram, 2 no cupom",
    telaCaixa: "A quantidade parece diferente. Vamos conferir?",
    produtoAlerta: "Leite 1 L",
  },
  {
    id: "carrinho",
    nome: "Ficou no carrinho",
    dur: 9.2,
    itens: [L("a", "leite", 0.3, 0), L("b", "cafe", 1.9, 1), { ...L("c", "choco", 0, 2), rota: "fica", bip: false, corrige: 5.8 }],
    pagar: 3.7,
    div: 4.1,
    divItens: ["c"],
    aviso: 4.6,
    sol: 7.3,
    reg: 8.0,
    frase: "A compra ia ser paga com o chocolate ainda no carrinho.",
    diferenca: "1 produto ainda no carrinho",
    telaCaixa: "Ainda há um produto no carrinho. Vamos conferir?",
    produtoAlerta: "Chocolate",
  },
];

/* ---------- rotas ---------- */

type Quadro = [number, number, number, number];

const suave = (k: number) => k * k * (3 - 2 * k);

function interpola(q: Quadro[], t: number): V3 {
  if (t <= q[0][0]) return [q[0][1], q[0][2], q[0][3]];
  for (let i = 1; i < q.length; i++) {
    if (t <= q[i][0]) {
      const a = q[i - 1];
      const b = q[i];
      const k = suave((t - a[0]) / (b[0] - a[0] || 1));
      return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
    }
  }
  const u = q[q.length - 1];
  return [u[1], u[2], u[3]];
}

const noCarrinho = (it: Item): V3 => [...CARRINHO[it.vaga], Z_CARRINHO];
const naSacola = (it: Item): V3 => [...SACOLA[it.vaga], Z_SACOLA];

/** Quadros da rota de um item (t absoluto, posição). */
function quadros(it: Item): Quadro[] {
  const c = noCarrinho(it);
  const s = naSacola(it);
  const t0 = it.inicio;
  const q: Quadro[] = [[0, ...c]];
  if (it.rota === "leitor") q.push([t0, ...c], [t0 + 0.45, ...ALTO], [t0 + 1.0, ...LEITOR], [t0 + 1.5, ...s]);
  if (it.rota === "desvio") q.push([t0, ...c], [t0 + 0.45, ...ALTO], [t0 + 1.0, 13, 15.5, 11], [t0 + 1.5, 30, 13.5, 13], [t0 + 1.9, ...s]);
  if (it.corrige !== undefined && !it.corrigeSoLinha) {
    const tc = it.corrige;
    if (it.rota === "fica") q.push([tc, ...c], [tc + 0.45, ...ALTO], [tc + 1.0, ...LEITOR], [tc + 1.5, ...s]);
    else q.push([tc - 0.5, ...s], [tc, ...LEITOR], [tc + 0.5, ...s]);
  }
  return q;
}

const QUADROS = new Map<string, Quadro[]>();
const rotaDe = (sit: Situacao, it: Item) => {
  const k = `${sit.id}:${it.id}`;
  let q = QUADROS.get(k);
  if (!q) QUADROS.set(k, (q = quadros(it)));
  return q;
};

/** Instante em que a câmera conta o item. */
const tVisto = (sit: Situacao, it: Item) => (it.rota === "fica" ? (sit.pagar ?? 0) + 0.15 : it.rota === "desvio" ? it.inicio + 1.0 : it.inicio + 0.9);
/** Instante do bip do leitor. */
const tBip = (it: Item) => it.inicio + 1.0;
/** Instante em que a correção entra no cupom. */
const tCorrecao = (it: Item) => (it.corrige === undefined ? Infinity : it.corrigeSoLinha ? it.corrige : it.rota === "fica" ? it.corrige + 1.0 : it.corrige);

export type Linha = { nome: string; qtd: number; preco: number; estado: "ok" | "errado" | "corrigido" };

export type Estado = {
  itens: { it: Item; pos: V3; visto: boolean; registrado: boolean; divergente: boolean; segurando: boolean }[];
  viu: number;
  cupom: number;
  viuNome: string;
  cupomNome: string;
  linhas: Linha[];
  fase: "conferindo" | "certo" | "diferenca" | "aviso" | "escala" | "resolvido" | "registro";
  bip: boolean;
  mao: V3 | null;
  pagar: boolean;
};

/** Tudo o que a cena mostra no instante t. */
export function estado(sit: Situacao, t: number): Estado {
  const itens = sit.itens.map((it) => {
    const q = rotaDe(sit, it);
    const pos = interpola(q, t);
    const fim = q[q.length - 1][0];
    // segura enquanto o produto se move entre o carrinho/sacola e o destino
    let segurando = false;
    for (let i = 1; i < q.length; i++) if (t > q[i - 1][0] && t < q[i][0] && (q[i - 1][1] !== q[i][1] || q[i - 1][3] !== q[i][3])) segurando = true;
    const registrado = (it.bip && t >= tBip(it)) || t >= tCorrecao(it);
    const divergente = !!sit.divItens?.includes(it.id) && sit.div !== undefined && t >= sit.div && t < (sit.sol ?? Infinity);
    return { it, pos, visto: t >= tVisto(sit, it) && t <= Math.max(fim, sit.dur) + 1, registrado, divergente, segurando };
  });

  let viu = 0;
  let cupom = 0;
  const linhas: Linha[] = [];
  for (const it of sit.itens) {
    if (t >= tVisto(sit, it)) viu += it.n ?? 1;
    const reg = it.registra ?? { tipo: it.tipo, qtd: it.n ?? 1 };
    const corrigido = t >= tCorrecao(it);
    if (corrigido) {
      cupom += it.n ?? (it.corrigeSoLinha ? sit.itens.filter((x) => x.tipo === it.tipo).length : 1);
      linhas.push({ nome: PRODUTO[it.tipo].nome, qtd: it.n ?? (it.corrigeSoLinha ? sit.itens.filter((x) => x.tipo === it.tipo).length : 1), preco: PRODUTO[it.tipo].preco, estado: "corrigido" });
    } else if (it.bip && t >= tBip(it)) {
      cupom += reg.qtd;
      const errado = reg.tipo !== it.tipo || reg.qtd !== (it.n ?? 1) || !!it.corrigeSoLinha;
      linhas.push({ nome: reg.tipo === "bala" ? "Bala" : PRODUTO[reg.tipo].nome, qtd: reg.qtd, preco: reg.tipo === "bala" ? 2 : PRODUTO[reg.tipo].preco, estado: errado && sit.div !== undefined && t >= sit.div ? "errado" : "ok" });
    }
  }
  // dois juntos: uma unidade entra pelo bip e a outra só na correção
  if (sit.id === "dois-um" && t >= tCorrecao(sit.itens[0])) {
    linhas.length = 0;
    linhas.push({ nome: PRODUTO.cafe.nome, qtd: 2, preco: PRODUTO.cafe.preco, estado: "corrigido" });
    cupom = 2;
  }
  // quantidade: o leitor só registrou a primeira, com 2 unidades
  if (sit.id === "quantidade" && !(t >= tCorrecao(sit.itens[0]))) {
    cupom = t >= tBip(sit.itens[0]) ? 2 : 0;
  }

  const it0 = sit.itens[0];
  const viuNome = sit.porNome ? (t >= tVisto(sit, it0) ? "Café" : "—") : "";
  const cupomNome = sit.porNome ? (t >= tCorrecao(it0) ? "Café" : t >= tBip(it0) ? "Bala" : "—") : "";

  let fase: Estado["fase"] = "conferindo";
  if (sit.div === undefined) fase = t >= sit.reg ? "registro" : t >= sit.reg - 0.6 ? "certo" : "conferindo";
  else if (t >= sit.reg) fase = "registro";
  else if (sit.sol !== undefined && t >= sit.sol) fase = "resolvido";
  else if (sit.escala !== undefined && t >= sit.escala) fase = "escala";
  else if (sit.aviso !== undefined && t >= sit.aviso) fase = "aviso";
  else if (t >= sit.div) fase = "diferenca";

  const bip = sit.itens.some((it) => (it.bip && t >= tBip(it) && t < tBip(it) + 0.35) || (Number.isFinite(tCorrecao(it)) && !it.corrigeSoLinha && t >= tCorrecao(it) && t < tCorrecao(it) + 0.35));
  const segurado = itens.filter((i) => i.segurando).pop();
  return { itens, viu, cupom, viuNome, cupomNome, linhas, fase, bip, mao: segurado ? segurado.pos : null, pagar: sit.pagar !== undefined && t >= sit.pagar };
}

/** Passo da animação base (tela 4) a partir do instante na situação "passou sem registrar". */
export function passoBase(t: number) {
  if (t < 4.7) return 0;
  if (t < 5.8) return 1;
  if (t < 7.2) return 2;
  return 3;
}
