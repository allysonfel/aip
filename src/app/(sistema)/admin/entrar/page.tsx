import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LogoAIP } from "@/components/shopping/Logo";
import { adminAtual } from "@/lib/leads/adminSessao";
import Formulario from "./Formulario";

export const metadata: Metadata = { title: "Entrar | Leads AIP", robots: { index: false, follow: false } };

export default async function Entrar({ searchParams }: { searchParams: Promise<{ volta?: string }> }) {
  const { volta } = await searchParams;
  const destino = volta?.startsWith("/admin") && !volta.startsWith("//") ? volta : "/admin/leads";
  if (await adminAtual()) redirect(destino);
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-[22rem] rounded border border-outline-variant bg-surface p-8">
        <LogoAIP className="h-6 text-on-surface" />
        <h1 className="mt-6 text-lg font-semibold text-on-surface">Painel de leads</h1>
        <p className="mt-1 text-sm text-on-surface-variant">Acesso interno da AIP.</p>
        <div className="mt-6">
          <Formulario volta={destino} />
        </div>
      </div>
    </main>
  );
}
