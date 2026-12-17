// Acesso ao painel /admin/leads. Usuário e senha só nas variáveis
// ADMIN_LEADS_USUARIO e ADMIN_LEADS_SENHA (nada no código nem no banco).
// A sessão é um cookie httpOnly assinado com HMAC (SESSION_SECRET), válido
// por 12 h. Separado do login do Shopping Caruaru: usuários de clientes
// nunca enxergam os leads.
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const COOKIE_ADMIN = "aip_admin_leads";
const DURACAO_S = 12 * 3600;

function segredo(): string {
  return process.env.SESSION_SECRET ?? "";
}

function assinar(dados: string): string {
  return createHmac("sha256", segredo()).update(dados).digest("base64url");
}

function iguais(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function credenciaisConfiguradas(): boolean {
  return Boolean(process.env.ADMIN_LEADS_USUARIO && process.env.ADMIN_LEADS_SENHA && segredo().length >= 16);
}

/** Confere usuário e senha em tempo constante. */
export function conferirCredenciais(usuario: string, senha: string): boolean {
  if (!credenciaisConfiguradas()) return false;
  // Compara os HMACs (mesmo tamanho) em vez das strings cruas.
  const u = iguais(assinar(`u:${usuario.trim().toLowerCase()}`), assinar(`u:${process.env.ADMIN_LEADS_USUARIO!.trim().toLowerCase()}`));
  const s = iguais(assinar(`s:${senha}`), assinar(`s:${process.env.ADMIN_LEADS_SENHA!}`));
  return u && s;
}

export function tokenDeSessao(usuario: string): { valor: string; segundos: number } {
  const expira = Math.floor(Date.now() / 1000) + DURACAO_S;
  const dados = `${Buffer.from(usuario).toString("base64url")}.${expira}`;
  return { valor: `${dados}.${assinar(dados)}`, segundos: DURACAO_S };
}

export function lerToken(valor: string | undefined): string | null {
  if (!valor || !credenciaisConfiguradas()) return null;
  const partes = valor.split(".");
  if (partes.length !== 3) return null;
  const [u, exp, sig] = partes;
  if (!iguais(sig, assinar(`${u}.${exp}`))) return null;
  if (Number(exp) * 1000 < Date.now()) return null;
  const usuario = Buffer.from(u, "base64url").toString();
  // Trocar o usuário nas variáveis derruba as sessões antigas.
  return usuario.trim().toLowerCase() === process.env.ADMIN_LEADS_USUARIO!.trim().toLowerCase() ? usuario : null;
}

export async function adminAtual(): Promise<string | null> {
  const jar = await cookies();
  return lerToken(jar.get(COOKIE_ADMIN)?.value);
}

/** Topo das páginas do painel: sem sessão, vai para o login. */
export async function exigirAdminLeads(volta = "/admin/leads"): Promise<string> {
  const u = await adminAtual();
  if (!u) redirect(`/admin/entrar?volta=${encodeURIComponent(volta)}`);
  return u;
}
