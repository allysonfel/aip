'use client';

import { useState } from 'react';
import { RetornoFiscal } from './RetornoFiscal';

export type AlertaCelular = {
  chave: string;
  titulo: string;
  local: string;
  quando: string;
  clipe: string;
  produto: string;
  valor: string;
  orientacao: string;
};

export function CelularFiscal({ alertas, inicial }: { alertas: AlertaCelular[]; inicial?: string }) {
  const [aberto, setAberto] = useState<string | null>(inicial && alertas.some((a) => a.chave === inicial) ? inicial : (alertas[0]?.chave ?? null));
  const atual = alertas.find((a) => a.chave === aberto) ?? null;

  return (
    <div className="mx-auto w-full max-w-[380px]">
      <div className="rounded-[2.6rem] border-[10px] border-neutral-900 bg-neutral-900 shadow-2xl">
        <div className="relative overflow-hidden rounded-[2rem] bg-[#0f1115] text-white">
          <div className="flex items-center justify-between px-6 pb-2 pt-3 text-[11px] font-semibold text-white/70">
            <span>14:34</span>
            <span className="h-5 w-24 rounded-full bg-black" />
            <span>5G</span>
          </div>
          <div className="px-4 pb-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50">AIP · Fiscal do autoatendimento</p>
            <p className="text-lg font-bold">{atual ? 'Chamado do terminal' : 'Chamados'}</p>
          </div>

          {alertas.length === 0 ? (
            <p className="px-4 pb-10 text-sm text-white/60">Nenhum chamado.</p>
          ) : atual ? (
            <div className="space-y-3 px-4 pb-5">
              <div className="rounded-xl bg-[#d92d20] p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-white/80">{atual.local} · {atual.quando}</p>
                <p className="text-base font-bold">{atual.titulo}</p>
                <p className="text-xs text-white/85">
                  {atual.produto} · {atual.valor}
                </p>
              </div>
              <video src={atual.clipe} autoPlay muted loop playsInline controls className="max-h-[300px] w-full rounded-xl bg-black object-contain" />
              <div className="rounded-xl bg-white/[0.06] p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50">Como atender</p>
                <p className="mt-1 text-sm leading-relaxed">{atual.orientacao}</p>
              </div>
              <div className="[&_button]:border-white/15 [&_button]:text-white [&_button:hover]:bg-white/10">
                <RetornoFiscal id={atual.chave} grande />
              </div>
              {alertas.length > 1 && (
                <button type="button" onClick={() => setAberto(null)} className="w-full py-2 text-xs font-semibold text-white/60">
                  Ver todos os chamados
                </button>
              )}
            </div>
          ) : (
            <ul className="space-y-2 px-4 pb-6">
              {alertas.map((a) => (
                <li key={a.chave}>
                  <button type="button" onClick={() => setAberto(a.chave)} className="w-full rounded-xl bg-white/[0.06] p-3 text-left hover:bg-white/10">
                    <p className="text-sm font-semibold">{a.titulo}</p>
                    <p className="text-xs text-white/60">
                      {a.local} · {a.produto}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mx-auto mb-2 h-1 w-28 rounded-full bg-white/30" />
        </div>
      </div>
    </div>
  );
}
