// Trajetos: o operador parte de uma passagem e confirma quais resultados são a mesma pessoa.
import { sql } from '@/lib/db';
import { pessoaPorId } from '@/lib/fundac/buscaServidor';
import { exigir, inteiro, registrar } from '@/lib/fundac/servidor';

export const dynamic = 'force-dynamic';

export async function GET() {
  const acesso = await exigir('buscar_pessoas');
  if (acesso instanceof Response) return acesso;
  const trajetos = await sql`
    select t.id, t.titulo, t.referencia_id, t.ocorrencia_id, t.criado_em, t.atualizado_em, u.nome as criado_por,
      (select count(*)::int from fundac_trajeto_itens i where i.trajeto_id = t.id and i.decisao = 'mesma') as confirmadas
    from fundac_trajetos t left join fundac_usuarios u on u.id = t.criado_por
    where t.teste = ${acesso.ambiente === 'teste'} order by t.atualizado_em desc limit 50`;
  return Response.json({ trajetos });
}

export async function POST(req: Request) {
  const acesso = await exigir('buscar_pessoas');
  if (acesso instanceof Response) return acesso;
  const teste = acesso.ambiente === 'teste';
  const { referenciaId } = (await req.json().catch(() => ({}))) as { referenciaId?: number };
  const ref = inteiro(referenciaId) ? await pessoaPorId(inteiro(referenciaId)!, teste) : null;
  if (!ref) return Response.json({ erro: 'Passagem não encontrada.' }, { status: 404 });
  const quando = new Date(ref.entrou_em).toLocaleString('pt-BR', { timeZone: 'America/Recife', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const titulo = `Trajeto a partir de ${ref.camera_nome ?? 'câmera'} · ${quando}`;
  const r = await sql<{ id: number }[]>`insert into fundac_trajetos (teste, titulo, referencia_id, criado_por) values (${teste}, ${titulo}, ${ref.id}, ${acesso.usuario.id}) returning id`;
  await registrar(acesso.usuario.id, 'começou trajeto', titulo, { trajeto: r[0].id, referencia: ref.id });
  return Response.json({ id: r[0].id });
}
