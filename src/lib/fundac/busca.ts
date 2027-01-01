// Busca pela aparência (etapa 3): só cor da roupa, mochila/bolsa e um resumo das cores por faixa do corpo.
// Sem rosto, sem nome, sem identificar ninguém. A semelhança NUNCA diz que é a mesma pessoa com certeza.

export const CORES = ['preto', 'branco', 'cinza', 'vermelho', 'laranja', 'amarelo', 'verde', 'azul', 'roxo', 'rosa', 'marrom/bege'] as const;
export type Cor = (typeof CORES)[number];
export const NAO_VISIVEL = 'não visível';

export type Pessoa = {
  id: number;
  camera_id: number;
  camera_nome: string | null;
  entrou_em: string;
  saiu_em: string;
  cor_cima: string;
  cor_cima_2: string | null;
  cor_baixo: string;
  cor_baixo_2: string | null;
  mochila_bolsa: string;
  chapeu_bone: string;
  resumo: number[];
  vetor: Float32Array | null; // aparência pelo SigLIP 2 (768 números, normalizado); null nas passagens antigas
  fotos: number;
};

export type Nivel = 'alta' | 'media' | 'baixa';

// cores que a câmera costuma confundir (luz, sombra, tecido escuro): contam um pouco
const VIZINHAS: Record<string, Partial<Record<Cor, number>>> = {
  preto: { cinza: 0.45, azul: 0.35, 'marrom/bege': 0.2 },
  cinza: { preto: 0.45, branco: 0.4, azul: 0.2 },
  branco: { cinza: 0.4 },
  vermelho: { rosa: 0.4, laranja: 0.3, 'marrom/bege': 0.2, roxo: 0.2 },
  rosa: { vermelho: 0.4, roxo: 0.3 },
  laranja: { vermelho: 0.3, 'marrom/bege': 0.35, amarelo: 0.3 },
  amarelo: { laranja: 0.3, 'marrom/bege': 0.35 },
  'marrom/bege': { laranja: 0.35, amarelo: 0.3, cinza: 0.2, preto: 0.2 },
  verde: { azul: 0.2, cinza: 0.15 },
  azul: { preto: 0.35, roxo: 0.3, cinza: 0.2 },
  roxo: { azul: 0.3, rosa: 0.3, vermelho: 0.2 },
};

/** Quanto a cor detectada (principal e segunda) combina com a cor pedida, de 0 a 1. */
export function combinaCor(pedida: string, principal: string, segunda: string | null): number {
  if (principal === NAO_VISIVEL) return 0.25; // não deu para ver: não descarta, mas fica atrás
  if (principal === pedida) return 1;
  if (segunda === pedida) return 0.6;
  return VIZINHAS[principal]?.[pedida as Cor] ?? 0;
}

// ------------------------------------------------------------------ calça
// A câmera confunde preto, cinza-escuro e jeans escuro: viram "escura". As outras ficam como "clara" ou pela cor,
// quando dá para ver bem. Quando não dá (casaco cobrindo, pernas fora da imagem, pessoa pequena ou pouca luz): "não visível".
export const CORES_CALCA = ['escura', 'clara', 'azul', 'marrom/bege', 'vermelho', 'verde', 'amarelo', 'rosa', 'roxo', 'laranja'] as const;
const ANTIGA_CALCA: Record<string, string> = { preto: 'escura', cinza: 'escura', branco: 'clara' };
/** Passagens gravadas antes do ajuste tinham 11 cores; converte para os grupos da calça. */
export const grupoCalca = (c: string): string => ANTIGA_CALCA[c] ?? c;
const VIZINHAS_CALCA: Record<string, Record<string, number>> = {
  escura: { azul: 0.4 }, azul: { escura: 0.4, roxo: 0.2 }, clara: { 'marrom/bege': 0.4 }, 'marrom/bege': { clara: 0.4, laranja: 0.3, amarelo: 0.2 },
  vermelho: { rosa: 0.4, laranja: 0.3 }, rosa: { vermelho: 0.4, roxo: 0.3 }, roxo: { azul: 0.2, rosa: 0.3 }, laranja: { vermelho: 0.3, 'marrom/bege': 0.3 }, amarelo: { 'marrom/bege': 0.2 },
};
/** Quanto a calça de uma passagem combina com a pedida (0 a 1). "Não visível" fica no meio (0,5): não ajuda nem atrapalha. */
export function combinaCalca(pedida: string, principal: string, segunda: string | null): number {
  if (pedida === NAO_VISIVEL || principal === NAO_VISIVEL) return 0.5;
  if (principal === pedida) return 1;
  if (segunda === pedida) return 0.6;
  return VIZINHAS_CALCA[principal]?.[pedida] ?? 0;
}
/** Peso da calça na ORDEM dos resultados (menor que o da parte de cima). A calça nunca tira ninguém da lista. */
export const PESO_CALCA = 0.5;

export type FiltroRoupa = { cima?: string; baixo?: string; mochila?: boolean; chapeu?: boolean };

/** Busca pela roupa. filtro: média da parte de cima, mochila/bolsa e chapéu/boné (decide quem aparece).
 *  A calça não entra no filtro: só ajuda na ordem e no nível, com peso menor. Quem tem calça "não visível" continua aparecendo. */
export function notaRoupa(p: Pessoa, f: FiltroRoupa): { filtro: number; nota: number; ordem: number } {
  const partes: number[] = [];
  if (f.cima) partes.push(combinaCor(f.cima, p.cor_cima, p.cor_cima_2));
  if (f.mochila) partes.push(p.mochila_bolsa === 'sim' ? 1 : p.mochila_bolsa === NAO_VISIVEL ? 0.25 : 0);
  if (f.chapeu) partes.push(p.chapeu_bone === 'sim' ? 1 : p.chapeu_bone === NAO_VISIVEL ? 0.25 : 0);
  const soma = partes.reduce((a, b) => a + b, 0);
  const filtro = partes.length ? soma / partes.length : 1;
  if (!f.baixo) return { filtro, nota: filtro, ordem: filtro };
  const c = combinaCalca(f.baixo, p.cor_baixo, p.cor_baixo_2);
  return { filtro, nota: (soma + PESO_CALCA * c) / (partes.length + PESO_CALCA), ordem: filtro + 0.25 * c };
}

export const nivelRoupa = (nota: number): Nivel => (nota >= 0.95 ? 'alta' : nota >= 0.6 ? 'media' : 'baixa');

const produto = (a: number[], b: number[]) => {
  let s = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) s += a[i] * b[i];
  return s;
};

export function media(vetores: number[][]): number[] {
  if (!vetores.length) return [];
  const m = new Array(vetores[0].length).fill(0);
  for (const v of vetores) for (let i = 0; i < m.length; i++) m[i] += v[i] ?? 0;
  const norma = Math.sqrt(m.reduce((a, x) => a + x * x, 0)) || 1;
  return m.map((x) => x / norma);
}

/** "Buscar parecidas": resumo das cores por faixa do corpo (produto escalar) e as cores de cima e de baixo. */
export function notaParecida(ref: { resumo: number[]; cor_cima: string; cor_cima_2: string | null; cor_baixo: string; cor_baixo_2: string | null }, p: Pessoa): number {
  const r = produto(ref.resumo, p.resumo); // 0..1
  const c = ref.cor_cima === NAO_VISIVEL ? 0.5 : Math.max(combinaCor(ref.cor_cima, p.cor_cima, p.cor_cima_2), ref.cor_cima_2 ? 0.6 * combinaCor(ref.cor_cima_2, p.cor_cima, p.cor_cima_2) : 0);
  const b = ref.cor_baixo === NAO_VISIVEL ? 0.5 : Math.max(combinaCor(ref.cor_baixo, p.cor_baixo, p.cor_baixo_2), ref.cor_baixo_2 ? 0.6 * combinaCor(ref.cor_baixo_2, p.cor_baixo, p.cor_baixo_2) : 0);
  return PESO_RESUMO * r + PESO_CORES * (c + b) / 2;
}
export const PESO_RESUMO = 0.7;
export const PESO_CORES = 0.3;

/** Vetor do SigLIP sem o "jeito" da câmera (luz, ângulo e fundo de cada câmera puxam todos os vetores dela para o mesmo lado):
 *  tira a média dos vetores daquela câmera e normaliza de novo. */
export function semCamera(v: Float32Array, mediaCam: Float32Array | undefined): Float32Array {
  const out = new Float32Array(v.length);
  let n = 0;
  for (let i = 0; i < v.length; i++) { out[i] = v[i] - (mediaCam ? mediaCam[i] : 0); n += out[i] * out[i]; }
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < v.length; i++) out[i] /= n;
  return out;
}

export function mediaVetores(vs: Float32Array[]): Float32Array | null {
  if (!vs.length) return null;
  const m = new Float32Array(vs[0].length);
  for (const v of vs) for (let i = 0; i < m.length; i++) m[i] += v[i];
  let n = 0;
  for (let i = 0; i < m.length; i++) n += m[i] * m[i];
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < m.length; i++) m[i] /= n;
  return m;
}

export const cosseno = (a: Float32Array, b: Float32Array) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

// Faixas calibradas só nos trechos de desenvolvimento do MEVA (09/03), nunca nos da prova final.
// "Alta" não é certeza: pessoas diferentes podem se vestir igual. No desenvolvimento, cerca de 2 em 3 resultados "alta" eram a pessoa certa.
// Na MESMA câmera a nota (vetor + cores) já separa bem. Entre câmeras diferentes a nota de quem é a mesma pessoa fica baixa
// (outro ângulo e outra luz), então vale o quanto o resultado se destaca dos outros 10 primeiros da lista.
export const ORDEM_ALTA_MESMA = 1.0;        // nota + 0,3 x cores, mesma câmera de uma passagem de base
export const ORDEM_MEDIA_MESMA = 0.8;
export const DESTAQUE_ALTA = 2.0;           // desvios acima da média dos 10 primeiros (outra câmera)
export const DESTAQUE_MEDIA = 1.0;
export const LIMIAR_ALTA_ANTIGA = 0.85;     // passagens antigas, sem vetor (só cores por faixa)
export const LIMIAR_MEDIA_ANTIGA = 0.72;
export const nivelAntiga = (nota: number): Nivel => (nota >= LIMIAR_ALTA_ANTIGA ? 'alta' : nota >= LIMIAR_MEDIA_ANTIGA ? 'media' : 'baixa');

/** Nível de cada resultado de "buscar parecidas" (já em ordem). camerasBase: câmeras da partida e das confirmadas. */
export function niveisParecidas<T extends { camera_id: number; ordem: number; antiga: boolean }>(lista: T[], camerasBase: Set<number>): Nivel[] {
  const topo = lista.filter((x) => !x.antiga).slice(0, 10).map((x) => x.ordem);
  const m = topo.reduce((a, x) => a + x, 0) / Math.max(1, topo.length);
  const dp = Math.sqrt(topo.reduce((a, x) => a + (x - m) ** 2, 0) / Math.max(1, topo.length)) || 1e-6;
  return lista.map((x) => {
    if (x.antiga) return nivelAntiga(x.ordem);
    if (camerasBase.has(x.camera_id)) return x.ordem >= ORDEM_ALTA_MESMA ? 'alta' : x.ordem >= ORDEM_MEDIA_MESMA ? 'media' : 'baixa';
    if (topo.length < 3) return 'baixa';
    const z = (x.ordem - m) / dp;
    return z >= DESTAQUE_ALTA ? 'alta' : z >= DESTAQUE_MEDIA ? 'media' : 'baixa';
  });
}

// ------------------------------------------------------------------ trajeto
export type Camera = { id: number; nome: string; lat: number | null; lng: number | null; mesma_area: number[] };
export const VELOCIDADE_MAX = 6; // m/s: mais que isso entre duas câmeras é impossível a pé (correndo ~6 m/s)

export function distanciaM(a: Camera, b: Camera): number | null {
  if (a.lat == null || a.lng == null || b.lat == null || b.lng == null) return null;
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const mesmaArea = (a: Camera, b: Camera) => a.id === b.id || a.mesma_area.includes(b.id) || b.mesma_area.includes(a.id);

/** Duas passagens podem ser da mesma pessoa? Não, se: na mesma câmera ao mesmo tempo (são duas pessoas);
 *  em câmeras diferentes que não veem a mesma área, ao mesmo tempo ou longe demais para o tempo entre elas. */
export function passagemPossivel(a: { camera_id: number; entrou_em: string; saiu_em: string }, b: { camera_id: number; entrou_em: string; saiu_em: string }, cams: Map<number, Camera>): { ok: boolean; motivo?: string } {
  const a1 = Date.parse(a.entrou_em), a2 = Date.parse(a.saiu_em), b1 = Date.parse(b.entrou_em), b2 = Date.parse(b.saiu_em);
  const sobrepoe = Math.min(a2, b2) - Math.max(a1, b1); // ms em que as duas passagens acontecem juntas
  const ca = cams.get(a.camera_id), cb = cams.get(b.camera_id);
  if (a.camera_id === b.camera_id) {
    if (sobrepoe > 1000) return { ok: false, motivo: 'na mesma câmera ao mesmo tempo (são duas pessoas)' };
    return { ok: true };
  }
  if (ca && cb && mesmaArea(ca, cb)) return { ok: true };
  if (sobrepoe > 1000) return { ok: false, motivo: 'em duas câmeras distantes no mesmo instante' };
  if (ca && cb) {
    const d = distanciaM(ca, cb);
    const intervalo = Math.max(0, (a1 < b1 ? b1 - a2 : a1 - b2) / 1000);
    if (d != null && d > 15 && d / Math.max(0.5, intervalo) > VELOCIDADE_MAX) return { ok: false, motivo: `${Math.round(d)} m em ${Math.round(intervalo)} s (rápido demais a pé)` };
  }
  return { ok: true };
}
