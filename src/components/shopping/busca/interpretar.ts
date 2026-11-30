// Lê a descrição em texto ("menina de 6 anos, vestido rosa, mochila") e as
// cores de uma foto de referência, para preencher os campos da busca.

import { CORES, HEX_COR, type Cor, type FaixaIdade } from '@/lib/shopping/simSeguranca';
import type { Consulta } from './BuscaPessoas';

const RAIZES: [string, Cor][] = [
  ['azul', 'azul'], ['jeans', 'azul'], ['vermelh', 'vermelho'], ['pret', 'preto'], ['escur', 'preto'], ['branc', 'branco'], ['verde', 'verde'],
  ['amarel', 'amarelo'], ['rosa', 'rosa'], ['pink', 'rosa'], ['cinza', 'cinza'], ['laranja', 'laranja'], ['rox', 'roxo'], ['lilas', 'roxo'], ['marrom', 'marrom'], ['bege', 'bege'], ['caqui', 'bege'],
];
const CIMA: Record<string, Consulta['cimaTipo']> = { camiseta: 'camiseta', camisa: 'camisa', blusa: 'blusa', regata: 'regata', casaco: 'casaco', moletom: 'casaco', jaqueta: 'casaco', vestido: 'vestido', farda: 'camisa', top: 'blusa' };
const BAIXO: Record<string, Consulta['baixoTipo']> = { calca: 'calça', jeans: 'calça', bermuda: 'bermuda', short: 'short', shorts: 'short', saia: 'saia', legging: 'legging' };

function faixaPorIdade(n: number): FaixaIdade {
  return n <= 5 ? '0-5' : n <= 12 ? '6-12' : n <= 17 ? '13-17' : n <= 29 ? '18-29' : n <= 44 ? '30-44' : n <= 59 ? '45-59' : '60+';
}

export function lerTexto(texto: string): Partial<Consulta> {
  const t = texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const palavras = t.split(/[^a-z0-9]+/);
  const c: Partial<Consulta> = {};
  let parte: 'cima' | 'baixo' | undefined;
  for (let i = 0; i < palavras.length; i++) {
    const p = palavras[i];
    if (/^(menino|garoto|homem|rapaz|senhor|moco|filho)$/.test(p)) c.genero = 'masculino';
    if (/^(menina|garota|mulher|moca|senhora|filha)$/.test(p)) c.genero = 'feminino';
    if (/^(bone|chapeu|touca)$/.test(p)) c.bone = palavras[i - 1] === 'sem' ? 'nao' : 'sim';
    if (/^(mochila|bolsa|sacola)$/.test(p)) c.mochila = palavras[i - 1] === 'sem' ? 'nao' : 'sim';
    if (CIMA[p]) {
      parte = 'cima';
      c.cimaTipo = CIMA[p];
    }
    if (BAIXO[p]) {
      parte = 'baixo';
      c.baixoTipo = BAIXO[p];
      if (p === 'jeans' && !c.baixoCor) c.baixoCor = 'azul';
    }
    const cor = RAIZES.find(([r]) => p.startsWith(r))?.[1];
    if (cor && p !== 'jeans') {
      const alvo = parte ?? (c.cimaCor ? 'baixo' : 'cima');
      if (alvo === 'cima' && !c.cimaCor) c.cimaCor = cor;
      if (alvo === 'baixo' && !c.baixoCor) c.baixoCor = cor;
      if (c.cimaTipo === 'vestido' && !c.baixoCor) c.baixoCor = cor;
    }
    const idade = /^(\d{1,2})$/.exec(p);
    if (idade && /^anos?$/.test(palavras[i + 1] ?? '')) c.faixa = faixaPorIdade(Number(idade[1]));
    const alt = /^(\d)(?:[,.]?)(\d{2})?$/.exec(p);
    if (/^(1|2)$/.test(p) && /^\d{2}$/.test(palavras[i + 1] ?? '') && /^m/.test(palavras[i + 2] ?? '')) c.alturaCm = Number(p) * 100 + Number(palavras[i + 1]);
    else if (alt && p.length === 3 && /^(cm|centimetros)/.test(palavras[i + 1] ?? '')) c.alturaCm = Number(p);
  }
  return c;
}

/** Cor dominante do tronco e das pernas numa foto de corpo inteiro. */
export async function coresDaFoto(url: string): Promise<{ cima: Cor | null; baixo: Cor | null }> {
  const img = await new Promise<HTMLImageElement>((ok, erro) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = erro;
    i.src = url;
  }).catch(() => null);
  if (!img) return { cima: null, baixo: null };
  const W = 60;
  const H = Math.round((img.height / img.width) * W) || 120;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  if (!g) return { cima: null, baixo: null };
  g.drawImage(img, 0, 0, W, H);
  const faixa = (y0: number, y1: number): Cor | null => {
    const d = g.getImageData(Math.round(W * 0.3), Math.round(H * y0), Math.round(W * 0.4), Math.max(1, Math.round(H * (y1 - y0)))).data;
    const votos = new Map<Cor, number>();
    for (let i = 0; i < d.length; i += 4) {
      const cor = maisPerto(d[i], d[i + 1], d[i + 2]);
      votos.set(cor, (votos.get(cor) ?? 0) + 1);
    }
    return [...votos.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  };
  return { cima: faixa(0.28, 0.5), baixo: faixa(0.58, 0.85) };
}

const RGB = CORES.map((c) => [c, parseInt(HEX_COR[c].slice(1, 3), 16), parseInt(HEX_COR[c].slice(3, 5), 16), parseInt(HEX_COR[c].slice(5, 7), 16)] as const);
function maisPerto(r: number, g: number, b: number): Cor {
  let melhor: Cor = 'cinza';
  let dm = Infinity;
  for (const [c, R, G, B] of RGB) {
    const d = (r - R) ** 2 * 0.3 + (g - G) ** 2 * 0.59 + (b - B) ** 2 * 0.11;
    if (d < dm) {
      dm = d;
      melhor = c;
    }
  }
  return melhor;
}
