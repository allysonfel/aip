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
  const b = (await req.json().catch(() => ({}))) as { nome?: string; area?: string; codigo_plano?: string | null; ligada?: boolean; endereco?: string; video_id?: number };
  const mudou: Record<string, unknown> = {};
  if (typeof b.nome === 'string' && b.nome.trim()) { await sql`update fundac_cameras set nome = ${b.nome.trim().slice(0, 80)} where id = ${id}`; mudou.nome = b.nome.trim(); }
  if (typeof b.area === 'string') { await sql`update fundac_cameras set area = ${b.area.trim().slice(0, 80)} where id = ${id}`; mudou.area = b.area.trim(); }
  if (b.codigo_plano !== undefined) { await sql`update fundac_cameras set codigo_plano = ${b.codigo_plano ? String(b.codigo_plano).slice(0, 30) : null} where id = ${id}`; mudou.codigo_plano = b.codigo_plano; }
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
