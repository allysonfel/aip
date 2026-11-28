'use client';

import { useState } from 'react';
import { cn } from '@/lib/cn';
import type { AlertaLoja } from '@/lib/bonanza/loja-prevencao';
import { ALERTA, mmss } from '@/lib/bonanza/textos-prevencao';
import { RetornoFiscal } from './RetornoFiscal';

export type AlertaCelular = { chave: string; camera: string; pasta: string; alerta: AlertaLoja };

// Abordagem de atendimento, nunca de acusação (prática do varejo e o que a
// Veesion orienta): a presença do funcionário basta para a pessoa desistir.
const COMO_ABORDAR: Record<string, string> = {
  OCULTACAO: 'Vá até o corredor e ofereça ajuda: “Posso ajudar a encontrar alguma coisa?”. Não acuse nem peça para ver bolsa ou bolso. Fique por perto até a pessoa seguir para o caixa.',
  SAIU_SEM_PAGAR: 'Chegue à porta antes da pessoa e pergunte se ela foi bem atendida e se precisa de sacola ou do cupom. Se houver produto à mostra sem pagar, ofereça levar até o caixa.',
  AREA_RESTRITA: 'Vá até a área e oriente: “Essa área é só para funcionários, posso ajudar?”.',
};

export function CelularFiscal({ alertas, inicial }: { alertas: AlertaCelular[]; inicial?: string }) {
  const [aberto, setAberto] = useState<string | null>(inicial && alertas.some((a) => a.chave === inicial) ? inicial : (alertas[0]?.chave ?? null));
  const atual = alertas.find((a) => a.chave === aberto) ?? null;

  return (
    <div className="mx-auto w-full max-w-[380px]">
      <div className="rounded-[2.6rem] border-[10px] border-neutral-900 bg-neutral-900 shadow-2xl">
        <div className="relative overflow-hidden rounded-[2rem] bg-[#0f1115] text-white">
          <div className="flex items-center justify-between px-6 pb-2 pt-3 text-[11px] font-semibold text-white/70">
            <span>14:32</span>
            <span className="h-5 w-24 rounded-full bg-black" />
            <span>5G</span>
          </div>
          <div className="px-4 pb-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50">AIP Prevenção · Fiscal</p>
            <p className="text-lg font-bold">Alertas da loja</p>
          </div>

          {alertas.length === 0 ? (
            <p className="px-4 pb-10 text-sm text-white/60">Nenhum alerta para o fiscal.</p>
          ) : atual ? (
            <div className="space-y-3 px-4 pb-5">
              <div className={cn('rounded-xl p-3', atual.alerta.gravidade === 'CRITICO' ? 'bg-[#b42318]' : 'bg-[#d92d20]')}>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-white/80">{atual.alerta.gravidade === 'CRITICO' ? 'Crítico' : 'Aviso'} · agora</p>
                <p className="text-base font-bold">{atual.alerta.nome}</p>
                <p className="text-xs text-white/85">
                  {atual.alerta.zona} · {atual.camera}
                </p>
              </div>
              <video src={`${atual.pasta}/clipes/${atual.alerta.clipe}`} autoPlay muted loop playsInline controls className="w-full rounded-xl bg-black" />
              {typeof atual.alerta.detalhes.descricao === 'string' && <p className="text-xs italic leading-relaxed text-white/80">“{atual.alerta.detalhes.descricao}”</p>}
              <div className="rounded-xl bg-white/[0.06] p-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50">Como abordar</p>
                <p className="mt-1 text-sm leading-relaxed">{COMO_ABORDAR[atual.alerta.tipo] ?? ALERTA[atual.alerta.tipo].explicacao}</p>
              </div>
              <div className="[&_button]:border-white/15 [&_button]:text-white [&_button:hover]:bg-white/10">
                <RetornoFiscal id={atual.chave} grande />
              </div>
              {alertas.length > 1 && (
                <button type="button" onClick={() => setAberto(null)} className="w-full py-2 text-xs font-semibold text-white/60">
                  Ver todos os alertas
                </button>
              )}
            </div>
          ) : (
            <ul className="space-y-2 px-4 pb-6">
              {alertas.map((a) => (
                <li key={a.chave}>
                  <button type="button" onClick={() => setAberto(a.chave)} className="w-full rounded-xl bg-white/[0.06] p-3 text-left hover:bg-white/10">
                    <p className="text-sm font-semibold">{a.alerta.nome}</p>
                    <p className="text-xs text-white/60">
                      {a.alerta.zona} · {mmss(a.alerta.t)}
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
