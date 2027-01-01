// Prazos: fotos de alertas comuns (as de ocorrências não encerradas ficam) e passagens da busca pela aparência.
import { sql } from '@/lib/db';
import { exigir, registrar } from '@/lib/fundac/servidor';

export const dynamic = 'force-dynamic';

export async function GET() {
  const acesso = await exigir('configurar');
  if (acesso instanceof Response) return acesso;
  const r = await sql<{ chave: string; valor: number }[]>`select chave, valor from fundac_config where chave in ('retencao_fotos_dias', 'retencao_pessoas_dias', 'retencao_veiculos_dias')`;
  const v = (k: string, p: number) => Number(r.find((x) => x.chave === k)?.valor ?? p);
  return Response.json({ retencaoFotosDias: v('retencao_fotos_dias', 30), retencaoPessoasDias: v('retencao_pessoas_dias', 7), retencaoVeiculosDias: v('retencao_veiculos_dias', 30) });
}

export async function PATCH(req: Request) {
  const acesso = await exigir('configurar');
  if (acesso instanceof Response) return acesso;
  const { retencaoFotosDias, retencaoPessoasDias, retencaoVeiculosDias } = (await req.json().catch(() => ({}))) as { retencaoFotosDias?: number; retencaoPessoasDias?: number; retencaoVeiculosDias?: number };
  if (retencaoVeiculosDias !== undefined) {
    // passagens de veículos (leitura de placas): o que virou ocorrência fica
    const dv = Number(retencaoVeiculosDias);
    if (!Number.isInteger(dv) || dv < 1 || dv > 365) return Response.json({ erro: 'Use de 1 a 365 dias.' }, { status: 400 });
    await sql`insert into fundac_config (chave, valor, atualizado_em) values ('retencao_veiculos_dias', ${sql.json(dv)}, now())
              on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()`;
    await registrar(acesso.usuario.id, 'alterou prazo das placas', `${dv} dias`);
    return Response.json({ ok: true });
  }
  if (retencaoPessoasDias !== undefined) {
    // passagens de pessoas (busca pela aparência): as que viraram ocorrência ficam
    const dp = Number(retencaoPessoasDias);
    if (!Number.isInteger(dp) || dp < 1 || dp > 90) return Response.json({ erro: 'Use de 1 a 90 dias.' }, { status: 400 });
    await sql`insert into fundac_config (chave, valor, atualizado_em) values ('retencao_pessoas_dias', ${sql.json(dp)}, now())
              on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()`;
    await registrar(acesso.usuario.id, 'alterou prazo da busca pela aparência', `${dp} dias`);
    if (retencaoFotosDias === undefined) return Response.json({ ok: true });
  }
  const d = Number(retencaoFotosDias);
  if (!Number.isInteger(d) || d < 1 || d > 365) return Response.json({ erro: 'Use de 1 a 365 dias.' }, { status: 400 });
  await sql`insert into fundac_config (chave, valor, atualizado_em) values ('retencao_fotos_dias', ${sql.json(d)}, now())
            on conflict (chave) do update set valor = excluded.valor, atualizado_em = now()`;
  await registrar(acesso.usuario.id, 'alterou prazo das fotos', `${d} dias`);
  return Response.json({ ok: true });
}
