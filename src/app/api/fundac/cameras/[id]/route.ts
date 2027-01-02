import { sql } from '@/lib/db';
import { cifrar, exigir, inteiro, registrar } from '@/lib/fundac/servidor';
import { desligarOutrosTestes, enderecoValido } from '../comum';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('gerenciar_cameras');
  if (acesso instanceof Response) return acesso;
  const id = inteiro((await params).id);
  const r = await sql<{ id: number; nome: string; teste: boolean; fonte: string }[]>`select id, nome, teste, fonte from fundac_cameras where id = ${id ?? 0}`;
  const cam = r[0];
  if (!id || !cam) return Response.json({ erro: 'Câmera não encontrada.' }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as { nome?: string; area?: string; codigo_plano?: string | null; ligada?: boolean; endereco?: string; video_id?: number; lat?: number | null; lng?: number | null; mesma_area?: number[]; leitura_placas?: boolean; sentido_placas?: string | null; deteccao_fogo?: boolean; fogo_segundos?: number; fogo_ignorar?: unknown };
  const mudou: Record<string, unknown> = {};
  if (typeof b.nome === 'string' && b.nome.trim()) { await sql`update fundac_cameras set nome = ${b.nome.trim().slice(0, 80)} where id = ${id}`; mudou.nome = b.nome.trim(); }
  if (typeof b.area === 'string') { await sql`update fundac_cameras set area = ${b.area.trim().slice(0, 80)} where id = ${id}`; mudou.area = b.area.trim(); }
  if (b.codigo_plano !== undefined) { await sql`update fundac_cameras set codigo_plano = ${b.codigo_plano ? String(b.codigo_plano).slice(0, 30) : null} where id = ${id}`; mudou.codigo_plano = b.codigo_plano; }
  // posição no mapa e câmeras que enxergam a mesma área (trajeto da busca pela aparência)
  if (b.lat !== undefined || b.lng !== undefined) {
    const la = b.lat == null ? null : Number(b.lat), ln = b.lng == null ? null : Number(b.lng);
    if ((la != null && (!Number.isFinite(la) || Math.abs(la) > 90)) || (ln != null && (!Number.isFinite(ln) || Math.abs(ln) > 180))) return Response.json({ erro: 'Posição inválida.' }, { status: 400 });
    await sql`update fundac_cameras set lat = ${la}, lng = ${ln} where id = ${id}`;
    mudou.posicao = la != null && ln != null ? 'definida' : 'apagada';
  }
  // leitura de placas (etapa 4): só nas câmeras marcadas; entrada/saída só quando a câmera for configurada para isso
  if (typeof b.leitura_placas === 'boolean') { await sql`update fundac_cameras set leitura_placas = ${b.leitura_placas} where id = ${id}`; mudou.leitura_placas = b.leitura_placas; }
  if (b.sentido_placas !== undefined) {
    const s = b.sentido_placas === 'entrada' || b.sentido_placas === 'saida' ? b.sentido_placas : null;
    await sql`update fundac_cameras set sentido_placas = ${s} where id = ${id}`;
    mudou.sentido_placas = s ?? 'não configurado';
  }
  // fumaça e fogo (etapa 5): por câmera; segundos de sinal contínuo; áreas de ignorar (fogo ali não gera alerta)
  if (typeof b.deteccao_fogo === 'boolean') { await sql`update fundac_cameras set deteccao_fogo = ${b.deteccao_fogo} where id = ${id}`; mudou.deteccao_fogo = b.deteccao_fogo; }
  if (b.fogo_segundos !== undefined) {
    const s = Math.round(Number(b.fogo_segundos));
    if (!Number.isFinite(s) || s < 2 || s > 60) return Response.json({ erro: 'Tempo inválido (de 2 a 60 segundos).' }, { status: 400 });
    await sql`update fundac_cameras set fogo_segundos = ${s} where id = ${id}`;
    mudou.fogo_segundos = s;
  }
  if (b.fogo_ignorar !== undefined) {
    const areas = areasIgnorar(b.fogo_ignorar);
    if (!areas) return Response.json({ erro: 'Área de ignorar inválida (de 3 a 24 pontos, até 20 áreas).' }, { status: 400 });
    await sql`update fundac_cameras set fogo_ignorar = ${sql.json(areas)} where id = ${id}`;
    mudou.fogo_ignorar = `${areas.length} área(s): ${areas.map((a) => a.nome).join(', ') || 'nenhuma'}`;
  }
  if (Array.isArray(b.mesma_area)) {
    const ids = [...new Set(b.mesma_area.map((x) => inteiro(x)).filter((x): x is number => x != null && x !== id))].slice(0, 20);
    await sql`update fundac_cameras set mesma_area = ${ids} where id = ${id}`;
    mudou.mesma_area = ids;
  }
  if (b.endereco !== undefined) {
    // Trocar o endereço transforma o vídeo de teste em câmera real (passa para o modo Real).
    if (!enderecoValido(b.endereco)) return Response.json({ erro: 'Endereço de vídeo inválido (começa com rtsp://).' }, { status: 400 });
    await sql`update fundac_cameras set fonte = 'rtsp', endereco_cifrado = ${cifrar(b.endereco.trim())}, video_id = null, teste = false where id = ${id}`;
    mudou.endereco = 'trocado (oculto)';
  }
  if (b.video_id !== undefined && cam.fonte === 'video') {
    const v = inteiro(b.video_id);
    if (!v) return Response.json({ erro: 'Vídeo inválido.' }, { status: 400 });
    await sql`update fundac_cameras set video_id = ${v} where id = ${id}`;
    mudou.video_id = v;
  }
  let desligadas: number[] = [];
  if (typeof b.ligada === 'boolean') {
    await sql`update fundac_cameras set ligada = ${b.ligada}, status = ${b.ligada ? 'conectando' : 'desligada'}, status_em = now() where id = ${id}`;
    mudou.ligada = b.ligada;
    const atual = await sql<{ teste: boolean }[]>`select teste from fundac_cameras where id = ${id}`;
    if (b.ligada && atual[0]?.teste) desligadas = (await desligarOutrosTestes(id)).map((x) => x.id);
  }
  await sql`update fundac_cameras set atualizado_em = now() where id = ${id}`;
  await registrar(acesso.usuario.id, 'alterou câmera', cam.nome, { id, ...mudou, ...(desligadas.length ? { desligou_outros_testes: desligadas } : {}) });
  return Response.json({ ok: true, desligadas });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('gerenciar_cameras');
  if (acesso instanceof Response) return acesso;
  const id = inteiro((await params).id);
  const r = await sql<{ nome: string }[]>`delete from fundac_cameras where id = ${id ?? 0} returning nome`;
  if (!r[0]) return Response.json({ erro: 'Câmera não encontrada.' }, { status: 404 });
  await registrar(acesso.usuario.id, 'apagou câmera', r[0].nome, { id });
  return Response.json({ ok: true });
}

/** Valida as áreas de ignorar do fogo: [{ nome, poligono: [[x,y] de 0 a 1] }]. */
function areasIgnorar(v: unknown): { nome: string; poligono: [number, number][] }[] | null {
  if (!Array.isArray(v) || v.length > 20) return null;
  const out: { nome: string; poligono: [number, number][] }[] = [];
  for (const a of v) {
    const o = a as { nome?: unknown; poligono?: unknown };
    if (!o || !Array.isArray(o.poligono) || o.poligono.length < 3 || o.poligono.length > 24) return null;
    const pol: [number, number][] = [];
    for (const p of o.poligono) {
      if (!Array.isArray(p) || p.length !== 2) return null;
      const x = Number(p[0]), y = Number(p[1]);
      if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 1 || y < 0 || y > 1) return null;
      pol.push([Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000]);
    }
    out.push({ nome: String(o.nome ?? '').trim().slice(0, 60) || `Área ${out.length + 1}`, poligono: pol });
  }
  return out;
}
