import { randomBytes } from 'node:crypto';
import { sql } from '@/lib/db';
import { exigir, gerarHash, inteiro, registrar } from '@/lib/fundac/servidor';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const acesso = await exigir('gerenciar_usuarios');
  if (acesso instanceof Response) return acesso;
  const id = inteiro((await params).id);
  const b = (await req.json().catch(() => ({}))) as { ativo?: boolean; perfil?: string; redefinirSenha?: boolean };
  const r = await sql<{ login: string }[]>`select login from fundac_usuarios where id = ${id ?? 0}`;
  if (!id || !r[0]) return Response.json({ erro: 'Usuário não encontrado.' }, { status: 404 });
  if (id === acesso.usuario.id && (b.ativo === false || (b.perfil && b.perfil !== 'admin'))) return Response.json({ erro: 'Você não pode desativar nem rebaixar a própria conta.' }, { status: 400 });
  const res: Record<string, unknown> = { ok: true };
  if (typeof b.ativo === 'boolean') {
    await sql`update fundac_usuarios set ativo = ${b.ativo} where id = ${id}`;
    if (!b.ativo) await sql`delete from fundac_sessoes where usuario_id = ${id}`;
  }
  if (b.perfil && ['operador', 'admin', 'gestor'].includes(b.perfil)) await sql`update fundac_usuarios set perfil = ${b.perfil} where id = ${id}`;
  if (b.redefinirSenha) {
    const provisoria = randomBytes(9).toString('base64url');
    await sql`update fundac_usuarios set senha_hash = ${await gerarHash(provisoria)}, trocar_senha = true where id = ${id}`;
    await sql`delete from fundac_sessoes where usuario_id = ${id}`;
    res.senhaProvisoria = provisoria;
  }
  await registrar(acesso.usuario.id, 'alterou usuário', r[0].login, { id, ativo: b.ativo, perfil: b.perfil, redefiniu_senha: !!b.redefinirSenha });
  return Response.json(res);
}
