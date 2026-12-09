'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_FUNDAC, DURACAO_FUNDAC, destinoFundac, iguais, tokenFundac } from '@/lib/fundac/acesso';

export async function entrarFundac(_anterior: { erro: string | null }, dados: FormData): Promise<{ erro: string | null }> {
  const usuario = String(dados.get('usuario') ?? '').trim();
  const senha = String(dados.get('senha') ?? '');
  const esperadoUsuario = process.env.FUNDAC_DEMO_USUARIO;
  const esperadaSenha = process.env.FUNDAC_DEMO_SENHA;
  if (!esperadoUsuario || !esperadaSenha) return { erro: 'Acesso ainda não configurado.' };
  if (!usuario || !senha) return { erro: 'Preencha usuário e senha.' };
  const ok = iguais(usuario, esperadoUsuario) && iguais(senha, esperadaSenha);
  if (!ok) {
    await new Promise((r) => setTimeout(r, 700)); // freia tentativas em sequência
    return { erro: 'Usuário ou senha incorretos.' };
  }
  const token = await tokenFundac();
  (await cookies()).set(COOKIE_FUNDAC, token!, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/fundac',
    maxAge: DURACAO_FUNDAC,
  });
  redirect(destinoFundac(String(dados.get('volta') ?? '')));
}

export async function sairFundac(): Promise<void> {
  (await cookies()).set(COOKIE_FUNDAC, '', { path: '/fundac', maxAge: 0 });
  redirect('/fundac/entrar');
}
