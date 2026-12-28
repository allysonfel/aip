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
export const LEITOR: V3 = [21, 6, 10.2];
/** Vagas na sacola: separadas, para dar para contar os produtos. */
const SACOLA: [number, number][] = [
  [35, 4.4],
  [39.2, 4.4],
  [42.4, 4.4],
  [35.4, 8.3],
  [39.6, 8.3],
];
/** Autoatendimento: os produtos começam no cesto de apoio, perto do cliente. */
const CESTO: Record<number, [number, number]> = { 0: [6, 9.5], 1: [10.5, 9.3], 3: [7.5, 7], 4: [8, 9] };
const ALTO_AUTO: V3 = [13, 10, 14.5];
/** Caixa com operador: os produtos já estão na esteira; o operador pega o que chega na frente dele. */
const ESTEIRA: Record<number, [number, number]> = { 0: [3, 4.4], 1: [7, 4.4], 2: [10.6, 4.4], 3: [4.7, 7.6], 4: [8.1, 7.6] };
const FRENTE_OP: V3 = [13.2, 5, 9.3];
const ALTO_OP: V3 = [16.5, 4, 13];
const Z_BALCAO = 9.3;
/** Onde ficam o cliente e o operador em cada tipo de caixa. */
export const LUGAR = { cliente: { auto: [16, 15.5], operador: [-1, 17] }, operador: [20, -2.2] } as const;
/** Alcance máximo do braço (nenhum braço se estica além disso). */
export const ALCANCE = 12.6;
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
    itens: [L("a", "leite", 0.3, 0), L("b", "cafe", 1.9, 1), L("c", "choco", 3.5, 3)],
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
    itens: [L("a", "leite", 0.3, 0), L("b", "cafe", 1.9, 1), { ...L("c", "choco", 3.4, 3), rota: "desvio", bip: false, corrige: 6.7 }],
    div: 5.2,
    divItens: ["c"],
    aviso: 5.8,
    sol: 6.7,
    reg: 8.0,
    frase: "O chocolate não passou no leitor.",
    diferenca: "Chocolate na sacola, fora do cupom",
    telaCaixa: "Um item parece não ter sido registrado. Vamos conferir?",
    produtoAlerta: "Chocolate",
  },
  {
    id: "dois-um",
    nome: "Dois produtos, um registro",
    dur: 9.4,
    itens: [{ ...L("a", "cafe", 0.5, 4), n: 2, registra: { tipo: "cafe", qtd: 1 }, corrige: 6.3 }],
    div: 2.4,
    divItens: ["a"],
    aviso: 3.0,
    escala: 4.6,
    sol: 6.3,
    reg: 7.6,
    frase: "Dois cafés juntos, só um lido.",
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
    sol: 4.2,
    reg: 5.6,
    porNome: true,
    frase: "Café na mão, bala no cupom.",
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
    frase: "Cinco leites, mas foi digitado 2.",
    diferenca: "5 leites passaram, 2 no cupom",
    telaCaixa: "A quantidade parece diferente. Vamos conferir?",
    produtoAlerta: "Leite 1 L",
  },
  {
    id: "carrinho",
    nome: "Ficou no carrinho",
    dur: 9.2,
    itens: [L("a", "leite", 0.3, 0), L("b", "cafe", 1.9, 1), { ...L("c", "choco", 0, 3), rota: "fica", bip: false, corrige: 5.8 }],
    pagar: 3.7,
    div: 4.1,
    divItens: ["c"],
    aviso: 4.6,
    sol: 6.8,
    reg: 8.0,
    frase: "Chocolate esquecido no carrinho.",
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
const origem = (it: Item, modo: Modo): V3 => (it.rota === "fica" ? noCarrinho(it) : modo === "auto" ? [...(CESTO[it.vaga] ?? CESTO[0]), Z_BALCAO] : [...(ESTEIRA[it.vaga] ?? ESTEIRA[0]), Z_BALCAO]);

/** Quadros da rota de um item (t absoluto, posição). */
function quadros(it: Item, modo: Modo): Quadro[] {
  const c = origem(it, modo);
  const s = naSacola(it);
  const t0 = it.inicio;
  const q: Quadro[] = [[0, ...c]];
  const op = modo === "operador";
  // no caixa com operador, a esteira leva o produto até a frente do operador
  const chega = (t: number) => {
    if (op) {
      if (t - 0.6 > 0) q.push([t - 0.6, ...c]);
      q.push([t, ...FRENTE_OP], [t + 0.45, ...ALTO_OP]);
    } else q.push([t, ...c], [t + 0.45, ...ALTO_AUTO]);
  };
  if (it.rota === "leitor") {
    chega(t0);
    q.push([t0 + 1.0, ...LEITOR], [t0 + 1.5, ...s]);
  }
  if (it.rota === "desvio") {
    chega(t0);
    if (op) q.push([t0 + 1.0, 18, 10.5, 10.6], [t0 + 1.5, 30, 10, 11.5], [t0 + 1.9, ...s]);
    else q.push([t0 + 1.0, 13, 15.5, 11], [t0 + 1.5, 30, 13.5, 13], [t0 + 1.9, ...s]);
  }
  if (it.corrige !== undefined && !it.corrigeSoLinha) {
    const tc = it.corrige;
    // no caixa com operador, o cliente tira do carrinho e põe na esteira; o operador pega na frente dele
    if (it.rota === "fica" && op) q.push([tc - 0.8, ...c], [tc - 0.35, -4, 13.5, 12.5], [tc + 0.15, 12.6, 5.6, Z_BALCAO], [tc + 0.55, ...ALTO_OP], [tc + 1.0, ...LEITOR], [tc + 1.5, ...s]);
    else if (it.rota === "fica") q.push([tc, ...c], [tc + 0.55, ...ALTO_AUTO], [tc + 1.0, ...LEITOR], [tc + 1.5, ...s]);
    else q.push([tc - 0.5, ...s], [tc, ...LEITOR], [tc + 0.5, ...s]);
  }
  return q;
}

const QUADROS = new Map<string, Quadro[]>();
const rotaDe = (sit: Situacao, it: Item, modo: Modo) => {
  const k = `${sit.id}:${it.id}:${modo}`;
  let q = QUADROS.get(k);
  if (!q) QUADROS.set(k, (q = quadros(it, modo)));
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
export function estado(sit: Situacao, t: number, modo: Modo = "auto"): Estado {
  const itens = sit.itens.map((it) => {
    const q = rotaDe(sit, it, modo);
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
