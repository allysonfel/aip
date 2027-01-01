// Lista Fundac · placas em atenção (só o admin cadastra). Quando uma placa da lista passa, o motor cria um alerta
// na Fila (um por passagem); leitura parcial ou parecida aparece como "possível", nunca como confirmada.
import { sql } from '@/lib/db';
import { exigir, registrar } from '@/lib/fundac/servidor';

export const dynamic = 'force-dynamic';

export async function GET() {
  const acesso = await exigir('gerenciar_lista');
  if (acesso instanceof Response) return acesso;
  const lista = await sql`
    select p.id, p.placa, p.motivo, p.valida_ate, p.ativa, p.criado_em, p.atualizado_em, u.nome as criado_por,
      (p.valida_ate is not null and p.valida_ate <= now()) as vencida,
      (select count(*)::int from fundac_alertas a where a.teste = p.teste and a.tipo = 'Placa em atenção' and (a.objeto->>'lista_id')::int = p.id) as alertas
    from fundac_placas_atencao p left join fundac_usuarios u on u.id = p.criado_por
    where p.teste = ${acesso.ambiente === 'teste'} order by p.ativa desc, p.criado_em desc`;
  return Response.json({ lista });
}

export async function POST(req: Request) {
  const acesso = await exigir('gerenciar_lista');
  if (acesso instanceof Response) return acesso;
  const b = (await req.json().catch(() => ({}))) as { placa?: string; motivo?: string; valida_ate?: string | null };
  const placa = String(b.placa ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const motivo = String(b.motivo ?? '').trim().slice(0, 200);
  if (placa.length !== 7) return Response.json({ erro: 'Digite a placa com 7 caracteres (ex.: ABC1234 ou ABC1D23).' }, { status: 400 });
  if (!motivo) return Response.json({ erro: 'Escreva o motivo.' }, { status: 400 });
  const validade = b.valida_ate && !Number.isNaN(Date.parse(b.valida_ate)) ? new Date(b.valida_ate).toISOString() : null;
  const teste = acesso.ambiente === 'teste';
  const r = await sql<{ id: number }[]>`
    insert into fundac_placas_atencao (teste, placa, motivo, valida_ate, criado_por) values (${teste}, ${placa}, ${motivo}, ${validade}, ${acesso.usuario.id}) returning id`;
  await registrar(acesso.usuario.id, 'cadastrou placa em atenção', placa, { id: r[0].id, motivo, valida_ate: validade });
  return Response.json({ id: r[0].id });
}
