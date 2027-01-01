// Cerca digital: áreas de uma câmera. Ver: quem vê câmeras. Criar/mudar: só perfis autorizados (histórico guarda quem).
import { sql } from '@/lib/db';
import { validarArea, type Ponto } from '@/lib/fundac/cerca';
import { exigir, inteiro, registrar } from '@/lib/fundac/servidor';
import { avisarAreas, calcularDistante, cameraDoModo, listarAreas } from './comum';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const acesso = await exigir('ver_cameras');
  if (acesso instanceof Response) return acesso;
  const cam = inteiro(new URL(req.url).searchParams.get('camera'));
  if (!cam || !(await cameraDoModo(cam, acesso.ambiente === 'teste'))) return Response.json({ erro: 'Câmera não encontrada.' }, { status: 404 });
  return Response.json({ areas: await listarAreas(cam) });
}

export async function POST(req: Request) {
  const acesso = await exigir('editar_areas');
  if (acesso instanceof Response) return acesso;
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const cam = inteiro(b.camera_id);
  const camera = cam ? await cameraDoModo(cam, acesso.ambiente === 'teste') : null;
  if (!cam || !camera) return Response.json({ erro: 'Câmera não encontrada.' }, { status: 404 });
  const v = validarArea(b);
  if ('erro' in v) return Response.json({ erro: v.erro }, { status: 400 });
  const c = v.campos;
  const distante = await calcularDistante(cam, c.poligono as Ponto[]);
  const r = await sql<{ id: number }[]>`
    insert into fundac_areas (camera_id, nome, poligono, alvo, dias, hora_inicio, hora_fim, tempo_min_s, ativa, distante, criado_por, atualizado_por, atualizado_em)
    values (${cam}, ${c.nome!}, ${JSON.stringify(c.poligono)}::text::jsonb, ${c.alvo!}, ${c.dias!}::int[], ${c.hora_inicio ?? null}::time, ${c.hora_fim ?? null}::time, ${c.tempo_min_s ?? 2}::numeric,
            ${c.ativa ?? true}, ${distante}, ${acesso.usuario.id}, ${acesso.usuario.id}, now())
    returning id`;
  await registrar(acesso.usuario.id, 'criou área da cerca digital', `${camera.nome} · ${c.nome}`, { area: r[0].id, ...c });
  await avisarAreas(cam);
  return Response.json({ id: r[0].id, distante });
}
