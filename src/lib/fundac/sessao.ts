// Sessão da central (modo Real/Teste). Sem next/headers: é usado também pelo proxy.
import { createHash } from 'node:crypto';
import { sql } from '@/lib/db';

export type Perfil = 'operador' | 'admin' | 'gestor';
export type Usuario = { id: number; nome: string; login: string; perfil: Perfil; trocarSenha: boolean };
export const COOKIE_SESSAO = 'fundac_sessao';

export const hashToken = (t: string) => createHash('sha256').update(t).digest('hex');

export async function usuarioDoToken(token: string | undefined | null): Promise<Usuario | null> {
  if (!token || token.length < 20 || token.length > 100) return null;
  const r = await sql<{ id: number; nome: string; login: string; perfil: Perfil; trocar_senha: boolean }[]>`
    select u.id, u.nome, u.login, u.perfil, u.trocar_senha from fundac_sessoes s join fundac_usuarios u on u.id = s.usuario_id
    where s.token_hash = ${hashToken(token)} and s.expira_em > now() and u.ativo limit 1`;
  const u = r[0];
  return u ? { id: u.id, nome: u.nome, login: u.login, perfil: u.perfil, trocarSenha: u.trocar_senha } : null;
}
