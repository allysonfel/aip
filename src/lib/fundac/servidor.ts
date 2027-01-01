import 'server-only';

// Central FUNDAC, modo Real e modo Teste: sessão, senha, permissão por perfil, histórico e cifra.
// Senhas: scrypt com sal. Sessão: token aleatório no cookie; no banco só o hash.
// Endereço das câmeras: AES-256-GCM com FUNDAC_CRIPTO_CHAVE (variável de ambiente); nunca volta para a tela.
import { createCipheriv, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies, headers } from 'next/headers';
import { sql } from '@/lib/db';
import { COOKIE_SESSAO, hashToken, usuarioDoToken, type Perfil, type Usuario } from './sessao';

export { COOKIE_SESSAO, usuarioDoToken, type Perfil, type Usuario };

const scrypt = promisify(scryptCb) as (s: string, sal: Buffer, n: number, o: object) => Promise<Buffer>;

export const COOKIE_AMBIENTE = 'fundac_ambiente';
export const DURACAO_SESSAO_S = 60 * 60 * 12;

export type Ambiente = 'real' | 'teste';

// ---------------------------------------------------------------- senha
export async function gerarHash(senha: string): Promise<string> {
  const sal = randomBytes(16);
  const h = await scrypt(senha.normalize('NFKC'), sal, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return `scrypt$16384$8$1$${sal.toString('base64')}$${h.toString('base64')}`;
}

export async function conferirSenha(senha: string, guardado: string): Promise<boolean> {
  const [tipo, N, r, p, sal, hash] = guardado.split('$');
  if (tipo !== 'scrypt') return false;
  const esperado = Buffer.from(hash, 'base64');
  const h = await scrypt(senha.normalize('NFKC'), Buffer.from(sal, 'base64'), esperado.length, { N: Number(N), r: Number(r), p: Number(p), maxmem: 64 * 1024 * 1024 });
  return h.length === esperado.length && timingSafeEqual(h, esperado);
}

export function senhaFraca(senha: string): string | null {
  if (senha.length < 10) return 'A senha precisa ter pelo menos 10 caracteres.';
  if (!/[a-zA-Z]/.test(senha) || !/\d/.test(senha)) return 'Use letras e números na senha.';
  return null;
}

// ---------------------------------------------------------------- sessão
export async function criarSessao(usuarioId: number): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await sql`insert into fundac_sessoes (token_hash, usuario_id, expira_em) values (${hashToken(token)}, ${usuarioId}, now() + make_interval(secs => ${DURACAO_SESSAO_S}))`;
  await sql`update fundac_usuarios set ultimo_acesso = now() where id = ${usuarioId}`;
  await sql`delete from fundac_sessoes where expira_em < now()`;
  return token;
}

export async function encerrarSessao(token: string | undefined): Promise<void> {
  if (token) await sql`delete from fundac_sessoes where token_hash = ${hashToken(token)}`;
}

export async function usuarioAtual(): Promise<Usuario | null> {
  return usuarioDoToken((await cookies()).get(COOKIE_SESSAO)?.value);
}

export async function ambienteAtual(): Promise<Ambiente> {
  return (await cookies()).get(COOKIE_AMBIENTE)?.value === 'teste' ? 'teste' : 'real';
}

// ---------------------------------------------------------------- permissões (o servidor também bloqueia)
export type Acao = 'ver_alertas' | 'marcar_alertas' | 'ver_cameras' | 'gerenciar_cameras' | 'editar_areas' | 'gerenciar_usuarios' | 'ver_ocorrencias' | 'editar_ocorrencias' | 'ver_historico' | 'configurar' | 'buscar_pessoas' | 'buscar_placas' | 'corrigir_placas' | 'gerenciar_lista';
const PERMISSOES: Record<Perfil, Acao[]> = {
  admin: ['ver_alertas', 'marcar_alertas', 'ver_cameras', 'gerenciar_cameras', 'editar_areas', 'gerenciar_usuarios', 'ver_ocorrencias', 'editar_ocorrencias', 'ver_historico', 'configurar', 'buscar_pessoas', 'buscar_placas', 'corrigir_placas', 'gerenciar_lista'],
  operador: ['ver_alertas', 'marcar_alertas', 'ver_cameras', 'ver_ocorrencias', 'editar_ocorrencias', 'buscar_pessoas', 'buscar_placas', 'corrigir_placas'],
  gestor: ['ver_ocorrencias'],
};
export const podeFazer = (perfil: Perfil, acao: Acao) => PERMISSOES[perfil].includes(acao);

/** Para as rotas /api/fundac: devolve o usuário ou uma resposta 401/403 pronta. */
export async function exigir(acao?: Acao): Promise<{ usuario: Usuario; ambiente: Ambiente } | Response> {
  const usuario = await usuarioAtual();
  if (!usuario) return Response.json({ erro: 'Entre com seu usuário.' }, { status: 401 });
  if (usuario.trocarSenha) return Response.json({ erro: 'Troque a senha antes de continuar.' }, { status: 403 });
  if (acao && !podeFazer(usuario.perfil, acao)) return Response.json({ erro: 'Seu perfil não tem acesso a isso.' }, { status: 403 });
  return { usuario, ambiente: await ambienteAtual() };
}

// ---------------------------------------------------------------- histórico (quem fez o quê)
export async function registrar(usuarioId: number | null, acao: string, alvo?: string | null, detalhes?: Record<string, unknown> | null): Promise<void> {
  const h = await headers();
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || h.get('x-real-ip') || null;
  await sql`insert into fundac_historico (usuario_id, acao, alvo, detalhes, ip) values (${usuarioId}, ${acao}, ${alvo ?? null}, ${detalhes ? sql.json(detalhes as never) : null}, ${ip})`;
}

// ---------------------------------------------------------------- cifra do endereço das câmeras
export function cifrar(texto: string): string {
  const hex = process.env.FUNDAC_CRIPTO_CHAVE ?? '';
  if (hex.length !== 64) throw new Error('FUNDAC_CRIPTO_CHAVE ausente');
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', Buffer.from(hex, 'hex'), iv);
  const dados = Buffer.concat([c.update(texto, 'utf8'), c.final(), c.getAuthTag()]);
  return `v1.${iv.toString('base64')}.${dados.toString('base64')}`;
}

// ---------------------------------------------------------------- motor de IA (rede interna)
export async function motor(caminho: string, init: RequestInit = {}): Promise<Response> {
  const base = process.env.FUNDAC_MOTOR_URL;
  const chave = process.env.FUNDAC_MOTOR_CHAVE;
  if (!base || !chave) return Response.json({ erro: 'Motor de IA não configurado.' }, { status: 503 });
  const h = new Headers(init.headers);
  h.set('X-Chave', chave);
  try {
    return await fetch(`${base}${caminho}`, { ...init, headers: h, cache: 'no-store' });
  } catch {
    return Response.json({ erro: 'Motor de IA fora do ar.' }, { status: 503 });
  }
}

export const inteiro = (v: unknown): number | null => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};
