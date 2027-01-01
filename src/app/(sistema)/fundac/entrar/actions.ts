'use server';

// Entrada da central. Uma tela só:
//  - usuário cadastrado no banco (senha protegida) -> modo Real (e modo Teste, se escolher);
//  - usuário de demonstração (FUNDAC_DEMO_USUARIO/SENHA) -> modo Demonstração, com dados de exemplo.
// Os modos nunca se misturam: cada conta entra em um só.
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { sql } from '@/lib/db';
import { COOKIE_FUNDAC, DURACAO_FUNDAC, destinoFundac, iguais, tokenFundac } from '@/lib/fundac/acesso';
import { COOKIE_AMBIENTE, COOKIE_SESSAO, DURACAO_SESSAO_S, conferirSenha, criarSessao, encerrarSessao, gerarHash, registrar, senhaFraca, usuarioAtual } from '@/lib/fundac/servidor';

// Freio contra tentativas em sequência: 5 erros no mesmo usuário travam por 5 minutos.
const erros = new Map<string, { n: number; ate: number }>();
const travado = (login: string) => (erros.get(login)?.ate ?? 0) > Date.now();
function falhou(login: string) {
  const e = erros.get(login) ?? { n: 0, ate: 0 };
  e.n += 1;
  if (e.n >= 5) { e.ate = Date.now() + 5 * 60_000; e.n = 0; }
  erros.set(login, e);
}

const seguro = process.env.NODE_ENV === 'production';

export async function entrarFundac(_anterior: { erro: string | null }, dados: FormData): Promise<{ erro: string | null }> {
  const usuario = String(dados.get('usuario') ?? '').trim().toLowerCase();
  const senha = String(dados.get('senha') ?? '');
  if (!usuario || !senha) return { erro: 'Preencha usuário e senha.' };
  if (travado(usuario)) return { erro: 'Muitas tentativas. Espere 5 minutos e tente de novo.' };
  const volta = destinoFundac(String(dados.get('volta') ?? ''));
  const jar = await cookies();

  // 1) Conta real
  const r = await sql<{ id: number; senha_hash: string; ativo: boolean; trocar_senha: boolean }[]>`
    select id, senha_hash, ativo, trocar_senha from fundac_usuarios where login = ${usuario} limit 1`;
  const u = r[0];
  if (u && u.ativo && (await conferirSenha(senha, u.senha_hash))) {
    erros.delete(usuario);
    const token = await criarSessao(u.id);
    jar.set(COOKIE_SESSAO, token, { httpOnly: true, secure: seguro, sameSite: 'lax', path: '/', maxAge: DURACAO_SESSAO_S });
    jar.set(COOKIE_FUNDAC, '', { path: '/fundac', maxAge: 0 });
    await registrar(u.id, 'entrou');
    redirect(u.trocar_senha ? '/fundac/senha' : volta);
  }

  // 2) Conta de demonstração
  const demoUsuario = process.env.FUNDAC_DEMO_USUARIO;
  const demoSenha = process.env.FUNDAC_DEMO_SENHA;
  if (!u && demoUsuario && demoSenha && iguais(usuario, demoUsuario.toLowerCase()) && iguais(senha, demoSenha)) {
    erros.delete(usuario);
    const token = await tokenFundac();
    jar.set(COOKIE_FUNDAC, token!, { httpOnly: true, secure: seguro, sameSite: 'lax', path: '/fundac', maxAge: DURACAO_FUNDAC });
    await encerrarSessao(jar.get(COOKIE_SESSAO)?.value);
    jar.set(COOKIE_SESSAO, '', { path: '/', maxAge: 0 });
    redirect(volta);
  }

  falhou(usuario);
  if (u) await registrar(u.id, 'senha errada');
  await new Promise((res) => setTimeout(res, 700));
  return { erro: 'Usuário ou senha incorretos.' };
}

export async function sairFundac(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE_SESSAO)?.value;
  const u = await usuarioAtual();
  if (u) await registrar(u.id, 'saiu');
  await encerrarSessao(token);
  jar.set(COOKIE_SESSAO, '', { path: '/', maxAge: 0 });
  jar.set(COOKIE_FUNDAC, '', { path: '/fundac', maxAge: 0 });
  jar.set(COOKIE_AMBIENTE, '', { path: '/', maxAge: 0 });
  redirect('/fundac/entrar');
}

export async function trocarSenha(_anterior: { erro: string | null }, dados: FormData): Promise<{ erro: string | null }> {
  const u = await usuarioAtual();
  if (!u) redirect('/fundac/entrar');
  const atual = String(dados.get('atual') ?? '');
  const nova = String(dados.get('nova') ?? '');
  const repetir = String(dados.get('repetir') ?? '');
  const r = await sql<{ senha_hash: string }[]>`select senha_hash from fundac_usuarios where id = ${u.id}`;
  if (!r[0] || !(await conferirSenha(atual, r[0].senha_hash))) return { erro: 'A senha atual não confere.' };
  if (nova !== repetir) return { erro: 'As duas senhas novas não são iguais.' };
  if (nova === atual) return { erro: 'A senha nova precisa ser diferente da atual.' };
  const fraca = senhaFraca(nova);
  if (fraca) return { erro: fraca };
  await sql`update fundac_usuarios set senha_hash = ${await gerarHash(nova)}, trocar_senha = false where id = ${u.id}`;
  await registrar(u.id, 'trocou a senha');
  redirect('/fundac');
}

export async function trocarAmbiente(ambiente: 'real' | 'teste'): Promise<void> {
  const u = await usuarioAtual();
  if (!u) return;
  (await cookies()).set(COOKIE_AMBIENTE, ambiente === 'teste' ? 'teste' : 'real', { httpOnly: true, secure: seguro, sameSite: 'lax', path: '/', maxAge: DURACAO_SESSAO_S });
  await registrar(u.id, 'trocou o modo', ambiente === 'teste' ? 'Teste' : 'Real');
}
