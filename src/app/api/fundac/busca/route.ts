// Busca pela aparência: pela roupa (cor de cima, cor de baixo, mochila/bolsa, chapéu/boné, câmera, dia e horário)
// ou "buscar parecidas" a partir de uma pessoa que já apareceu. Só perfis autorizados; tudo vai para o histórico.
// A semelhança é alta, média ou baixa: nunca diz que é a mesma pessoa com certeza.
import { sql } from '@/lib/db';
import { CORES, CORES_CALCA, combinaCalca, combinaCor, cosseno, media, niveisParecidas, nivelRoupa, notaParecida, notaRoupa, passagemPossivel, semCamera, type Pessoa } from '@/lib/fundac/busca';
import { camerasDoModo, carregarPessoas, guardarBusca, mediasDasCameras, pessoaPorId } from '@/lib/fundac/buscaServidor';
import { exigir, inteiro, registrar } from '@/lib/fundac/servidor';

export const dynamic = 'force-dynamic';

const MAX_RESULTADOS = 60;
const PESO_COR_ORDEM = 0.3;
const PESO_CALCA_PAREC = 0.25;

export async function GET() {
  const acesso = await exigir('buscar_pessoas');
  if (acesso instanceof Response) return acesso;
  const teste = acesso.ambiente === 'teste';
  const cameras = await camerasDoModo(teste);
  const r = await sql<{ n: number; de: string | null; ate: string | null }[]>`
    select count(*)::int as n, min(entrou_em) as de, max(saiu_em) as ate from fundac_pessoas where teste = ${teste}`;
  return Response.json({ cameras: cameras.map((c) => ({ id: c.id, nome: c.nome })), cores: CORES, cores_calca: CORES_CALCA, total: r[0]?.n ?? 0, de: r[0]?.de ?? null, ate: r[0]?.ate ?? null });
}

type Corpo = {
  tipo?: 'roupa' | 'parecidas';
  cima?: string; baixo?: string; mochila?: boolean; chapeu?: boolean;
  cameras?: number[]; de?: string; ate?: string;
  pessoaId?: number; trajetoId?: number;
};

const saida = (p: Pessoa, nota: number, nivel: string) => ({
  id: p.id, camera_id: p.camera_id, camera: p.camera_nome, entrou_em: p.entrou_em, saiu_em: p.saiu_em,
  cor_cima: p.cor_cima, cor_baixo: p.cor_baixo, mochila_bolsa: p.mochila_bolsa, chapeu_bone: p.chapeu_bone, fotos: p.fotos,
  nota: Math.round(nota * 1000) / 1000, semelhanca: nivel,
});

export async function POST(req: Request) {
  const acesso = await exigir('buscar_pessoas');
  if (acesso instanceof Response) return acesso;
  const teste = acesso.ambiente === 'teste';
  const b = (await req.json().catch(() => ({}))) as Corpo;
  const cams = Array.isArray(b.cameras) ? b.cameras.map(inteiro).filter((x): x is number => x != null) : null;
  const cor = (v: unknown) => (typeof v === 'string' && (CORES as readonly string[]).includes(v) ? v : undefined);
  const calca = (v: unknown) => (typeof v === 'string' && (CORES_CALCA as readonly string[]).includes(v) ? v : undefined);

  if (b.tipo === 'parecidas') {
    const pid = inteiro(b.pessoaId);
    const ref = pid ? await pessoaPorId(pid, teste) : null;
    if (!ref) return Response.json({ erro: 'Pessoa não encontrada (pode ter sido apagada pelo prazo).' }, { status: 404 });
    // com trajeto: usa também as passagens já confirmadas e tira as recusadas
    let confirmadas: Pessoa[] = [];
    const fora = new Set<number>([ref.id]);
    const tid = inteiro(b.trajetoId);
    if (tid) {
      const itens = await sql<{ pessoa_id: number; decisao: string }[]>`
        select i.pessoa_id, i.decisao from fundac_trajeto_itens i join fundac_trajetos t on t.id = i.trajeto_id where t.id = ${tid} and t.teste = ${teste}`;
      for (const i of itens) fora.add(Number(i.pessoa_id));
      const ids = itens.filter((i) => i.decisao === 'mesma').map((i) => Number(i.pessoa_id));
      confirmadas = (await Promise.all(ids.map((i) => pessoaPorId(i, teste)))).filter((x): x is Pessoa => !!x);
    }
    const base = [ref, ...confirmadas];
    const alvo = { ...ref, resumo: media(base.map((p) => p.resumo)) };
    const cameras = new Map((await camerasDoModo(teste)).map((c) => [c.id, c]));
    const todas = await carregarPessoas(teste, { de: b.de, ate: b.ate }, cams);
    // Com vetor do SigLIP (passagens novas): compara sem o "jeito" de cada câmera. Sem vetor: cores por faixa (antigo).
    const medias = await mediasDasCameras(teste, [...new Set([...todas, ...base].map((p) => p.camera_id))]);
    const vBase = base.filter((p) => p.vetor).map((p) => semCamera(p.vetor!, medias.get(p.camera_id)));
    // Nota: a foto de base (partida ou confirmada) mais parecida com a passagem. Assim cada foto confirmada de outro ângulo
    // ajuda a achar a pessoa naquele ângulo (a média das fotos apagava essa vantagem). Ordem: nota + concordância das cores.
    const nota = (p: Pessoa) => {
      if (!vBase.length || !p.vetor) { const n = notaParecida(alvo, p); return { n, ordem: n, antiga: true }; }
      const vp = semCamera(p.vetor, medias.get(p.camera_id));
      const n = Math.max(...vBase.map((v) => cosseno(v, vp)));
      // cores de todas as passagens de base; a calça pesa menos que a parte de cima
      const cores = base.reduce((a, q) => a + combinaCor(q.cor_cima, p.cor_cima, p.cor_cima_2) + PESO_CALCA_PAREC * combinaCalca(q.cor_baixo, p.cor_baixo, p.cor_baixo_2), 0) / base.length;
      return { n, ordem: n + PESO_COR_ORDEM * cores, antiga: false };
    };
    const ordenada = todas
      .filter((p) => !fora.has(p.id) && base.every((q) => passagemPossivel(q, p, cameras).ok))
      .map((p) => ({ p, camera_id: p.camera_id, ...nota(p) }))
      .sort((x, y) => Number(x.antiga) - Number(y.antiga) || y.ordem - x.ordem)
      .slice(0, MAX_RESULTADOS);
    const niveis = niveisParecidas(ordenada, new Set(base.map((q) => q.camera_id)));
    const lista = ordenada.map(({ p, n }, k) => ({ p, nota: n, nivel: niveis[k] }));
    const filtros = { pessoaId: ref.id, trajetoId: tid ?? null, cameras: cams, de: b.de ?? null, ate: b.ate ?? null };
    await guardarBusca(acesso.usuario.id, teste, 'parecidas', filtros, lista.length);
    await registrar(acesso.usuario.id, 'buscou pessoas parecidas', `passagem ${ref.id} · ${ref.camera_nome ?? ''}`, filtros);
    return Response.json({ referencia: saida(ref, 1, 'alta'), resultados: lista.map(({ p, nota, nivel }) => saida(p, nota, nivel)) });
  }

  const f = { cima: cor(b.cima), baixo: calca(b.baixo), mochila: b.mochila === true, chapeu: b.chapeu === true };
  const todas = await carregarPessoas(teste, { de: b.de, ate: b.ate }, cams);
  // a calça não filtra: só ordena (quem está com "não visível" continua na lista)
  const lista = todas
    .map((p) => ({ p, ...notaRoupa(p, f) }))
    .filter((x) => x.filtro >= 0.3)
    .sort((x, y) => y.ordem - x.ordem || Date.parse(y.p.entrou_em) - Date.parse(x.p.entrou_em))
    .slice(0, MAX_RESULTADOS);
  const filtros = { ...f, cameras: cams, de: b.de ?? null, ate: b.ate ?? null };
  await guardarBusca(acesso.usuario.id, teste, 'roupa', filtros, lista.length);
  const texto = [f.cima && `cima ${f.cima}`, f.baixo && `baixo ${f.baixo}`, f.mochila && 'mochila/bolsa', f.chapeu && 'chapéu/boné'].filter(Boolean).join(', ') || 'sem filtro de roupa';
  await registrar(acesso.usuario.id, 'buscou pela roupa', texto, filtros);
  return Response.json({ resultados: lista.map(({ p, nota }) => saida(p, nota, nivelRoupa(nota))) });
}
