// Vídeo ao vivo com a marcação da IA (MJPEG do motor, pela rede interna). Só logado e só câmera do modo atual.
import { sql } from '@/lib/db';
import { exigir, inteiro, motor } from '@/lib/fundac/servidor';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('ver_cameras');
  if (acesso instanceof Response) return acesso;
  const id = inteiro((await params).id);
  const ok = await sql`select 1 from fundac_cameras where id = ${id ?? 0} and teste = ${acesso.ambiente === 'teste'}`;
  if (!id || !ok.length) return new Response('Não encontrado', { status: 404 });
  const u = new URL(req.url);
  const w = Math.min(1280, Math.max(0, Number(u.searchParams.get('w')) || 0));
  const r = await motor(`/ao-vivo/${id}.mjpg?w=${w}&q=70`, { signal: req.signal });
  if (!r.ok || !r.body) return new Response('Vídeo indisponível', { status: 503 });
  return new Response(r.body, {
    headers: { 'Content-Type': r.headers.get('content-type') ?? 'multipart/x-mixed-replace; boundary=quadro', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' },
  });
}
