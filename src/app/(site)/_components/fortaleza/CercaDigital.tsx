"use client";

import { useEffect, useRef, useState } from "react";

/*
 * Planta de um local com a cerca digital. Conforme a página rola, uma pessoa
 * vem de fora, cruza a linha, a cerca muda de cor e surge o alerta.
 * O progresso vem da rolagem (não é animação automática). Antes de medir (ou
 * sem JavaScript) a planta aparece no estado final, com o alerta.
 */

const C = "#5fd3ff";
const A = "#f5b544";

type Textos = { cerca: string; area: string; monitorando: string; pessoa: string; alerta: string; alertaTitulo: string; alertaLocal: string; rolar: string; legendaAntes: string; legendaDepois: string };

// Caminho da pessoa: de fora do terreno até dentro da área protegida.
const CAMINHO: [number, number][] = [
  [58, 338],
  [120, 318],
  [176, 292],
  [214, 262],
  [236, 226],
  [246, 196],
];
const LINHA_Y = 250; // borda de baixo da cerca

function ponto(t: number): [number, number] {
  const n = CAMINHO.length - 1;
  const s = Math.min(Math.max(t, 0), 1) * n;
  const i = Math.min(Math.floor(s), n - 1);
  const f = s - i;
  const [x1, y1] = CAMINHO[i];
  const [x2, y2] = CAMINHO[i + 1];
  return [x1 + (x2 - x1) * f, y1 + (y2 - y1) * f];
}

function trilha(t: number) {
  const n = CAMINHO.length - 1;
  const s = Math.min(Math.max(t, 0), 1) * n;
  const pts = CAMINHO.slice(0, Math.floor(s) + 1);
  pts.push(ponto(t));
  return "M" + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L");
}

/** Câmera vista de cima, com o cone de visão apontando para dentro. */
function Camera({ x, y, giro }: { x: number; y: number; giro: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${giro})`}>
      <path d="M0 0L70 -28A75 75 0 0 1 70 28Z" fill={C} fillOpacity="0.05" />
      <rect x="-6" y="-4.5" width="12" height="9" fill="#0a0c0e" stroke="#fff" strokeOpacity="0.8" strokeWidth="1" />
      <circle cx="6" cy="0" r="2" fill={C} />
    </g>
  );
}

export default function CercaDigital({ textos, alt }: { textos: Textos; alt: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(1);
  const [medido, setMedido] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let quadro = 0;
    const medir = () => {
      quadro = 0;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      const v = total > 0 ? -r.top / total : 1;
      setP(Math.min(Math.max(v, 0), 1));
      setMedido(true);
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

  // A pessoa anda nos primeiros 75% da rolagem; o resto mostra o alerta parado.
  const t = Math.min(p / 0.75, 1);
  const [px, py] = ponto(t);
  const dentro = py < LINHA_Y;
  const cor = dentro ? A : C;

  return (
    <div ref={ref} className="relative h-[170vh] lg:h-[230vh]">
      <div className="sticky top-[calc(50svh-min(42vw,15rem)-2rem)] lg:top-[calc(50vh-17rem)]">
        <div className="relative mx-auto w-full max-w-[40rem] border border-white/10 bg-[#08090a]">
          <svg viewBox="0 0 480 360" role="img" aria-label={alt} className="block h-auto w-full">
            {/* grade técnica de fundo */}
            <defs>
              <pattern id="f3-grade" width="24" height="24" patternUnits="userSpaceOnUse">
                <path d="M24 0H0V24" fill="none" stroke="#fff" strokeOpacity="0.04" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="480" height="360" fill="url(#f3-grade)" />

            {/* terreno, com o portão embaixo */}
            <path d="M20 20H460V340H300M260 340H20Z" fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="1" />
            <path d="M260 340H300" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="3 3" />

            {/* estacionamento */}
            <g stroke="#fff" strokeOpacity="0.12" strokeWidth="1">
              {[0, 1, 2, 3, 4].map((i) => (
                <path key={i} d={`M${330 + i * 24} 270v50`} />
              ))}
            </g>
            {/* árvores */}
            {[[60, 60], [60, 110], [60, 160], [430, 290]].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="11" fill="#0d1210" stroke="#fff" strokeOpacity="0.1" />
            ))}

            {/* área protegida pela cerca digital */}
            <rect x="110" y="40" width="320" height="210" fill={cor} fillOpacity={dentro ? 0.07 : 0.03} style={{ transition: "fill 0.4s ease, fill-opacity 0.4s ease" }} />

            {/* prédio e galpão */}
            <rect x="150" y="66" width="200" height="104" fill="#121519" stroke="#fff" strokeOpacity="0.55" strokeWidth="1" />
            <path d="M150 118H350M230 66V170M290 66V118" stroke="#fff" strokeOpacity="0.15" strokeWidth="1" />
            <rect x="368" y="66" width="44" height="70" fill="#121519" stroke="#fff" strokeOpacity="0.45" strokeWidth="1" />
            {/* pátio dos fundos */}
            <path d="M150 196H350V236H150Z" fill="none" stroke="#fff" strokeOpacity="0.1" strokeDasharray="2 4" />

            {/* a cerca digital */}
            <rect x="110" y="40" width="320" height="210" fill="none" stroke={cor} strokeWidth={dentro ? 1.8 : 1.3} strokeDasharray={dentro ? undefined : "7 5"} style={{ transition: "stroke 0.4s ease" }} />
            {dentro && <rect className="f3-pisca" x="110" y="40" width="320" height="210" fill="none" stroke={A} strokeOpacity="0.4" strokeWidth="5" />}

            {/* câmeras nos cantos */}
            <Camera x={110} y={40} giro={45} />
            <Camera x={430} y={40} giro={135} />
            <Camera x={430} y={250} giro={-135} />
            <Camera x={110} y={250} giro={-45} />

            {/* rótulo da cerca */}
            <g fontFamily="var(--sh-mono)" className="f3-svg-rotulo" letterSpacing="1.4">
              <rect x="112" y="254" width="340" height="22" fill="#08090a" />
              <circle cx="125" cy="265" r="3" fill={cor} className={dentro ? "f3-pisca" : undefined} />
              <text x="134" y="268.5" fill={cor}>
                {textos.cerca.toUpperCase()} · {dentro ? textos.alerta.toUpperCase() : textos.monitorando.toUpperCase()}
              </text>
            </g>
            <text x="270" y="57" textAnchor="middle" fontFamily="var(--sh-mono)" className="f3-svg-rotulo" letterSpacing="1.6" fill="#fff" fillOpacity="0.35">
              {textos.area.toUpperCase()}
            </text>

            {/* rastro e pessoa */}
            <path d={trilha(t)} fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="2 4" />
            <g transform={`translate(${px.toFixed(1)} ${py.toFixed(1)})`}>
              <circle r="9" fill="#fff" fillOpacity="0.12" />
              <circle r="4.5" fill="#fff" />
              {dentro && (
                <g>
                  <path d="M-15 -11v-5h5M10 -16h5v5M15 11v5h-5M-10 16h-5v-5" fill="none" stroke={C} strokeWidth="1.4" />
                  <rect x="-15" y="-31" width={textos.pessoa.length * 6.4 + 10} height="13" fill={C} />
                  <text x="-10" y="-21.5" fontFamily="var(--sh-mono)" fontSize="8.5" letterSpacing="1" fill="#000">
                    {textos.pessoa}
                  </text>
                </g>
              )}
            </g>
          </svg>

          {/* alerta */}
          <div
            aria-live="polite"
            className={`f3-transicao absolute right-3 top-3 w-[min(15rem,62%)] border border-[#f5b544]/50 bg-[#0d0d0d]/95 p-3 transition-[opacity,transform] duration-500 sm:right-4 sm:top-4 sm:p-4 ${dentro ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-2 opacity-0"}`}
          >
            {dentro && (
              <>
                <p className="flex items-center gap-2 font-[family-name:var(--sh-mono)] text-[0.625rem] uppercase tracking-[0.16em] text-[#f5b544]">
                  <span aria-hidden className="f3-pisca h-1.5 w-1.5 rounded-full bg-[#f5b544]" />
                  {textos.alerta}
                </p>
                <p className="mt-1.5 text-sm font-medium leading-snug text-white sm:text-[0.9375rem]">{textos.alertaTitulo}</p>
                <p className="mt-1 font-[family-name:var(--sh-mono)] text-[0.625rem] tracking-[0.08em] text-white/55">{textos.alertaLocal}</p>
              </>
            )}
          </div>

          {/* dica de rolagem, só no começo */}
          <p aria-hidden className={`f3-transicao pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 font-[family-name:var(--sh-mono)] text-[0.625rem] uppercase tracking-[0.18em] text-white/45 transition-opacity duration-500 ${medido && p < 0.08 ? "opacity-100" : "opacity-0"}`}>
            {textos.rolar} ↓
          </p>
        </div>
        <p aria-live="polite" className="mx-auto mt-5 max-w-[40rem] text-lg leading-snug text-white/80">
          <span className={`mr-2.5 inline-block h-2 w-2 align-middle ${dentro ? "bg-[#f5b544]" : "bg-[#5fd3ff]"}`} aria-hidden />
          {dentro ? textos.legendaDepois : textos.legendaAntes}
        </p>
      </div>
    </div>
  );
}
