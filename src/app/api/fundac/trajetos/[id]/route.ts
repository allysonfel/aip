// Um trajeto: linha do tempo e caminho no mapa só com as passagens confirmadas pelo operador.
// Passagens impossíveis (duas câmeras distantes no mesmo instante, rápido demais a pé) são descartadas
// e mostradas com o motivo. Câmeras que enxergam a mesma área podem coincidir.
import { sql } from '@/lib/db';
import { passagemPossivel, type Pessoa } from '@/lib/fundac/busca';
import { camerasDoModo, pessoaPorId } from '@/lib/fundac/buscaServidor';
import { exigir, inteiro, registrar } from '@/lib/fundac/servidor';

export const dynamic = 'force-dynamic';

async function carregar(id: number, teste: boolean) {
  const t = await sql<{ id: number; titulo: string; referencia_id: number | null; ocorrencia_id: number | null; criado_em: string }[]>`
    select id, titulo, referencia_id, ocorrencia_id, criado_em from fundac_trajetos where id = ${id} and teste = ${teste}`;
  return t[0] ?? null;
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('buscar_pessoas');
  if (acesso instanceof Response) return acesso;
  const teste = acesso.ambiente === 'teste';
  const id = inteiro((await params).id);
  const t = id ? await carregar(id, teste) : null;
  if (!t) return Response.json({ erro: 'Trajeto não encontrado.' }, { status: 404 });
  const ref = t.referencia_id ? await pessoaPorId(Number(t.referencia_id), teste) : null;
  const itens = await sql<{ pessoa_id: number; decisao: 'mesma' | 'outra'; semelhanca: number | null; decidido_em: string; usuario: string | null }[]>`
    select i.pessoa_id, i.decisao, i.semelhanca, i.decidido_em, u.nome as usuario from fundac_trajeto_itens i left join fundac_usuarios u on u.id = i.usuario_id
    where i.trajeto_id = ${id} order by i.decidido_em`;
  const cameras = await camerasDoModo(teste);
  const porId = new Map(cameras.map((c) => [c.id, c]));
  const confirmadas = (await Promise.all(itens.filter((i) => i.decisao === 'mesma').map((i) => pessoaPorId(Number(i.pessoa_id), teste)))).filter((x): x is Pessoa => !!x);
  // a referência é a âncora; as mais próximas no tempo entram primeiro; a que contradiz as já aceitas é descartada
  const validas: Pessoa[] = ref ? [ref] : [];
  const descartadas: { id: number; motivo: string }[] = [];
  const t0 = ref ? Date.parse(ref.entrou_em) : 0;
  for (const p of [...confirmadas].sort((a, b) => Math.abs(Date.parse(a.entrou_em) - t0) - Math.abs(Date.parse(b.entrou_em) - t0))) {
    const conflito = validas.map((q) => passagemPossivel(q, p, porId)).find((r) => !r.ok);
    if (conflito) descartadas.push({ id: p.id, motivo: conflito.motivo ?? 'passagem impossível' });
    else validas.push(p);
  }
  validas.sort((a, b) => Date.parse(a.entrou_em) - Date.parse(b.entrou_em));
  const resumir = (p: Pessoa) => ({ id: p.id, camera_id: p.camera_id, camera: p.camera_nome, entrou_em: p.entrou_em, saiu_em: p.saiu_em, cor_cima: p.cor_cima, cor_baixo: p.cor_baixo, mochila_bolsa: p.mochila_bolsa, chapeu_bone: p.chapeu_bone, fotos: p.fotos });
  return Response.json({
    trajeto: t,
    referencia: ref ? resumir(ref) : null,
    linha: validas.map((p) => ({ ...resumir(p), referencia: p.id === ref?.id })),
    descartadas: descartadas.map((d) => ({ ...d, ...resumir(confirmadas.find((p) => p.id === d.id)!) })),
    decisoes: itens,
    cameras: cameras.filter((c) => c.lat != null && c.lng != null),
  });
}

/** Confirma ("mesma"), recusa ("outra") ou desfaz a decisão sobre um resultado. Fica salvo para melhorar a busca. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('buscar_pessoas');
  if (acesso instanceof Response) return acesso;
  const teste = acesso.ambiente === 'teste';
  const id = inteiro((await params).id);
  const t = id ? await carregar(id, teste) : null;
  if (!t) return Response.json({ erro: 'Trajeto não encontrado.' }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as { pessoaId?: number; decisao?: string; semelhanca?: number };
  const pid = inteiro(b.pessoaId);
  const p = pid ? await pessoaPorId(pid, teste) : null;
  if (!p) return Response.json({ erro: 'Passagem não encontrada.' }, { status: 404 });
  if (b.decisao === 'desfazer') {
    await sql`delete from fundac_trajeto_itens where trajeto_id = ${id} and pessoa_id = ${pid}`;
    await registrar(acesso.usuario.id, 'desfez decisão no trajeto', t.titulo, { trajeto: id, passagem: pid });
    return Response.json({ ok: true });
  }
  if (b.decisao !== 'mesma' && b.decisao !== 'outra') return Response.json({ erro: 'Decisão inválida.' }, { status: 400 });
  const sem = typeof b.semelhanca === 'number' && Number.isFinite(b.semelhanca) ? b.semelhanca : null;
  await sql`insert into fundac_trajeto_itens (trajeto_id, pessoa_id, decisao, semelhanca, usuario_id) values (${id}, ${pid}, ${b.decisao}, ${sem}, ${acesso.usuario.id})
            on conflict (trajeto_id, pessoa_id) do update set decisao = excluded.decisao, semelhanca = excluded.semelhanca, usuario_id = excluded.usuario_id, decidido_em = now()`;
  const ref = t.referencia_id ? await pessoaPorId(Number(t.referencia_id), teste) : null;
  const intervalo = ref ? Math.abs(Date.parse(p.entrou_em) - Date.parse(ref.entrou_em)) / 1000 : null;
  await sql`insert into fundac_decisoes (teste, trajeto_id, referencia_id, pessoa_id, decisao, semelhanca, mesma_camera, intervalo_s, usuario_id)
            values (${teste}, ${id}, ${t.referencia_id}, ${pid}, ${b.decisao}, ${sem}, ${ref ? ref.camera_id === p.camera_id : null}, ${intervalo}, ${acesso.usuario.id})`;
  await sql`update fundac_trajetos set atualizado_em = now() where id = ${id}`;
  await registrar(acesso.usuario.id, b.decisao === 'mesma' ? 'confirmou mesma pessoa no trajeto' : 'recusou resultado no trajeto', t.titulo, { trajeto: id, passagem: pid });
  return Response.json({ ok: true });
}

/** Transforma o trajeto em ocorrência: as passagens dele deixam de ser apagadas pelo prazo. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('editar_ocorrencias');
  if (acesso instanceof Response) return acesso;
  const teste = acesso.ambiente === 'teste';
  const id = inteiro((await params).id);
  const t = id ? await carregar(id, teste) : null;
  if (!t) return Response.json({ erro: 'Trajeto não encontrado.' }, { status: 404 });
  if (t.ocorrencia_id) return Response.json({ id: t.ocorrencia_id });
  const { titulo } = (await req.json().catch(() => ({}))) as { titulo?: string };
  const tit = String(titulo ?? '').trim().slice(0, 120) || t.titulo;
  const r = await sql<{ id: number }[]>`insert into fundac_ocorrencias (titulo, teste, criado_por) values (${tit}, ${teste}, ${acesso.usuario.id}) returning id`;
  await sql`update fundac_trajetos set ocorrencia_id = ${r[0].id}, atualizado_em = now() where id = ${id}`;
  await registrar(acesso.usuario.id, 'abriu ocorrência a partir de trajeto', tit, { ocorrencia: r[0].id, trajeto: id });
  // Só avisa a equipe no painel. Nunca aciona ninguém de fora.
  await sql`select pg_notify('fundac_eventos', ${JSON.stringify({ tipo: 'ocorrencia', id: r[0].id, teste, titulo: tit })})`;
  return Response.json({ id: r[0].id });
}
