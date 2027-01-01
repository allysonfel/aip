// Foto da passagem de veículo (?tipo=veiculo|placa): só para quem pode buscar placas, e só do modo atual.
import { sql } from '@/lib/db';
import { exigir, inteiro } from '@/lib/fundac/servidor';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('ver_alertas');
  if (acesso instanceof Response) return acesso;
  const id = inteiro((await params).id);
  const tipo = new URL(req.url).searchParams.get('tipo') === 'placa' ? 'placa' : 'veiculo';
  if (!id) return new Response('Não encontrado', { status: 404 });
  const r = await sql<{ jpeg: Buffer }[]>`
    select f.jpeg from fundac_veiculo_fotos f join fundac_veiculos v on v.id = f.veiculo_id
    where f.veiculo_id = ${id} and f.tipo = ${tipo} and v.teste = ${acesso.ambiente === 'teste'}`;
  if (!r[0]) return new Response('Foto não disponível (apagada pelo prazo ou inexistente)', { status: 404 });
  return new Response(new Uint8Array(r[0].jpeg), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store' } });
}
