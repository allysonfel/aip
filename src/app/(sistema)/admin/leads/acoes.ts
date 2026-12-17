"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminAtual } from "@/lib/leads/adminSessao";
import { adicionarNota, marcarTodosVistos, mesclar, mudarStatus } from "@/lib/leads/db";
import { ehStatus } from "@/lib/leads/opcoes";

async function exigir(): Promise<string> {
  const u = await adminAtual();
  if (!u) redirect("/admin/entrar");
  return u;
}

const idDe = (d: FormData, k = "id") => {
  const n = Number(d.get(k));
  return Number.isInteger(n) && n > 0 ? n : null;
};

export async function acaoStatus(dados: FormData): Promise<void> {
  const por = await exigir();
  const id = idDe(dados);
  const status = dados.get("status");
  if (!id || !ehStatus(status)) return;
  await mudarStatus(id, status, por);
  revalidatePath("/admin/leads");
  revalidatePath(`/admin/leads/${id}`);
}

export async function acaoNota(dados: FormData): Promise<void> {
  const por = await exigir();
  const id = idDe(dados);
  const texto = String(dados.get("texto") ?? "").trim().slice(0, 4000);
  if (!id || !texto) return;
  await adicionarNota(id, texto, por);
  revalidatePath(`/admin/leads/${id}`);
}

export async function acaoMesclar(dados: FormData): Promise<void> {
  const por = await exigir();
  const destino = idDe(dados, "destino");
  const origem = idDe(dados, "origem");
  if (!destino || !origem) return;
  const erro = await mesclar(destino, origem, por);
  revalidatePath("/admin/leads");
  redirect(`/admin/leads/${destino}${erro ? `?erro=${encodeURIComponent(erro)}` : "?mesclado=1"}`);
}

export async function acaoMarcarVistos(): Promise<void> {
  await exigir();
  await marcarTodosVistos();
  revalidatePath("/admin/leads");
}
