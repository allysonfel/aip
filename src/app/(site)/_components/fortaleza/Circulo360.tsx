"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ICONES_PARTES } from "./Icones360";

/*
 * O sistema como um círculo de 360 graus. Cada parte é clicável (e acessível
 * pelo teclado); a explicação aparece no centro. Enquanto ninguém mexe, as
 * partes se revezam sozinhas (desligado com "reduzir movimento").
 * No celular, o círculo vira uma lista que abre e fecha.
 */

const C = "#5fd3ff";
const T = 520;
const M = T / 2;
const R_FORA = 250;
const R_DENTRO = 170;
const FOLGA = 1.4; // graus entre as partes

type Parte = { nome: string; texto: string };

const polar = (graus: number, r: number) => {
  const a = ((graus - 90) * Math.PI) / 180;
  // Arredondado: servidor e navegador podem diferir na última casa decimal.
  return [Math.round((M + Math.cos(a) * r) * 100) / 100, Math.round((M + Math.sin(a) * r) * 100) / 100] as const;
};

function setor(a0: number, a1: number) {
  const [x1, y1] = polar(a0, R_FORA);
  const [x2, y2] = polar(a1, R_FORA);
  const [x3, y3] = polar(a1, R_DENTRO);
  const [x4, y4] = polar(a0, R_DENTRO);
  const grande = a1 - a0 > 180 ? 1 : 0;
  return `M${x1} ${y1}A${R_FORA} ${R_FORA} 0 ${grande} 1 ${x2} ${y2}L${x3} ${y3}A${R_DENTRO} ${R_DENTRO} 0 ${grande} 0 ${x4} ${y4}Z`;
}

/** Quebra o nome em até duas linhas (pela palavra do meio). */
function linhas(nome: string) {
  const p = nome.split(" ");
  if (p.length < 2 || nome.length <= 12) return [nome];
  const meio = Math.ceil(p.length / 2);
  return [p.slice(0, meio).join(" "), p.slice(meio).join(" ")];
}

export default function Circulo360({ partes, centro, selo, indiceSelo }: { partes: Parte[]; centro: string; selo: string; indiceSelo: number }) {
  const [ativa, setAtiva] = useState(0);
  const [mexeu, setMexeu] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const n = partes.length;
  const passo = 360 / n;

  // Revezamento automático enquanto o círculo está na tela e ninguém mexeu.
  useEffect(() => {
    if (mexeu || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = caixa.current;
    if (!el) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !timer) timer = setInterval(() => setAtiva((a) => (a + 1) % n), 3800);
      if (!e.isIntersecting && timer) {
        clearInterval(timer);
        timer = undefined;
      }
    });
    obs.observe(el);
    return () => {
      obs.disconnect();
      if (timer) clearInterval(timer);
    };
  }, [mexeu, n]);

  const escolher = (i: number) => {
    setMexeu(true);
    setAtiva(i);
  };

  const tecla = (e: KeyboardEvent, i: number) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      escolher(i);
    } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      const prox = (i + 1) % n;
      escolher(prox);
      caixa.current?.querySelectorAll<SVGPathElement>("[data-parte]")[prox]?.focus();
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      const ant = (i - 1 + n) % n;
      escolher(ant);
      caixa.current?.querySelectorAll<SVGPathElement>("[data-parte]")[ant]?.focus();
    }
  };

  const p = partes[ativa];

  return (
    <>
      {/* Desktop e tablet: o círculo */}
      <div ref={caixa} className="relative mx-auto hidden aspect-square w-full max-w-[36rem] md:block">
        <svg viewBox={`0 0 ${T} ${T}`} className="absolute inset-0 h-full w-full overflow-visible">
          {/* escala externa */}
          <circle cx={M} cy={M} r={R_FORA + 12} fill="none" stroke="#fff" strokeOpacity="0.12" strokeDasharray="1 5" />
          {partes.map((parte, i) => {
            const a0 = i * passo + FOLGA / 2;
            const a1 = (i + 1) * passo - FOLGA / 2;
            const meio = (a0 + a1) / 2;
            const [lx, ly] = polar(meio, (R_FORA + R_DENTRO) / 2);
            const sel = i === ativa;
            const ls = linhas(parte.nome);
            // Palavra longa numa linha só (ex.: russo): letra menor para caber no setor.
            const maior = Math.max(...ls.map((l) => l.length));
            const fs = maior > 12 ? Math.max(8.5, Math.round((11 * 12 * 10) / maior) / 10) : 11;
            return (
              <g key={parte.nome}>
                <path
                  data-parte
                  d={setor(a0, a1)}
                  role="button"
                  tabIndex={0}
                  aria-pressed={sel}
                  aria-label={parte.nome}
                  onClick={() => escolher(i)}
                  onKeyDown={(e) => tecla(e, i)}
                  className="f3-segmento"
                  fill={sel ? "rgb(95 211 255 / 0.14)" : "#0f1012"}
                  stroke={sel ? C : "rgb(255 255 255 / 0.16)"}
                  strokeWidth="1"
                />
                <text x={lx} y={ly - (ls.length - 1) * 7 - (i === indiceSelo ? 5 : 0)} textAnchor="middle" dominantBaseline="middle" pointerEvents="none" fontFamily="var(--sh-mono)" fontSize={fs} letterSpacing={maior > 12 ? 1.1 : 1.6} fill={sel ? "#fff" : "rgb(255 255 255 / 0.7)"}>
                  {ls.map((l, k) => (
                    <tspan key={k} x={lx} dy={k === 0 ? 0 : 15}>
                      {l.toUpperCase()}
                    </tspan>
                  ))}
                </text>
                {i === indiceSelo && (
                  <text x={lx} y={ly + 12} textAnchor="middle" dominantBaseline="middle" pointerEvents="none" fontFamily="var(--sh-mono)" fontSize="8.5" letterSpacing="1.2" fill="#f5b544">
                    {selo.toUpperCase()}
                  </text>
                )}
              </g>
            );
          })}
          {/* indicador da parte ativa na borda externa */}
          {(() => {
            const a0 = ativa * passo + FOLGA / 2;
            const a1 = (ativa + 1) * passo - FOLGA / 2;
            const [x1, y1] = polar(a0, R_FORA + 12);
            const [x2, y2] = polar(a1, R_FORA + 12);
            return <path d={`M${x1} ${y1}A${R_FORA + 12} ${R_FORA + 12} 0 0 1 ${x2} ${y2}`} fill="none" stroke={C} strokeWidth="2" strokeLinecap="round" style={{ transition: "d 0.4s ease" }} />;
          })()}
          <circle cx={M} cy={M} r={R_DENTRO - 10} fill="#08090a" stroke="#fff" strokeOpacity="0.1" />
        </svg>

        {/* centro com a explicação */}
        <div className="absolute left-1/2 top-1/2 flex aspect-square w-[58%] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center px-8 text-center" aria-live="polite">
          <p className="font-[family-name:var(--sh-mono)] text-[0.625rem] uppercase tracking-[0.2em] text-white/45">{centro}</p>
          <div key={ativa} className="f3-troca mt-4 flex flex-col items-center">
            {ICONES_PARTES[ativa]}
            <p className="mt-3 text-2xl leading-tight tracking-[-0.03em] text-white lg:text-[1.75rem]">{p.nome}</p>
            <p className="mt-2 max-w-[17rem] text-[0.9375rem] leading-snug text-white/65">{p.texto}</p>
            {ativa === indiceSelo && <span className="mt-3 border border-[#f5b544]/50 px-2.5 py-1 font-[family-name:var(--sh-mono)] text-[0.625rem] uppercase tracking-[0.16em] text-[#f5b544]">{selo}</span>}
          </div>
        </div>
      </div>

      {/* Celular: lista que abre e fecha */}
      <ul className="border-t border-linha md:hidden">
        {partes.map((parte, i) => (
          <li key={parte.nome} className="border-b border-linha">
            <details className="f3-item group" open={i === 0}>
              <summary className="flex cursor-pointer items-center gap-4 py-5">
                <span className="shrink-0">{ICONES_PARTES[i]}</span>
                <span className="flex-1 text-xl leading-tight">
                  {parte.nome}
                  {i === indiceSelo && <span className="ml-2 inline-block border border-[#f5b544]/50 px-2 py-0.5 align-middle font-[family-name:var(--sh-mono)] text-[0.5625rem] uppercase tracking-[0.14em] text-[#f5b544]">{selo}</span>}
                </span>
                <span aria-hidden className="relative h-4 w-4 shrink-0 text-cinza">
                  <span className="absolute left-0 top-1/2 h-px w-4 bg-current" />
                  <span className="absolute left-0 top-1/2 h-px w-4 rotate-90 bg-current transition-transform duration-300 group-open:rotate-0" />
                </span>
              </summary>
              <p className="corpo pb-5 pl-[3.25rem]">{parte.texto}</p>
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}
