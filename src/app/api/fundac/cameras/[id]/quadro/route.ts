import { sql } from '@/lib/db';
import { exigir, inteiro, motor } from '@/lib/fundac/servidor';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('ver_cameras');
  if (acesso instanceof Response) return acesso;
  const id = inteiro((await params).id);
  const ok = await sql`select 1 from fundac_cameras where id = ${id ?? 0} and teste = ${acesso.ambiente === 'teste'}`;
  if (!id || !ok.length) return new Response('Não encontrado', { status: 404 });
  const cru = new URL(req.url).searchParams.get('cru') === '1' ? '1' : '0';
  const r = await motor(`/quadro/${id}.jpg?cru=${cru}`);
  if (!r.ok) return new Response('Sem imagem', { status: 404 });
  return new Response(await r.arrayBuffer(), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store' } });
}
