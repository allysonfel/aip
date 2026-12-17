import type { Metadata } from "next";
import Link from "next/link";
import { ThemeToggle } from "@/components/admin/ThemeToggle";
import { LogoAIP } from "@/components/shopping/Logo";
import { exigirAdminLeads } from "@/lib/leads/adminSessao";
import { sair } from "../entrar/acoes";
import Sino from "./Sino";

export const metadata: Metadata = { title: "Leads | AIP", robots: { index: false, follow: false } };

export default async function LayoutLeads({ children }: { children: React.ReactNode }) {
  const usuario = await exigirAdminLeads();
  return (
    <div className="min-h-screen bg-background text-on-surface">
      <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-4 px-4 sm:px-6">
          <Link href="/admin/leads" className="flex items-center gap-3">
            <LogoAIP className="h-5 text-on-surface" />
            <span className="border-l border-outline-variant pl-3 text-sm font-semibold">Leads</span>
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <Sino />
            <div className="hidden sm:block">
              <ThemeToggle />
            </div>
            <span className="hidden text-xs text-on-surface-variant md:inline">{usuario}</span>
            <form action={sair}>
              <button className="h-8 rounded-sm px-3 text-xs font-semibold text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface">Sair</button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6">{children}</div>
    </div>
  );
}
