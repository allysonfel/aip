// Vídeos de teste. O arquivo vai direto para o volume do motor (convertido para 15 q/s, até 1280 px),
// e aqui fica só o cadastro: nome, origem, licença e autor.
import { sql } from '@/lib/db';
import { exigir, motor, registrar } from '@/lib/fundac/servidor';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 900;

export async function GET() {
  const acesso = await exigir('gerenciar_cameras');
  if (acesso instanceof Response) return acesso;
  const videos = await sql`
    select v.id, v.nome, v.duracao_s, v.largura, v.altura, v.origem, v.licenca, v.autor, v.observacao, v.criado_em, u.nome as enviado_por,
      (select count(*)::int from fundac_cameras c where c.video_id = v.id) as cameras
    from fundac_videos v left join fundac_usuarios u on u.id = v.enviado_por order by v.criado_em desc`;
  return Response.json({ videos });
}

export async function POST(req: Request) {
  const acesso = await exigir('gerenciar_cameras');
  if (acesso instanceof Response) return acesso;
  const tamanho = Number(req.headers.get('content-length') || 0);
  if (!req.body || !tamanho) return Response.json({ erro: 'Envie o arquivo do vídeo.' }, { status: 400 });
  if (tamanho > 600 * 1024 * 1024) return Response.json({ erro: 'O vídeo passa de 600 MB.' }, { status: 413 });
  const nomeArquivo = decodeURIComponent(req.headers.get('x-nome') || 'video.mp4').slice(0, 120);
  const r = await motor('/videos', {
    method: 'POST',
    body: req.body,
    headers: { 'Content-Length': String(tamanho), 'X-Nome': encodeURIComponent(nomeArquivo), 'Content-Type': 'application/octet-stream' },
    // @ts-expect-error -- necessário para enviar o corpo em partes (Node)
    duplex: 'half',
  });
  const j = (await r.json().catch(() => ({}))) as { arquivo?: string; largura?: number; altura?: number; duracao?: number; recortado?: boolean; erro?: string };
  if (!r.ok || !j.arquivo) return Response.json({ erro: j.erro || 'O motor não aceitou o vídeo.' }, { status: r.status >= 400 ? r.status : 500 });
  const meta = (k: string) => (req.headers.get(k) ? decodeURIComponent(req.headers.get(k)!).slice(0, 300) : null);
  // horário em que o trecho foi gravado (opcional): as pessoas do vídeo ficam com esse horário na busca
  const io = Date.parse(meta('x-inicio-original') ?? '');
  const inicioOriginal = Number.isFinite(io) ? new Date(io).toISOString() : null;
  const nome = meta('x-titulo') || nomeArquivo.replace(/\.[a-z0-9]+$/i, '');
  const obs = [meta('x-observacao'), j.recortado ? 'Vídeo em pé: o centro foi recortado em 16:9 na importação.' : null].filter(Boolean).join(' ') || null;
  const ins = await sql<{ id: number }[]>`
    insert into fundac_videos (nome, arquivo, duracao_s, largura, altura, origem, licenca, autor, observacao, enviado_por, inicio_original)
    values (${nome}, ${j.arquivo}, ${j.duracao ?? null}, ${j.largura ?? null}, ${j.altura ?? null}, ${meta('x-origem')}, ${meta('x-licenca')}, ${meta('x-autor')}, ${obs}, ${acesso.usuario.id}, ${inicioOriginal})
    returning id`;
  await registrar(acesso.usuario.id, 'enviou vídeo de teste', nome, { id: ins[0].id });
  return Response.json({ id: ins[0].id, ...j });
}
