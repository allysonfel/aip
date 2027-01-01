import { sql } from '@/lib/db';
import { exigir, inteiro, registrar } from '@/lib/fundac/servidor';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('editar_ocorrencias');
  if (acesso instanceof Response) return acesso;
  const id = inteiro((await params).id);
  const { situacao } = (await req.json().catch(() => ({}))) as { situacao?: string };
  if (!id || !['aberta', 'em_analise', 'encaminhada', 'encerrada'].includes(String(situacao))) return Response.json({ erro: 'Pedido inválido.' }, { status: 400 });
  const r = await sql<{ titulo: string }[]>`update fundac_ocorrencias set situacao = ${situacao!}, atualizado_em = now() where id = ${id} and teste = ${acesso.ambiente === 'teste'} returning titulo`;
  if (!r[0]) return Response.json({ erro: 'Ocorrência não encontrada.' }, { status: 404 });
  await registrar(acesso.usuario.id, 'mudou situação da ocorrência', r[0].titulo, { id, situacao });
  return Response.json({ ok: true });
}
