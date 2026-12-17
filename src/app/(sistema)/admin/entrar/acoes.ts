"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_ADMIN, conferirCredenciais, credenciaisConfiguradas, tokenDeSessao } from "@/lib/leads/adminSessao";

// Freio de tentativas por IP (em memória): 5 erros em 15 min bloqueiam.
const JANELA = 15 * 60_000;
const erros = new Map<string, number[]>();

export type EstadoEntrar = { erro?: string };

function destinoSeguro(v: FormDataEntryValue | null): string {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/admin") && !s.startsWith("//") ? s : "/admin/leads";
}

export async function entrar(_: EstadoEntrar, dados: FormData): Promise<EstadoEntrar> {
  if (!credenciaisConfiguradas()) return { erro: "Acesso ainda não configurado no servidor." };
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "sem-ip";
  const agora = Date.now();
  const lista = (erros.get(ip) ?? []).filter((t) => agora - t < JANELA);
  if (lista.length >= 5) return { erro: "Muitas tentativas. Tente de novo em alguns minutos." };

  const usuario = String(dados.get("usuario") ?? "").slice(0, 100);
  const senha = String(dados.get("senha") ?? "").slice(0, 200);
  if (!conferirCredenciais(usuario, senha)) {
    lista.push(agora);
    erros.set(ip, lista);
    console.warn("[admin-leads] tentativa de entrada recusada.");
    return { erro: "Usuário ou senha incorretos." };
  }
  erros.delete(ip);
  const t = tokenDeSessao(usuario.trim());
  const jar = await cookies();
  jar.set(COOKIE_ADMIN, t.valor, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/admin", maxAge: t.segundos });
  redirect(destinoSeguro(dados.get("volta")));
}

export async function sair(): Promise<void> {
  const jar = await cookies();
  jar.delete({ name: COOKIE_ADMIN, path: "/admin" });
  redirect("/admin/entrar");
}
