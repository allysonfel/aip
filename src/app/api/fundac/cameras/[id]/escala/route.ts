// Altura típica das pessoas em cada parte da imagem (para o aviso "Área distante").
import { exigir, inteiro, motor } from '@/lib/fundac/servidor';
import { cameraDoModo } from '../../../areas/comum';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('ver_cameras');
  if (acesso instanceof Response) return acesso;
  const id = inteiro((await params).id);
  if (!id || !(await cameraDoModo(id, acesso.ambiente === 'teste'))) return Response.json({ erro: 'Câmera não encontrada.' }, { status: 404 });
  try {
    const r = await motor(`/escala/${id}`);
    return Response.json(r.ok ? await r.json() : { altura: null });
  } catch {
    return Response.json({ altura: null });
  }
}
