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
  const { alertaId, veiculoId, titulo } = (await req.json().catch(() => ({}))) as { alertaId?: number; veiculoId?: number; titulo?: string };
  const aid = inteiro(alertaId);
  const teste = acesso.ambiente === 'teste';
  const a = aid ? await sql<{ tipo: string; descricao: string; veiculo_id: number | null }[]>`select tipo, descricao, veiculo_id from fundac_alertas where id = ${aid} and teste = ${teste}` : [];
  // passagem de veículo (leitura de placas): virar ocorrência guarda a passagem além do prazo
  const vid = inteiro(veiculoId) ?? (a[0]?.veiculo_id ? Number(a[0].veiculo_id) : null);
  const v = vid ? await sql<{ placa: string; camera: string | null }[]>`select coalesce(placa_corrigida, nullif(placa_lida, ''), 'não legível') as placa, camera_nome as camera from fundac_veiculos where id = ${vid} and teste = ${teste}` : [];
  const t = String(titulo ?? '').trim().slice(0, 120) || (a[0] ? `${a[0].tipo} · ${a[0].descricao}` : v[0] ? `Veículo ${v[0].placa}${v[0].camera ? ` · ${v[0].camera}` : ''}` : '');
  if (!t) return Response.json({ erro: 'Dê um título para a ocorrência.' }, { status: 400 });
  const r = await sql<{ id: number }[]>`insert into fundac_ocorrencias (titulo, teste, criado_por) values (${t}, ${teste}, ${acesso.usuario.id}) returning id`;
  if (aid && a[0]) await sql`update fundac_alertas set ocorrencia_id = ${r[0].id} where id = ${aid}`;
  if (vid && v[0]) await sql`update fundac_veiculos set ocorrencia_id = ${r[0].id} where id = ${vid} and ocorrencia_id is null`;
  await registrar(acesso.usuario.id, 'abriu ocorrência', t, { id: r[0].id, alerta: aid, veiculo: vid });
  // Só avisa a equipe no painel. Nunca aciona polícia nem ninguém de fora sozinho.
  await sql`select pg_notify('fundac_eventos', ${JSON.stringify({ tipo: 'ocorrencia', id: r[0].id, teste, titulo: t })})`;
  return Response.json({ id: r[0].id });
}
