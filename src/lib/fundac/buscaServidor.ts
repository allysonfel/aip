// Consultas da busca pela aparência (servidor). Só perfis com 'buscar_pessoas'; tudo fica no histórico.
import { headers } from 'next/headers';
import { sql } from '@/lib/db';
import { grupoCalca, type Camera, type Pessoa } from './busca';
import PLANO from './cameras-plano.json';

const POS_PLANO = new Map((PLANO as { codigo: string; lat: number; lng: number }[]).map((c) => [c.codigo, c]));

export type Periodo = { de?: string | null; ate?: string | null };

/** bytea do motor: escala (float32) + 768 valores int8 -> vetor normalizado. */
export function lerVetor(b: Buffer | Uint8Array | null | undefined): Float32Array | null {
  if (!b || b.length < 8) return null;
  const u = b instanceof Uint8Array ? b : new Uint8Array(b);
  const esc = new DataView(u.buffer, u.byteOffset, 4).getFloat32(0, true) || 1;
  const q = new Int8Array(u.buffer, u.byteOffset + 4, u.length - 4);
  const v = new Float32Array(q.length);
  let n = 0;
  for (let i = 0; i < q.length; i++) { v[i] = q[i] / esc; n += v[i] * v[i]; }
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= n;
  return v;
}

type Linha = Omit<Pessoa, 'resumo' | 'vetor'> & { resumo: (number | string)[]; vetor: Buffer | null };
const converter = (l: Linha): Pessoa => ({ ...l, id: Number(l.id), camera_id: Number(l.camera_id), entrou_em: new Date(l.entrou_em).toISOString(), saiu_em: new Date(l.saiu_em).toISOString(), resumo: l.resumo.map(Number), vetor: lerVetor(l.vetor),
  // calça em grupos (passagens antigas com preto/cinza/branco viram escura/clara)
  cor_baixo: grupoCalca(l.cor_baixo), cor_baixo_2: l.cor_baixo_2 ? grupoCalca(l.cor_baixo_2) : null });

/** Média dos vetores recentes de cada câmera (até 400 por câmera), para tirar o "jeito" da câmera na comparação. */
export async function mediasDasCameras(teste: boolean, cameras: number[]): Promise<Map<number, Float32Array>> {
  const out = new Map<number, Float32Array>();
  if (!cameras.length) return out;
  const r = await sql<{ camera_id: number; vetor: Buffer }[]>`
    select c.id as camera_id, x.vetor from unnest(${cameras}::int[]) as c(id)
    cross join lateral (select p.vetor from fundac_pessoas p where p.camera_id = c.id and p.teste = ${teste} and p.vetor is not null order by p.id desc limit 400) x`;
  const soma = new Map<number, { s: Float32Array; n: number }>();
  for (const l of r) {
    const v = lerVetor(l.vetor);
    if (!v) continue;
    const a = soma.get(l.camera_id) ?? { s: new Float32Array(v.length), n: 0 };
    for (let i = 0; i < v.length; i++) a.s[i] += v[i];
    a.n++;
    soma.set(l.camera_id, a);
  }
  for (const [id, a] of soma) if (a.n >= 5) out.set(id, a.s.map((x) => x / a.n));
  return out;
}

const data = (v: unknown) => {
  if (typeof v !== 'string' || !v) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
};

export async function carregarPessoas(teste: boolean, p: Periodo, cameras: number[] | null, limite = 6000): Promise<Pessoa[]> {
  const de = data(p.de), ate = data(p.ate);
  const linhas = await sql<Linha[]>`
    select p.id, p.camera_id, coalesce(c.nome, p.camera_nome) as camera_nome, p.entrou_em, p.saiu_em, p.cor_cima, p.cor_cima_2, p.cor_baixo, p.cor_baixo_2,
      p.mochila_bolsa, p.chapeu_bone, p.resumo, p.vetor, (select count(*)::int from fundac_pessoa_fotos f where f.pessoa_id = p.id) as fotos
    from fundac_pessoas p left join fundac_cameras c on c.id = p.camera_id
    where p.teste = ${teste}
      ${de ? sql`and p.saiu_em >= ${de}` : sql``}
      ${ate ? sql`and p.entrou_em <= ${ate}` : sql``}
      ${cameras && cameras.length ? sql`and p.camera_id = any(${cameras})` : sql``}
    order by p.entrou_em desc limit ${limite}`;
  return linhas.map(converter);
}

export async function pessoaPorId(id: number, teste: boolean): Promise<Pessoa | null> {
  const r = await sql<Linha[]>`
    select p.id, p.camera_id, coalesce(c.nome, p.camera_nome) as camera_nome, p.entrou_em, p.saiu_em, p.cor_cima, p.cor_cima_2, p.cor_baixo, p.cor_baixo_2,
      p.mochila_bolsa, p.chapeu_bone, p.resumo, p.vetor, (select count(*)::int from fundac_pessoa_fotos f where f.pessoa_id = p.id) as fotos
    from fundac_pessoas p left join fundac_cameras c on c.id = p.camera_id where p.id = ${id} and p.teste = ${teste}`;
  return r[0] ? converter(r[0]) : null;
}

export async function camerasDoModo(teste: boolean): Promise<Camera[]> {
  const r = await sql<{ id: number; nome: string; lat: number | null; lng: number | null; mesma_area: number[] | null; codigo_plano: string | null }[]>`
    select id, nome, lat, lng, mesma_area, codigo_plano from fundac_cameras where teste = ${teste} order by id`;
  return r.map((c) => {
    const p = c.codigo_plano ? POS_PLANO.get(c.codigo_plano) : undefined; // câmera da feira: posição do plano das 145
    return { id: c.id, nome: c.nome, lat: c.lat ?? p?.lat ?? null, lng: c.lng ?? p?.lng ?? null, mesma_area: c.mesma_area ?? [] };
  });
}

export async function guardarBusca(usuarioId: number, teste: boolean, tipo: 'roupa' | 'parecidas' | 'placa', filtros: Record<string, unknown>, resultados: number) {
  const h = await headers();
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || h.get('x-real-ip') || null;
  await sql`insert into fundac_buscas (usuario_id, teste, tipo, filtros, resultados, ip) values (${usuarioId}, ${teste}, ${tipo}, ${sql.json(filtros as never)}, ${resultados}, ${ip})`;
}
