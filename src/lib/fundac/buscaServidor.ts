// Consultas da busca pela aparência (servidor). Só perfis com 'buscar_pessoas'; tudo fica no histórico.
import { headers } from 'next/headers';
import { sql } from '@/lib/db';
import type { Camera, Pessoa } from './busca';
import PLANO from './cameras-plano.json';

const POS_PLANO = new Map((PLANO as { codigo: string; lat: number; lng: number }[]).map((c) => [c.codigo, c]));

export type Periodo = { de?: string | null; ate?: string | null };

const data = (v: unknown) => {
  if (typeof v !== 'string' || !v) return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
};

export async function carregarPessoas(teste: boolean, p: Periodo, cameras: number[] | null, limite = 6000): Promise<Pessoa[]> {
  const de = data(p.de), ate = data(p.ate);
  const linhas = await sql<(Omit<Pessoa, 'resumo'> & { resumo: (number | string)[] })[]>`
    select p.id, p.camera_id, coalesce(c.nome, p.camera_nome) as camera_nome, p.entrou_em, p.saiu_em, p.cor_cima, p.cor_cima_2, p.cor_baixo, p.cor_baixo_2,
      p.mochila_bolsa, p.chapeu_bone, p.resumo, (select count(*)::int from fundac_pessoa_fotos f where f.pessoa_id = p.id) as fotos
    from fundac_pessoas p left join fundac_cameras c on c.id = p.camera_id
    where p.teste = ${teste}
      ${de ? sql`and p.saiu_em >= ${de}` : sql``}
      ${ate ? sql`and p.entrou_em <= ${ate}` : sql``}
      ${cameras && cameras.length ? sql`and p.camera_id = any(${cameras})` : sql``}
    order by p.entrou_em desc limit ${limite}`;
  return linhas.map((l) => ({ ...l, entrou_em: new Date(l.entrou_em).toISOString(), saiu_em: new Date(l.saiu_em).toISOString(), resumo: l.resumo.map(Number) }));
}

export async function pessoaPorId(id: number, teste: boolean): Promise<Pessoa | null> {
  const r = await sql<(Omit<Pessoa, 'resumo'> & { resumo: (number | string)[] })[]>`
    select p.id, p.camera_id, coalesce(c.nome, p.camera_nome) as camera_nome, p.entrou_em, p.saiu_em, p.cor_cima, p.cor_cima_2, p.cor_baixo, p.cor_baixo_2,
      p.mochila_bolsa, p.chapeu_bone, p.resumo, (select count(*)::int from fundac_pessoa_fotos f where f.pessoa_id = p.id) as fotos
    from fundac_pessoas p left join fundac_cameras c on c.id = p.camera_id where p.id = ${id} and p.teste = ${teste}`;
  const l = r[0];
  return l ? { ...l, entrou_em: new Date(l.entrou_em).toISOString(), saiu_em: new Date(l.saiu_em).toISOString(), resumo: l.resumo.map(Number) } : null;
}

export async function camerasDoModo(teste: boolean): Promise<Camera[]> {
  const r = await sql<{ id: number; nome: string; lat: number | null; lng: number | null; mesma_area: number[] | null; codigo_plano: string | null }[]>`
    select id, nome, lat, lng, mesma_area, codigo_plano from fundac_cameras where teste = ${teste} order by id`;
  return r.map((c) => {
    const p = c.codigo_plano ? POS_PLANO.get(c.codigo_plano) : undefined; // câmera da feira: posição do plano das 145
    return { id: c.id, nome: c.nome, lat: c.lat ?? p?.lat ?? null, lng: c.lng ?? p?.lng ?? null, mesma_area: c.mesma_area ?? [] };
  });
}

export async function guardarBusca(usuarioId: number, teste: boolean, tipo: 'roupa' | 'parecidas', filtros: Record<string, unknown>, resultados: number) {
  const h = await headers();
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || h.get('x-real-ip') || null;
  await sql`insert into fundac_buscas (usuario_id, teste, tipo, filtros, resultados, ip) values (${usuarioId}, ${teste}, ${tipo}, ${sql.json(filtros as never)}, ${resultados}, ${ip})`;
}
