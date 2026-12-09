// Acesso de demonstração da central /fundac: um usuário e uma senha, lidos das variáveis de
// ambiente FUNDAC_DEMO_USUARIO e FUNDAC_DEMO_SENHA (nunca no código). Sem as duas, ninguém entra.
// O cookie guarda um HMAC derivado delas: trocar a senha derruba todas as sessões abertas.
export const COOKIE_FUNDAC = 'fundac_demo';
export const DURACAO_FUNDAC = 60 * 60 * 12; // 12 horas

const texto = new TextEncoder();

export async function tokenFundac(): Promise<string | null> {
  const usuario = process.env.FUNDAC_DEMO_USUARIO;
  const senha = process.env.FUNDAC_DEMO_SENHA;
  if (!usuario || !senha) return null;
  const chave = await crypto.subtle.importKey('raw', texto.encode(senha), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const assinatura = await crypto.subtle.sign('HMAC', chave, texto.encode(`fundac-demo|${usuario}`));
  return Array.from(new Uint8Array(assinatura), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Comparação em tempo constante (não revela por tempo quantos caracteres batem). */
export function iguais(a: string, b: string): boolean {
  const x = texto.encode(a), y = texto.encode(b);
  let dif = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) dif |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return dif === 0;
}

/** Destino depois do login: só caminhos da própria central. */
export function destinoFundac(volta: string | null | undefined): string {
  const v = volta ?? '';
  return v === '/fundac' || (v.startsWith('/fundac/') && !v.startsWith('/fundac/entrar')) ? v : '/fundac';
}
