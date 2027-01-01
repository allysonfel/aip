import { sql } from '@/lib/db';
import { cifrar, exigir, inteiro, registrar } from '@/lib/fundac/servidor';
import { desligarOutrosTestes, enderecoValido, listarCameras } from './comum';

export const dynamic = 'force-dynamic';

export async function GET() {
  const acesso = await exigir('ver_cameras');
  if (acesso instanceof Response) return acesso;
  return Response.json({ cameras: await listarCameras(acesso.ambiente === 'teste') });
}

export async function POST(req: Request) {
  const acesso = await exigir('gerenciar_cameras');
  if (acesso instanceof Response) return acesso;
  const b = (await req.json().catch(() => ({}))) as { nome?: string; area?: string; codigo_plano?: string; fonte?: string; endereco?: string; video_id?: number; ligada?: boolean };
  const nome = String(b.nome ?? '').trim().slice(0, 80);
  if (!nome) return Response.json({ erro: 'Dê um nome para a câmera.' }, { status: 400 });
  const area = String(b.area ?? '').trim().slice(0, 80);
  const codigo = String(b.codigo_plano ?? '').trim().slice(0, 30) || null;
  const ligada = b.ligada !== false;
  let id: number;
  if (b.fonte === 'video') {
    const v = inteiro(b.video_id);
    if (!v) return Response.json({ erro: 'Escolha o vídeo.' }, { status: 400 });
    const r = await sql<{ id: number }[]>`insert into fundac_cameras (nome, area, codigo_plano, fonte, video_id, teste, ligada, status) values (${nome}, ${area}, ${codigo}, 'video', ${v}, true, ${ligada}, ${ligada ? 'conectando' : 'desligada'}) returning id`;
    id = r[0].id;
    if (ligada) await desligarOutrosTestes(id);
  } else if (b.fonte === 'rtsp') {
    if (!enderecoValido(b.endereco)) return Response.json({ erro: 'Endereço de vídeo inválido (começa com rtsp://).' }, { status: 400 });
    const r = await sql<{ id: number }[]>`insert into fundac_cameras (nome, area, codigo_plano, fonte, endereco_cifrado, teste, ligada, status) values (${nome}, ${area}, ${codigo}, 'rtsp', ${cifrar(b.endereco.trim())}, false, ${ligada}, ${ligada ? 'conectando' : 'desligada'}) returning id`;
    id = r[0].id;
  } else return Response.json({ erro: 'Tipo de câmera inválido.' }, { status: 400 });
  await registrar(acesso.usuario.id, 'cadastrou câmera', nome, { id, fonte: b.fonte, ligada });
  return Response.json({ id });
}
