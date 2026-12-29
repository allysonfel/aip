"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Deteccao, Foto, Hud, useVisivel } from "./FotoIA";
import { PESSOA_OCORRENCIA } from "./LinhaDoTempo";

/*
 * Cartão "Ocorrência" (imagem real, grande, com a detecção da IA) ligado aos
 * órgãos. Um ponto de luz sai da ocorrência e chega a cada órgão, que se acende.
 */

const CICLO = 4.8; // segundos (igual ao .f3-orgao do CSS)
const PASSO = 0.35; // atraso entre um órgão e o próximo

type Textos = { ocorrencia: string; camera: string; desde: string; enviado: string; orgaos: string[]; alt: string; pessoa: string; simulacao: string };

export default function CartaoOcorrencia({ t, icones }: { t: Textos; icones: ReactNode[] }) {
  const [ref, visivel] = useVisivel<HTMLDivElement>(0.4);
  const caixa = useRef<HTMLDivElement>(null);
  const lig = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const [geo, setGeo] = useState<{ w: number; h: number; de: number; ate: number[] } | null>(null);

  // caminhos das ligações medidos em pixels (sem distorcer o ponto de luz)
  useEffect(() => {
    const medir = () => {
      const l = lig.current, c = caixa.current, u = lista.current;
      if (!l || !c || !u || getComputedStyle(l).display === "none") return setGeo(null);
      const rl = l.getBoundingClientRect();
      const rc = c.getBoundingClientRect();
      const ate = Array.from(u.children).map((li) => {
        const r = li.getBoundingClientRect();
        return r.top + r.height / 2 - rl.top;
      });
      setGeo({ w: rl.width, h: rl.height, de: rc.top + rc.height / 2 - rl.top, ate });
    };
    medir();
    const ro = new ResizeObserver(medir);
    [lig.current, caixa.current, lista.current].forEach((e) => e && ro.observe(e));
    window.addEventListener("resize", medir);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", medir);
    };
  }, []);

  return (
    <div ref={ref}>
      <figure aria-label={t.alt} className="grid items-center gap-0 lg:grid-cols-[minmax(0,1fr)_6rem_15rem]">
        {/* ocorrência */}
        <div ref={caixa} className="border border-white/15 bg-[#0d0d0d] p-4 sm:p-5">
          <p className="flex items-center gap-2 font-[family-name:var(--sh-mono)] text-[0.6875rem] uppercase tracking-[0.16em] text-[#f5b544]">
            <span aria-hidden className="f3-pisca h-1.5 w-1.5 rounded-full bg-[#f5b544]" />
            {t.ocorrencia}
          </p>
          <div className="mt-4 border border-white/10">
            <Foto
              src="/site/media/fortaleza-360-ocorrencia-foto"
              aspImagem={16 / 9}
              aspQuadro={16 / 9}
              tamanhos="(min-width: 1024px) 900px, 100vw"
              camada={<Deteccao key={visivel ? "a" : "i"} caixa={PESSOA_OCORRENCIA} rotulo={t.pessoa} acima={`${t.desde} 02:14:03`} ativo={visivel} />}
            >
              <Hud camera={t.camera} hora="02:15:10" />
            </Foto>
          </div>
          <p className="mt-4 flex items-center gap-2.5 text-[0.9375rem] text-white/80">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[#5fd3ff]" />
            {t.enviado} <span className="font-[family-name:var(--sh-mono)] text-white">02:14:06</span>
          </p>
        </div>

        {/* ligações: computador (medidas em pixels) */}
        <div ref={lig} aria-hidden className="relative hidden self-stretch lg:block">
          {geo && (
            <svg width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w} ${geo.h}`} className="absolute inset-0 overflow-visible">
              {geo.ate.map((y, i) => {
                const d = `M0 ${geo.de}C${geo.w * 0.55} ${geo.de} ${geo.w * 0.45} ${y} ${geo.w} ${y}`;
                const b = `${i * PASSO}s`;
                return (
                  <g key={i}>
                    <path d={d} fill="none" stroke="#5fd3ff" strokeOpacity="0.35" strokeWidth="1.2" />
                    <circle r="3.5" fill="#5fd3ff" opacity="0" style={{ filter: "drop-shadow(0 0 4px #5fd3ff)" }}>
                      <animateMotion dur={`${CICLO}s`} begin={b} repeatCount="indefinite" path={d} keyPoints="0;1;1" keyTimes="0;0.22;1" calcMode="linear" />
                      <animate attributeName="opacity" dur={`${CICLO}s`} begin={b} repeatCount="indefinite" values="0;1;1;0;0" keyTimes="0;0.03;0.2;0.25;1" />
                    </circle>
                  </g>
                );
              })}
            </svg>
          )}
        </div>

        {/* ligação: celular */}
        <div aria-hidden className="mx-auto h-10 w-px bg-[#5fd3ff]/50 lg:hidden" />

        {/* órgãos (menores) */}
        <ul ref={lista} className="grid grid-cols-2 gap-2 lg:grid-cols-1">
          {t.orgaos.map((o, i) => (
            <li key={o} className="f3-orgao flex items-center gap-3 border border-white/12 bg-[#0b0c0d] px-3.5 py-3" style={{ animationDelay: `${i * PASSO}s` }}>
              {icones[i]}
              <span className="text-[0.875rem] leading-tight text-white/90">{o}</span>
            </li>
          ))}
        </ul>
      </figure>
      <p className="mt-3 font-[family-name:var(--sh-mono)] text-[0.6875rem] uppercase tracking-[0.16em] text-white/45">{t.simulacao}</p>
    </div>
  );
}
