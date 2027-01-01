import { sql } from '@/lib/db';
import { exigir, inteiro, registrar } from '@/lib/fundac/servidor';

export const dynamic = 'force-dynamic';

export async function GET() {
  const acesso = await exigir('ver_ocorrencias');
  if (acesso instanceof Response) return acesso;
  const ocorrencias = await sql`
    select o.id, o.titulo, o.situacao, o.criado_em, o.atualizado_em, u.nome as criado_por,
      (select coalesce(json_agg(json_build_object('id', a.id, 'tipo', a.tipo, 'descricao', a.descricao, 'criado_em', a.criado_em) order by a.criado_em), '[]') from fundac_alertas a where a.ocorrencia_id = o.id) as alertas
    from fundac_ocorrencias o left join fundac_usuarios u on u.id = o.criado_por
    where o.teste = ${acesso.ambiente === 'teste'} order by o.criado_em desc limit 200`;
  return Response.json({ ocorrencias });
}

/** Abre uma ocorrência a partir de um alerta (a foto do alerta deixa de ser apagada pelo prazo). */
export async function POST(req: Request) {
  const acesso = await exigir('editar_ocorrencias');
  if (acesso instanceof Response) return acesso;
  const { alertaId, titulo } = (await req.json().catch(() => ({}))) as { alertaId?: number; titulo?: string };
  const aid = inteiro(alertaId);
  const teste = acesso.ambiente === 'teste';
  const a = aid ? await sql<{ tipo: string; descricao: string }[]>`select tipo, descricao from fundac_alertas where id = ${aid} and teste = ${teste}` : [];
  const t = String(titulo ?? '').trim().slice(0, 120) || (a[0] ? `${a[0].tipo} · ${a[0].descricao}` : '');
  if (!t) return Response.json({ erro: 'Dê um título para a ocorrência.' }, { status: 400 });
  const r = await sql<{ id: number }[]>`insert into fundac_ocorrencias (titulo, teste, criado_por) values (${t}, ${teste}, ${acesso.usuario.id}) returning id`;
  if (aid && a[0]) await sql`update fundac_alertas set ocorrencia_id = ${r[0].id} where id = ${aid}`;
  await registrar(acesso.usuario.id, 'abriu ocorrência', t, { id: r[0].id, alerta: aid });
  // Só avisa a equipe no painel. Nunca aciona polícia nem ninguém de fora sozinho.
  await sql`select pg_notify('fundac_eventos', ${JSON.stringify({ tipo: 'ocorrencia', id: r[0].id, teste, titulo: t })})`;
  return Response.json({ id: r[0].id });
}
