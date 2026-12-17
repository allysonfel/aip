"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { IconeSino } from "@/components/ui/icones";

type Aviso = { id: number; nome: string; segmento: string; faixa_cameras: string; criado_em: string };

/** Sino de leads novos (ainda não abertos). Atualiza a cada 45 s e mostra o número na aba. */
export default function Sino() {
  const [total, setTotal] = useState(0);
  const [itens, setItens] = useState<Aviso[]>([]);
  const [aberto, setAberto] = useState(false);
  const anterior = useRef<number | null>(null);
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let vivo = true;
    async function buscar() {
      try {
        const r = await fetch("/admin/leads/avisos", { cache: "no-store" });
        if (!r.ok) return;
        const j = (await r.json()) as { total: number; itens: Aviso[] };
        if (!vivo) return;
        setTotal(j.total);
        setItens(j.itens);
        // Lead novo chegou com a página aberta: aviso do navegador, se permitido.
        if (anterior.current !== null && j.total > anterior.current && "Notification" in window && Notification.permission === "granted") {
          new Notification("Lead novo na AIP", { body: j.itens[0] ? `${j.itens[0].nome} · ${j.itens[0].segmento}` : "Abra o painel para ver." });
        }
        anterior.current = j.total;
      } catch {
        // sem rede: tenta de novo no próximo ciclo
      }
    }
    buscar();
    const t = setInterval(buscar, 45_000);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, []);

  useEffect(() => {
    const base = document.title.replace(/^\(\d+\) /, "");
    document.title = total ? `(${total}) ${base}` : base;
  }, [total]);

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => caixa.current && !caixa.current.contains(e.target as Node) && setAberto(false);
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, [aberto]);

  return (
    <div ref={caixa} className="relative">
      <button
        type="button"
        onClick={() => {
          setAberto((a) => !a);
          if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
        }}
        aria-label={total ? `${total} leads novos` : "Sem leads novos"}
        aria-expanded={aberto}
        className="relative flex h-9 w-9 items-center justify-center rounded-sm text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
      >
        <IconeSino className="h-5 w-5" />
        {total > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-on-error">
            {total > 99 ? "99+" : total}
          </span>
        )}
      </button>
      {aberto && (
        <div className="absolute right-0 top-11 w-[20rem] overflow-hidden rounded border border-outline-variant bg-surface shadow-lg">
          <p className="border-b border-outline-variant px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Leads novos</p>
          {itens.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-on-surface-variant">Nenhum lead novo.</p>
          ) : (
            <ul className="max-h-[22rem] overflow-auto">
              {itens.map((a) => (
                <li key={a.id}>
                  <Link href={`/admin/leads/${a.id}`} onClick={() => setAberto(false)} className="block border-b border-outline-variant/60 px-4 py-3 hover:bg-surface-container-low">
                    <p className="text-sm font-semibold">{a.nome}</p>
                    <p className="text-xs text-on-surface-variant">
                      {a.segmento} · {a.faixa_cameras} câmeras ·{" "}
                      {new Date(a.criado_em).toLocaleString("pt-BR", { timeZone: "America/Recife", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
