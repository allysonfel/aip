"use client";

import { useEffect, useRef, useState } from "react";

/*
 * Linha do tempo de uma ocorrência fictícia. A linha vertical se preenche com
 * a rolagem e cada passo acende quando ela chega nele. Ao lado (desktop) e
 * acima (celular), uma cena ilustrativa acompanha o passo atual.
 * Sem JavaScript, ou antes de medir, tudo aparece aceso.
 */

const C = "#5fd3ff";
const A = "#f5b544";

type Passo = { hora: string; texto: string };
type Cena = { canais: string[]; confirmado: string; acionado: string; registrado: string; area: string };

function CenaOcorrencia({ etapa, hora, pessoa, cena }: { etapa: number; hora: string; pessoa: string; cena: Cena }) {
  const detectada = etapa >= 1;
  const avisada = etapa >= 2;
  const confirmada = etapa >= 3;
  const registrada = etapa >= 4;
  return (
    <svg viewBox="0 0 320 250" className="block h-auto w-full" aria-hidden>
      {/* visão real da câmera: pátio à noite, pessoa entrando (imagem 3D) */}
      <image href="/site/media/fortaleza-360-como.jpg" x="0" y="0" width="320" height="250" preserveAspectRatio="xMidYMid slice" />
      <rect width="320" height="34" fill="url(#f3-topo)" />
      <defs>
        <linearGradient id="f3-topo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.75" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* linha da área proibida no chão, à frente da pessoa (não passa por cima dela) */}
      <path d="M34 196L292 186" stroke={detectada ? A : C} strokeWidth="1.8" strokeDasharray={detectada ? undefined : "6 5"} style={{ transition: "stroke 0.4s" }} />
      <text x="38" y="211" fontFamily="var(--sh-mono)" fontSize="8" letterSpacing="1.2" fill={detectada ? A : C} stroke="#000" strokeWidth="2.4" paintOrder="stroke">
        {cena.area.toUpperCase()}
      </text>
      {detectada && (
        <g className="f3-troca">
          {/* marcação em volta do corpo todo */}
          <path d="M122 117v-9h9M163 108h9v9M172 177v9h-9M131 186h-9v-9" fill="none" stroke={C} strokeWidth="1.6" />
          <rect x="122" y="93" width={pessoa.length * 6.2 + 10} height="12" fill={C} />
          <text x="127" y="102" fontFamily="var(--sh-mono)" fontSize="8" letterSpacing="1" fill="#000">
            {pessoa}
          </text>
        </g>
      )}
      {/* cabeçalho de câmera */}
      <g fontFamily="var(--sh-mono)" fontSize="8" letterSpacing="1.2" fill="#fff" fillOpacity="0.55">
        <text x="12" y="18">CAM 04</text>
        <text x="308" y="18" textAnchor="end">{hora}</text>
      </g>
      <circle cx="60" cy="15.5" r="2.5" fill={A} className="f3-pisca" />

      {/* avisos chegando nos canais */}
      {avisada && (
        <g className="f3-troca" fontFamily="var(--sh-mono)" fontSize="7.5" letterSpacing="1">
          {cena.canais.map((c, i) => (
            <g key={c} transform={`translate(${12 + i * 101} 222)`}>
              <rect width="94" height="18" fill="#111214" stroke="#fff" strokeOpacity="0.18" />
              <circle cx="9" cy="9" r="2.5" fill={C} />
              <text x="17" y="12" fill="#fff" fillOpacity="0.85">
                {c.toUpperCase()}
              </text>
            </g>
          ))}
        </g>
      )}

      {confirmada && (
        <g className="f3-troca">
          <rect x="12" y="30" width="170" height="34" fill="#0d0d0d" stroke="#fff" strokeOpacity="0.25" />
          <path d="M22 47l4 4 8-9" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <text x="42" y="44" fontFamily="var(--sh-mono)" fontSize="8" letterSpacing="1" fill="#fff">
            {cena.confirmado.toUpperCase()}
          </text>
          <text x="42" y="56" fontSize="8.5" fill="#fff" fillOpacity="0.6">
            {cena.acionado}
          </text>
        </g>
      )}
      {registrada && (
        <g className="f3-troca" fontFamily="var(--sh-mono)" fontSize="7.5" letterSpacing="1">
          <rect x="196" y="30" width="112" height="18" fill="#0d0d0d" stroke={C} strokeOpacity="0.5" />
          <rect x="204" y="36" width="6" height="6" fill="none" stroke={C} />
          <text x="216" y="42" fill={C}>
            {cena.registrado.toUpperCase()}
          </text>
        </g>
      )}
    </svg>
  );
}

export default function LinhaDoTempo({ passos, registroRotulo, registro, simulacao, pessoa, cena }: { passos: Passo[]; registroRotulo: string; registro: string; simulacao: string; pessoa: string; cena: Cena }) {
  const lista = useRef<HTMLOListElement>(null);
  const [progresso, setProgresso] = useState(1);
  const [ativos, setAtivos] = useState(passos.length + 1);

  useEffect(() => {
    const el = lista.current;
    if (!el) return;
    let quadro = 0;
    const medir = () => {
      quadro = 0;
      const r = el.getBoundingClientRect();
      const alvo = window.innerHeight * 0.58; // linha de leitura
      const v = (alvo - r.top) / r.height;
      setProgresso(Math.min(Math.max(v, 0), 1));
      const itens = Array.from(el.querySelectorAll<HTMLElement>("[data-passo]"));
      setAtivos(itens.filter((i) => i.getBoundingClientRect().top + 12 < alvo).length);
    };
    const pedir = () => {
      if (!quadro) quadro = requestAnimationFrame(medir);
    };
    medir();
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", pedir);
    return () => {
      window.removeEventListener("scroll", pedir);
      window.removeEventListener("resize", pedir);
      if (quadro) cancelAnimationFrame(quadro);
    };
  }, []);

  const etapa = Math.max(0, Math.min(ativos - 1, passos.length));

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_1.05fr] lg:gap-16">
      <div className="order-2">
        <div className="lg:sticky lg:top-[calc(50vh-11rem)]">
          <div className="border border-white/10 bg-[#08090a]">
            <CenaOcorrencia etapa={etapa} hora={passos[Math.min(etapa, passos.length - 1)].hora} pessoa={pessoa} cena={cena} />
          </div>
          <p className="mt-3 font-[family-name:var(--sh-mono)] text-[0.6875rem] uppercase tracking-[0.16em] text-white/45">{simulacao}</p>
        </div>
      </div>

      <ol ref={lista} className="relative order-1 lg:py-[12vh]">
        {/* trilho e preenchimento */}
        <span aria-hidden className="absolute bottom-0 left-[0.4375rem] top-0 w-px bg-white/12" />
        <span aria-hidden className="absolute left-[0.4375rem] top-0 w-px bg-[#5fd3ff]" style={{ height: `${progresso * 100}%` }} />
        {passos.map((p, i) => {
          const aceso = i < ativos;
          return (
            <li key={p.hora} data-passo className="relative pb-14 pl-10 last:pb-14 sm:pb-20">
              <span aria-hidden className={`f3-transicao absolute left-0 top-1.5 h-[0.9375rem] w-[0.9375rem] rounded-full border transition-colors duration-300 ${aceso ? "border-[#5fd3ff] bg-[#5fd3ff]" : "border-white/30 bg-black"}`} />
              <p className={`f3-transicao font-[family-name:var(--sh-mono)] text-sm tracking-[0.14em] transition-colors duration-300 ${aceso ? "text-[#5fd3ff]" : "text-white/40"}`}>{p.hora}</p>
              <p className={`f3-transicao mt-3 max-w-[30rem] text-2xl font-light leading-snug transition-colors duration-300 sm:text-[1.75rem] ${aceso ? "text-white" : "text-white/35"}`}>{p.texto}</p>
            </li>
          );
        })}
        <li data-passo className="relative pl-10">
          <span aria-hidden className={`f3-transicao absolute left-0 top-1.5 h-[0.9375rem] w-[0.9375rem] border transition-colors duration-300 ${ativos > passos.length ? "border-white bg-white" : "border-white/30 bg-black"}`} />
          <p className="font-[family-name:var(--sh-mono)] text-sm uppercase tracking-[0.14em] text-white/55">{registroRotulo}</p>
          <p className={`f3-transicao mt-3 max-w-[30rem] text-2xl font-light leading-snug transition-colors duration-300 sm:text-[1.75rem] ${ativos > passos.length ? "text-white" : "text-white/35"}`}>{registro}</p>
        </li>
      </ol>
    </div>
  );
}
