import { sql } from '@/lib/db';
import { exigir } from '@/lib/fundac/servidor';

export const dynamic = 'force-dynamic';

export async function GET() {
  const acesso = await exigir('ver_historico');
  if (acesso instanceof Response) return acesso;
  const historico = await sql`
    select h.id, h.acao, h.alvo, h.detalhes, h.criado_em, u.nome as usuario
    from fundac_historico h left join fundac_usuarios u on u.id = h.usuario_id order by h.criado_em desc limit 300`;
  return Response.json({ historico });
}
