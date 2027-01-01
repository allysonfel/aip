// Correção da placa pelo operador: a leitura original da IA fica guardada, com quem corrigiu e quando.
import { sql } from '@/lib/db';
import { padraoDe } from '@/lib/fundac/placas';
import { exigir, inteiro, registrar } from '@/lib/fundac/servidor';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('corrigir_placas');
  if (acesso instanceof Response) return acesso;
  const id = inteiro((await params).id);
  const teste = acesso.ambiente === 'teste';
  const b = (await req.json().catch(() => ({}))) as { placa?: string | null };
  const r = await sql<{ placa_lida: string; placa_corrigida: string | null }[]>`select placa_lida, placa_corrigida from fundac_veiculos where id = ${id ?? 0} and teste = ${teste}`;
  if (!id || !r[0]) return Response.json({ erro: 'Passagem não encontrada (pode ter sido apagada pelo prazo).' }, { status: 404 });
  let nova: string | null = null;
  if (b.placa != null && String(b.placa).trim()) {
    nova = String(b.placa).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (nova.length < 5 || nova.length > 8) return Response.json({ erro: 'Digite a placa com 7 caracteres (ex.: ABC1234 ou ABC1D23).' }, { status: 400 });
  }
  await sql`update fundac_veiculos set placa_corrigida = ${nova}, corrigido_por = ${acesso.usuario.id}, corrigido_em = now() where id = ${id}`;
  await registrar(acesso.usuario.id, nova ? 'corrigiu placa' : 'desfez correção de placa', nova ?? r[0].placa_lida, {
    veiculo: id, leitura_original: r[0].placa_lida || 'não legível', antes: r[0].placa_corrigida, depois: nova, padrao: nova ? padraoDe(nova) ?? 'fora do padrão brasileiro' : null,
  });
  return Response.json({ ok: true });
}
