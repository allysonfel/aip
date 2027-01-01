// Entrada que a IA perdeu: quem conferiu o vídeo anota, para contar na qualidade da cerca.
import { sql } from '@/lib/db';
import { exigir, inteiro, registrar } from '@/lib/fundac/servidor';

export async function POST(req: Request) {
  const acesso = await exigir('marcar_alertas');
  if (acesso instanceof Response) return acesso;
  const b = (await req.json().catch(() => ({}))) as { area_id?: number; observacao?: string };
  const area = inteiro(b.area_id);
  const a = area ? await sql<{ camera_id: number; nome: string }[]>`
    select ar.camera_id, ar.nome from fundac_areas ar join fundac_cameras c on c.id = ar.camera_id where ar.id = ${area} and c.teste = ${acesso.ambiente === 'teste'}` : [];
  if (!a[0]) return Response.json({ erro: 'Área não encontrada.' }, { status: 404 });
  const obs = String(b.observacao ?? '').trim().slice(0, 300) || null;
  await sql`insert into fundac_perdidas (area_id, camera_id, teste, quando, observacao, usuario_id) values (${area}, ${a[0].camera_id}, ${acesso.ambiente === 'teste'}, now(), ${obs}, ${acesso.usuario.id})`;
  await registrar(acesso.usuario.id, 'anotou entrada perdida pela IA', a[0].nome, { area, observacao: obs });
  return Response.json({ ok: true });
}
