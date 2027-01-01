// Prazo para apagar fotos de alertas comuns (as de ocorrências não encerradas ficam).
import { sql } from '@/lib/db';
import { exigir, registrar } from '@/lib/fundac/servidor';

export const dynamic = 'force-dynamic';

export async function GET() {
  const acesso = await exigir('configurar');
  if (acesso instanceof Response) return acesso;
  const r = await sql<{ valor: number }[]>`select valor from fundac_config where chave = 'retencao_fotos_dias'`;
  return Response.json({ retencaoFotosDias: Number(r[0]?.valor ?? 30) });
}

export async function PATCH(req: Request) {
  const acesso = await exigir('configurar');
  if (acesso instanceof Response) return acesso;
  const { retencaoFotosDias } = (await req.json().catch(() => ({}))) as { retencaoFotosDias?: number };
  const d = Number(retencaoFotosDias);
  if (!Number.isInteger(d) || d < 1 || d > 365) return Response.json({ erro: 'Use de 1 a 365 dias.' }, { status: 400 });
  await sql`insert into fundac_config (chave, valor, atualizado_em) values ('retencao_fotos_dias', ${sql.json(d)}, now())
            on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()`;
  await registrar(acesso.usuario.id, 'alterou prazo das fotos', `${d} dias`);
  return Response.json({ ok: true });
}
