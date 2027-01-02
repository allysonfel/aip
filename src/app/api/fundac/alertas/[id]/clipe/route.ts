// Vídeo curto do alerta de fumaça e fogo (os segundos antes do aviso): só para quem está logado e pode ver alertas, e só do modo atual.
import { sql } from '@/lib/db';
import { exigir, inteiro } from '@/lib/fundac/servidor';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('ver_alertas');
  if (acesso instanceof Response) return acesso;
  const id = inteiro((await params).id);
  if (!id) return new Response('Não encontrado', { status: 404 });
  const r = await sql<{ mp4: Buffer }[]>`
    select v.mp4 from fundac_fogo_clipes v join fundac_alertas a on a.id = v.alerta_id where v.alerta_id = ${id} and a.teste = ${acesso.ambiente === 'teste'}`;
  if (!r[0]) return new Response('Vídeo não disponível (apagado pelo prazo ou inexistente)', { status: 404 });
  const dados = new Uint8Array(r[0].mp4);
  const total = dados.length;
  const base = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-store' };
  // o Safari do iPhone pede o vídeo por partes (Range)
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') ?? '');
  if (m && (m[1] || m[2])) {
    let ini = m[1] ? Number(m[1]) : Math.max(0, total - Number(m[2]));
    let fim = m[1] && m[2] ? Math.min(Number(m[2]), total - 1) : total - 1;
    if (ini >= total || ini > fim) return new Response(null, { status: 416, headers: { ...base, 'Content-Range': `bytes */${total}` } });
    ini = Math.max(0, ini); fim = Math.max(ini, fim);
    return new Response(dados.slice(ini, fim + 1), { status: 206, headers: { ...base, 'Content-Range': `bytes ${ini}-${fim}/${total}`, 'Content-Length': String(fim - ini + 1) } });
  }
  return new Response(dados, { headers: { ...base, 'Content-Length': String(total) } });
}
