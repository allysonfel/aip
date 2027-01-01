// Foto do alerta: só para quem está logado e pode ver alertas, e só do modo atual.
import { sql } from '@/lib/db';
import { exigir, inteiro } from '@/lib/fundac/servidor';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('ver_alertas');
  if (acesso instanceof Response) return acesso;
  const id = inteiro((await params).id);
  if (!id) return new Response('Não encontrado', { status: 404 });
  const r = await sql<{ jpeg: Buffer }[]>`
    select f.jpeg from fundac_fotos f join fundac_alertas a on a.id = f.alerta_id where f.alerta_id = ${id} and a.teste = ${acesso.ambiente === 'teste'}`;
  if (!r[0]) return new Response('Foto não disponível (apagada pelo prazo ou inexistente)', { status: 404 });
  return new Response(new Uint8Array(r[0].jpeg), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store' } });
}
