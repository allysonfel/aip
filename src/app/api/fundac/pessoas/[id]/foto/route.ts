// Foto de uma passagem (recorte do corpo): só para quem pode buscar, e só do modo atual. ?n=0..2
import { sql } from '@/lib/db';
import { exigir, inteiro } from '@/lib/fundac/servidor';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('buscar_pessoas');
  if (acesso instanceof Response) return acesso;
  const id = inteiro((await params).id);
  const n = Math.max(0, Math.min(2, Number(new URL(req.url).searchParams.get('n')) || 0));
  if (!id) return new Response('Não encontrado', { status: 404 });
  const r = await sql<{ jpeg: Buffer }[]>`
    select f.jpeg from fundac_pessoa_fotos f join fundac_pessoas p on p.id = f.pessoa_id
    where f.pessoa_id = ${id} and f.ordem = ${n} and p.teste = ${acesso.ambiente === 'teste'}`;
  if (!r[0]) return new Response('Foto não disponível (apagada pelo prazo ou inexistente)', { status: 404 });
  return new Response(new Uint8Array(r[0].jpeg), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store' } });
}
