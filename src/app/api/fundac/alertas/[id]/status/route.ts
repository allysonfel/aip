// "Acionar": só registra no sistema que o operador acionou a equipe. Não liga nem manda mensagem para ninguém.
import { sql } from '@/lib/db';
import { exigir, inteiro, registrar } from '@/lib/fundac/servidor';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('marcar_alertas');
  if (acesso instanceof Response) return acesso;
  const id = inteiro((await params).id);
  const { status } = (await req.json().catch(() => ({}))) as { status?: string };
  if (!id || status !== 'acionado') return Response.json({ erro: 'Pedido inválido.' }, { status: 400 });
  const r = await sql`update fundac_alertas set status = 'acionado' where id = ${id} and teste = ${acesso.ambiente === 'teste'} returning id`;
  if (!r.length) return Response.json({ erro: 'Alerta não encontrado.' }, { status: 404 });
  await registrar(acesso.usuario.id, 'marcou alerta como acionado', `alerta ${id}`);
  return Response.json({ ok: true });
}
