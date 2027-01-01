import { randomBytes } from 'node:crypto';
import { sql } from '@/lib/db';
import { exigir, gerarHash, registrar } from '@/lib/fundac/servidor';

export const dynamic = 'force-dynamic';
const PERFIS = ['operador', 'admin', 'gestor'];

export async function GET() {
  const acesso = await exigir('gerenciar_usuarios');
  if (acesso instanceof Response) return acesso;
  const usuarios = await sql`select id, nome, login, perfil, ativo, trocar_senha, criado_em, ultimo_acesso from fundac_usuarios order by nome`;
  return Response.json({ usuarios });
}

/** Cria o usuário com uma senha provisória, mostrada uma única vez para o administrador. */
export async function POST(req: Request) {
  const acesso = await exigir('gerenciar_usuarios');
  if (acesso instanceof Response) return acesso;
  const b = (await req.json().catch(() => ({}))) as { nome?: string; login?: string; perfil?: string };
  const nome = String(b.nome ?? '').trim().slice(0, 80);
  const login = String(b.login ?? '').trim().toLowerCase();
  if (!nome || !/^[a-z0-9._-]{3,40}$/.test(login) || !PERFIS.includes(String(b.perfil))) return Response.json({ erro: 'Preencha nome, usuário (letras, números, ponto) e perfil.' }, { status: 400 });
  const provisoria = randomBytes(9).toString('base64url');
  try {
    const r = await sql<{ id: number }[]>`insert into fundac_usuarios (nome, login, senha_hash, perfil) values (${nome}, ${login}, ${await gerarHash(provisoria)}, ${b.perfil!}) returning id`;
    await registrar(acesso.usuario.id, 'criou usuário', login, { id: r[0].id, perfil: b.perfil });
    return Response.json({ id: r[0].id, senhaProvisoria: provisoria });
  } catch {
    return Response.json({ erro: 'Já existe um usuário com esse login.' }, { status: 409 });
  }
}
