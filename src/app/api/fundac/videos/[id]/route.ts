import { sql } from '@/lib/db';
import { exigir, inteiro, motor, registrar } from '@/lib/fundac/servidor';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('gerenciar_cameras');
  if (acesso instanceof Response) return acesso;
  const id = inteiro((await params).id);
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const atual = await sql<{ nome: string; origem: string | null; licenca: string | null; autor: string | null; observacao: string | null }[]>`
    select nome, origem, licenca, autor, observacao from fundac_videos where id = ${id ?? 0}`;
  if (!atual[0]) return Response.json({ erro: 'Vídeo não encontrado.' }, { status: 404 });
  const v = { ...atual[0] };
  for (const k of ['nome', 'origem', 'licenca', 'autor', 'observacao'] as const) {
    if (typeof b[k] === 'string') {
      const t = (b[k] as string).trim().slice(0, 300);
      if (k === 'nome') { if (t) v.nome = t; } else v[k] = t || null;
    }
  }
  const r = await sql<{ nome: string }[]>`
    update fundac_videos set nome = ${v.nome}, origem = ${v.origem}, licenca = ${v.licenca}, autor = ${v.autor}, observacao = ${v.observacao}
    where id = ${id ?? 0} returning nome`;
  if (!r[0]) return Response.json({ erro: 'Vídeo não encontrado.' }, { status: 404 });
  await registrar(acesso.usuario.id, 'alterou vídeo de teste', r[0].nome, { id });
  return Response.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('gerenciar_cameras');
  if (acesso instanceof Response) return acesso;
  const id = inteiro((await params).id);
  const usado = await sql`select 1 from fundac_cameras where video_id = ${id ?? 0}`;
  if (usado.length) return Response.json({ erro: 'Há câmera usando este vídeo. Apague ou troque a câmera antes.' }, { status: 409 });
  const r = await sql<{ nome: string; arquivo: string }[]>`delete from fundac_videos where id = ${id ?? 0} returning nome, arquivo`;
  if (!r[0]) return Response.json({ erro: 'Vídeo não encontrado.' }, { status: 404 });
  await motor(`/videos/${encodeURIComponent(r[0].arquivo)}`, { method: 'DELETE' });
  await registrar(acesso.usuario.id, 'apagou vídeo de teste', r[0].nome, { id });
  return Response.json({ ok: true });
}
