// Editar, pausar ou excluir uma área da cerca digital (o histórico guarda quem mudou e o quê).
import { sql } from '@/lib/db';
import { validarArea, type Ponto } from '@/lib/fundac/cerca';
import { exigir, inteiro, registrar } from '@/lib/fundac/servidor';
import { avisarAreas, calcularDistante } from '../comum';

export const dynamic = 'force-dynamic';

async function buscar(id: number, teste: boolean) {
  const r = await sql<{ id: number; camera_id: number; nome: string; camera: string }[]>`
    select a.id, a.camera_id, a.nome, c.nome as camera from fundac_areas a join fundac_cameras c on c.id = a.camera_id where a.id = ${id} and c.teste = ${teste}`;
  return r[0] ?? null;
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('editar_areas');
  if (acesso instanceof Response) return acesso;
  const id = inteiro((await params).id);
  const atual = id ? await buscar(id, acesso.ambiente === 'teste') : null;
  if (!id || !atual) return Response.json({ erro: 'Área não encontrada.' }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const v = validarArea(b, true);
  if ('erro' in v) return Response.json({ erro: v.erro }, { status: 400 });
  const c = v.campos as Record<string, unknown>;
  if (!Object.keys(c).length) return Response.json({ erro: 'Nada para mudar.' }, { status: 400 });
  if (c.poligono) c.distante = await calcularDistante(atual.camera_id, c.poligono as Ponto[]);
  const colunas = Object.keys(c);
  const horario = 'hora_inicio' in c;
  await sql`
    update fundac_areas set
      nome = coalesce(${(c.nome as string) ?? null}, nome),
      poligono = coalesce(${c.poligono ? JSON.stringify(c.poligono) : null}::text::jsonb, poligono),
      alvo = coalesce(${(c.alvo as string) ?? null}, alvo),
      dias = coalesce(${(c.dias as number[]) ?? null}::int[], dias),
      hora_inicio = case when ${horario} then ${(c.hora_inicio as string) ?? null}::time else hora_inicio end,
      hora_fim = case when ${horario} then ${(c.hora_fim as string) ?? null}::time else hora_fim end,
      tempo_min_s = coalesce(${(c.tempo_min_s as number) ?? null}::numeric, tempo_min_s),
      ativa = coalesce(${(c.ativa as boolean) ?? null}::boolean, ativa),
      distante = coalesce(${(c.distante as boolean) ?? null}::boolean, distante),
      atualizado_por = ${acesso.usuario.id}, atualizado_em = now()
    where id = ${id}`;
  const acao = colunas.length === 1 && colunas[0] === 'ativa' ? (c.ativa ? 'reativou área da cerca digital' : 'pausou área da cerca digital') : 'editou área da cerca digital';
  await registrar(acesso.usuario.id, acao, `${atual.camera} · ${(c.nome as string) ?? atual.nome}`, { area: id, ...c });
  await avisarAreas(atual.camera_id);
  return Response.json({ ok: true, distante: c.distante });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('editar_areas');
  if (acesso instanceof Response) return acesso;
  const id = inteiro((await params).id);
  const atual = id ? await buscar(id, acesso.ambiente === 'teste') : null;
  if (!id || !atual) return Response.json({ erro: 'Área não encontrada.' }, { status: 404 });
  await sql`delete from fundac_areas where id = ${id}`;
  await registrar(acesso.usuario.id, 'excluiu área da cerca digital', `${atual.camera} · ${atual.nome}`, { area: id });
  await avisarAreas(atual.camera_id);
  return Response.json({ ok: true });
}
