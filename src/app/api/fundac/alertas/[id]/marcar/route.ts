// Marcação "certo" / "errado": guarda quem marcou, quando e uma cópia da foto (para ajustar a IA depois).
import { sql } from '@/lib/db';
import { exigir, inteiro, registrar } from '@/lib/fundac/servidor';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('marcar_alertas');
  if (acesso instanceof Response) return acesso;
  const id = inteiro((await params).id);
  const { resultado } = (await req.json().catch(() => ({}))) as { resultado?: string };
  if (!id || (resultado !== 'certo' && resultado !== 'errado')) return Response.json({ erro: 'Pedido inválido.' }, { status: 400 });
  const a = await sql<{ id: number; objeto: unknown }[]>`select id, objeto from fundac_alertas where id = ${id} and teste = ${acesso.ambiente === 'teste'}`;
  if (!a[0]) return Response.json({ erro: 'Alerta não encontrado.' }, { status: 404 });
  await sql`
    insert into fundac_marcacoes (alerta_id, usuario_id, resultado, jpeg, objeto)
    select ${id}, ${acesso.usuario.id}, ${resultado}, (select jpeg from fundac_fotos where alerta_id = ${id}), a.objeto from fundac_alertas a where a.id = ${id}`;
  await sql`update fundac_alertas set status = ${resultado === 'certo' ? 'confirmado' : 'descartado'} where id = ${id} and status in ('aberto', 'confirmado', 'descartado')`;
  await registrar(acesso.usuario.id, resultado === 'certo' ? 'marcou alerta como certo' : 'marcou alerta como errado', `alerta ${id}`);
  return Response.json({ ok: true });
}
