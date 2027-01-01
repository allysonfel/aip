// Alterar ou tirar uma placa da Lista Fundac (só admin). Tirar = desativar: o registro e os alertas ficam no histórico.
import { sql } from '@/lib/db';
import { exigir, inteiro, registrar } from '@/lib/fundac/servidor';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('gerenciar_lista');
  if (acesso instanceof Response) return acesso;
  const id = inteiro((await params).id);
  const teste = acesso.ambiente === 'teste';
  const r = await sql<{ placa: string }[]>`select placa from fundac_placas_atencao where id = ${id ?? 0} and teste = ${teste}`;
  if (!id || !r[0]) return Response.json({ erro: 'Placa não encontrada na lista.' }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as { motivo?: string; valida_ate?: string | null; ativa?: boolean };
  const mudou: Record<string, unknown> = {};
  if (typeof b.motivo === 'string' && b.motivo.trim()) { await sql`update fundac_placas_atencao set motivo = ${b.motivo.trim().slice(0, 200)} where id = ${id}`; mudou.motivo = b.motivo.trim(); }
  if (b.valida_ate !== undefined) {
    const v = b.valida_ate && !Number.isNaN(Date.parse(b.valida_ate)) ? new Date(b.valida_ate).toISOString() : null;
    await sql`update fundac_placas_atencao set valida_ate = ${v} where id = ${id}`;
    mudou.valida_ate = v ?? 'sem prazo';
  }
  if (typeof b.ativa === 'boolean') { await sql`update fundac_placas_atencao set ativa = ${b.ativa} where id = ${id}`; mudou.ativa = b.ativa; }
  await sql`update fundac_placas_atencao set atualizado_em = now() where id = ${id}`;
  await registrar(acesso.usuario.id, 'alterou placa em atenção', r[0].placa, { id, ...mudou });
  return Response.json({ ok: true });
}
