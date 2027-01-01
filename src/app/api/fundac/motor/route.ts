// Medida do servidor (só administrador): CPU e memória da VPS inteira e do motor, q/s de cada câmera.
import { sql } from '@/lib/db';
import { exigir, motor } from '@/lib/fundac/servidor';

export const dynamic = 'force-dynamic';

export async function GET() {
  const acesso = await exigir('configurar');
  if (acesso instanceof Response) return acesso;
  const r = await motor('/estado');
  if (r.ok) return Response.json({ aoVivo: true, ...(await r.json()) });
  const g = await sql<{ dados: Record<string, unknown>; atualizado_em: string }[]>`select dados, atualizado_em from fundac_motor where id = 1`;
  return Response.json({ aoVivo: false, ...(g[0]?.dados ?? {}), atualizado_em: g[0]?.atualizado_em ?? null });
}
