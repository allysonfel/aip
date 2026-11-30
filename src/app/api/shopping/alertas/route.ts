import { getSessaoAtual } from '@/lib/sessaoServidor';
import { podeVer } from '@/lib/shopping/permissoes';
import { alertasNovosDesde, contarAbertos } from '@/lib/shopping/segurancaDb';

// Sino do painel: alertas novos desde um instante (para som e notificação do navegador).
export async function GET(req: Request) {
  const eu = await getSessaoAtual();
  if (!eu || !podeVer(eu, 'seg-alertas')) return Response.json({ novos: [], abertos: 0 }, { status: 401 });
  const desde = Number(new URL(req.url).searchParams.get('desde')) || Date.now() - 60000;
  const [novos, abertos] = await Promise.all([alertasNovosDesde(eu.empresaId, new Date(desde)), contarAbertos(eu.empresaId)]);
  return Response.json({ agora: Date.now(), abertos, novos: novos.map((n) => ({ id: n.id, titulo: n.titulo, prioridade: n.prioridade, em: n.criado_em.getTime() })) }, { headers: { 'Cache-Control': 'no-store' } });
}
