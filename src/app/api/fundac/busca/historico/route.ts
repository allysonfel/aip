// Histórico das buscas: quem buscou, o quê e quando (só quem pode ver o histórico).
import { sql } from '@/lib/db';
import { exigir } from '@/lib/fundac/servidor';

export const dynamic = 'force-dynamic';

export async function GET() {
  const acesso = await exigir('ver_historico');
  if (acesso instanceof Response) return acesso;
  const buscas = await sql`
    select b.id, b.tipo, b.filtros, b.resultados, b.criado_em, u.nome as usuario
    from fundac_buscas b left join fundac_usuarios u on u.id = b.usuario_id
    where b.teste = ${acesso.ambiente === 'teste'} order by b.criado_em desc limit 200`;
  return Response.json({ buscas });
}
