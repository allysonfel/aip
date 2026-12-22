"use client";

import type { CSSProperties, ReactNode } from "react";

/* Peças visuais da proposta Agrestina · Fortaleza 360. */

export const C = "#5FD3FF";
export const Q = "#FF6343";
const v = (o: Record<string, string | number>) => o as CSSProperties;

/* ------------------------------ marca Fortaleza 360 ------------------------------ */

// Fortaleza em estrela de cinco baluartes (as cinco entradas da cidade) dentro
// de um anel tracejado: o cerco de 360°.
const FORTE = "M24.65 21.89 L27.99 17.03 L32.00 9.00 L36.01 17.03 L39.35 21.89 L45.00 23.56 L53.87 24.89 L47.48 31.19 L43.89 35.86 L44.05 41.75 L45.52 50.61 L37.55 46.47 L32.00 44.50 L26.45 46.47 L18.48 50.61 L19.95 41.75 L20.11 35.86 L16.52 31.19 L10.13 24.89 L19.00 23.56Z";

export function SimboloF360({ className = "", animado = false, x, y, tam }: { className?: string; animado?: boolean; x?: number; y?: number; tam?: number }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden x={x} y={y} width={tam} height={tam}>
      <circle cx="32" cy="32" r="29" stroke={C} strokeOpacity="0.35" strokeWidth="1" strokeDasharray="2 3.2" />
      {animado && (
        <g className="ag-gira" style={{ transformOrigin: "32px 32px" }}>
          <path d="M32 3a29 29 0 0 1 25.1 14.5" stroke={C} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}
      <path d={FORTE} stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="32" cy="32" r="3.2" fill={C} />
    </svg>
  );
}

/** Logotipo: símbolo + FORTALEZA (editorial) + 360 (mono ciano). */
export function LogoF360({ className = "", simbolo = "h-[2.6em] w-[2.6em]", animado = false, sub = false }: { className?: string; simbolo?: string; animado?: boolean; sub?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-[0.7em] ${className}`} aria-label="Fortaleza 360">
      <SimboloF360 className={`shrink-0 ${simbolo}`} animado={animado} />
      <span className="flex flex-col items-start leading-none">
        <span className="flex items-baseline gap-[0.35em]">
          <span className="font-titulo text-[1em] tracking-[0.14em] text-white">FORTALEZA</span>
          <span className="ag-mono text-[1em] tracking-[0.04em] text-[#5FD3FF]">360</span>
        </span>
        {sub && <span className="ag-mono mt-[0.55em] text-[0.32em] tracking-[0.3em] text-white/45">SEGURANÇA URBANA · AIP</span>}
      </span>
    </span>
  );
}

/* ------------------------------ mini: câmera offline ------------------------------ */

export function MiniOffline() {
  return (
    <div className="relative aspect-[16/10] w-full overflow-hidden border border-white/[0.08] bg-[#07090b]">
      <svg viewBox="0 0 160 100" className="absolute inset-0 h-full w-full" fill="none" aria-hidden>
        {[0, 1, 2, 3].map((i) => (
          <g key={i} transform={`translate(${12 + (i % 2) * 70} ${10 + Math.floor(i / 2) * 44})`}>
            <rect width="64" height="38" fill={i === 3 ? "rgb(255 99 67 / 0.06)" : "rgb(95 211 255 / 0.04)"} stroke={i === 3 ? Q : "rgb(255 255 255 / 0.18)"} strokeOpacity={i === 3 ? 0.7 : 1} />
            {i === 3 ? (
              <g className="df-pisca" style={v({ "--dur": "1.2s" })}>
                <path d="M24 12l16 14M40 12L24 26" stroke={Q} strokeWidth="1.6" />
                <text x="32" y="35" textAnchor="middle" fontSize="5.5" fill={Q} fontFamily="var(--df-mono)" letterSpacing="0.8">
                  OFFLINE
                </text>
              </g>
            ) : (
              <>
                <path d="M6 30l12-10 10 6 12-12 18 14" stroke="rgb(95 211 255 / 0.5)" />
                <circle cx="57" cy="6" r="1.6" fill={C} />
              </>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

/* ------------------------------ painel da prefeitura ------------------------------ */

const ALERTAS: { h: string; local: string; tipo: string; status: string; cor: string }[] = [
  { h: "21:08", local: "Feira livre", tipo: "Fumaça detectada", status: "Bombeiros notificados", cor: Q },
  { h: "20:47", local: "BR-104 · Entrada norte", tipo: "Placa em lista de restrição", status: "Polícia notificada", cor: Q },
  { h: "20:12", local: "Praça Padre Cícero", tipo: "Aglomeração", status: "Equipe avisada", cor: C },
  { h: "19:35", local: "Escola municipal", tipo: "Cerca digital fora do horário", status: "Verificado", cor: "rgb(255 255 255 / 0.4)" },
];
const BARRAS = [28, 34, 41, 52, 49, 58, 66, 74, 70, 81, 92, 85];

function MiniMapaPainel() {
  // esquema simplificado: BR-104 e as três rodovias estaduais, cerco e pontos
  return (
    <svg viewBox="0 0 200 120" className="block h-auto w-full" fill="none" aria-hidden>
      <rect width="200" height="120" fill="#06080a" />
      <path d="M104 0 L112 40 L120 62 L124 120" stroke="rgb(255 255 255 / 0.5)" strokeWidth="2" />
      <path d="M0 78 L60 64 L100 50" stroke="rgb(255 255 255 / 0.35)" strokeWidth="1.4" />
      <path d="M118 52 L160 28 L200 10" stroke="rgb(255 255 255 / 0.35)" strokeWidth="1.4" />
      <path d="M122 70 L170 96 L200 112" stroke="rgb(255 255 255 / 0.35)" strokeWidth="1.4" />
      <ellipse cx="112" cy="60" rx="52" ry="40" stroke={C} strokeOpacity="0.6" strokeDasharray="3 4" className="df-fluxo" />
      {[
        [106, 22],
        [62, 63],
        [150, 36],
        [152, 86],
        [122, 98],
      ].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="5" stroke={C} strokeOpacity="0.4" className="ap-onda" style={v({ transformOrigin: `${x}px ${y}px` })} />
          <circle cx={x} cy={y} r="2.2" fill={C} />
        </g>
      ))}
      {[
        [110, 56],
        [118, 64],
        [102, 66],
        [126, 52],
        [96, 52],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="1.6" fill="#fff" fillOpacity="0.8" />
      ))}
      <circle cx="116" cy="60" r="3" fill={Q} className="df-pisca" style={v({ "--dur": "1.4s" })} />
    </svg>
  );
}

export function PainelCidade() {
  return (
    <div className="relative overflow-hidden border border-white/10 bg-[#07090b]">
      <div aria-hidden className="ap-varredura" style={v({ "--t": "11s" })} />
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-[clamp(0.9rem,1.4vw,1.4rem)] py-3">
        <div className="flex items-center gap-3">
          <SimboloF360 className="h-5 w-5" />
          <span className="ag-mono hidden gap-1 text-[0.58rem] text-white/50 sm:flex">
            {["Mapa", "Alertas", "Câmeras", "Placas", "Relatórios"].map((t, i) => (
              <span key={t} className={`px-2 py-1 ${i === 0 ? "bg-white/10 text-white" : ""}`}>
                {t}
              </span>
            ))}
          </span>
        </div>
        <span className="ag-mono flex items-center gap-2 text-[0.6rem] text-white/80">
          <span className="h-1.5 w-1.5 rounded-full bg-[#5FD3FF]" /> Ao vivo
        </span>
      </div>
      <div className="grid md:grid-cols-[1.25fr_1fr]">
        <div className="border-b border-white/10 p-[clamp(0.8rem,1.2vw,1.2rem)] md:border-b-0 md:border-r">
          <p className="ag-mono mb-2 text-[0.55rem] text-white/45">Agrestina · cerco ativo</p>
          <MiniMapaPainel />
        </div>
        <div className="p-[clamp(0.8rem,1.2vw,1.2rem)]">
          <div className="grid grid-cols-2 gap-3">
            {[
              ["Câmeras online", "70/70", "#fff"],
              ["Atalaias", "8/8", C],
              ["Placas hoje", "4.812", "#fff"],
              ["Alertas hoje", "7", Q],
            ].map(([r, n, cor]) => (
              <div key={r}>
                <p className="ag-mono text-[0.5rem] text-white/45">{r}</p>
                <p className="ap-num mt-1 text-[clamp(1.1rem,1.6vw,1.6rem)] leading-none" style={{ color: cor }}>
                  {n}
                </p>
              </div>
            ))}
          </div>
          <p className="ag-mono mb-2 mt-4 text-[0.5rem] text-white/45">Veículos por hora · entradas</p>
          <div className="flex h-[clamp(3rem,7vh,4.5rem)] items-end gap-[3px]">
            {BARRAS.map((b, i) => (
              <div key={i} className="ap-barra flex-1" style={{ height: `${b}%`, background: i === 10 ? C : "rgb(255 255 255 / 0.22)", ...v({ "--d": `${300 + i * 50}ms` }) }} />
            ))}
          </div>
        </div>
      </div>
      <ul className="divide-y divide-white/[0.07] border-t border-white/10 text-[clamp(0.72rem,min(0.88vw,1.6vh),0.9rem)]">
        {ALERTAS.map((a, i) => (
          <li key={a.h} className="ap-in grid grid-cols-[3.2em_1fr] items-center gap-x-3 px-[clamp(0.9rem,1.4vw,1.4rem)] py-2 sm:grid-cols-[3.2em_1fr_auto]" style={v({ "--d": `${500 + i * 120}ms` })}>
            <span className="ap-num text-white/45">{a.h}</span>
            <span className="min-w-0">
              <span className="block truncate text-white">{a.local}</span>
              <span className="block truncate text-white/55">{a.tipo}</span>
            </span>
            <span className="ag-mono col-start-2 mt-1 w-fit border px-1.5 py-0.5 text-[0.5rem] sm:col-start-3 sm:mt-0" style={{ color: a.cor, borderColor: a.cor }}>
              {a.status}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Celular do gestor: alerta com imagem e ações. */
export function CelularGestor() {
  return (
    <div className="mx-auto w-[min(15.5rem,70vw)] rounded-[2rem] border border-white/20 bg-[#030405] p-[0.45rem] shadow-[0_30px_80px_-30px_rgba(95,211,255,0.35)]">
      <div className="overflow-hidden rounded-[1.6rem] bg-[#090b0d]">
        <div className="flex items-center justify-between px-4 pb-2 pt-4">
          <SimboloF360 className="h-5 w-5" />
          <span className="h-2 w-2 rounded-full bg-[#FF6343] df-pisca" style={v({ "--dur": "1.2s" })} />
        </div>
        <div className="px-3 pb-4">
          <div className="border border-[#FF6343]/60 bg-[#FF6343]/[0.06]">
            <svg viewBox="0 0 160 84" className="block h-auto w-full" fill="none" aria-hidden>
              <rect width="160" height="84" fill="#0b0d0f" />
              <path d="M0 62 L160 46" stroke="rgb(255 255 255 / 0.25)" strokeWidth="10" />
              <path d="M0 62 L160 46" stroke="rgb(255 255 255 / 0.4)" strokeDasharray="6 6" />
              <rect x="62" y="40" width="34" height="16" rx="3" fill="rgb(255 255 255 / 0.75)" />
              <path d="M56 32h8M56 32v8M102 32h-8M102 32v8M56 64h8M56 64v-8M102 64h-8M102 64v-8" stroke={Q} strokeWidth="1.4" />
              <rect x="64" y="66" width="30" height="9" fill="#fff" />
              <text x="79" y="73" textAnchor="middle" fontSize="6.5" fill="#000" fontFamily="var(--df-mono)">
                KLM2C33
              </text>
            </svg>
            <div className="p-2.5">
              <p className="ag-mono text-[0.5rem] text-[#FF6343]">Lista de restrição · 20:47</p>
              <p className="mt-1 text-[0.78rem] leading-snug text-white">Veículo na entrada norte (BR-104)</p>
              <p className="mt-1 text-[0.68rem] text-white/55">Polícia e Guarda Municipal notificadas</p>
            </div>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <span className="ag-mono bg-white py-1.5 text-center text-[0.5rem] text-black">Ver ao vivo</span>
            <span className="ag-mono border border-white/20 py-1.5 text-center text-[0.5rem] text-white/80">Clipe</span>
          </div>
          {["20:12 · Aglomeração · Praça", "19:35 · Cerca digital · Escola"].map((t) => (
            <p key={t} className="mt-1.5 border border-white/10 px-2 py-1.5 text-[0.62rem] text-white/55">
              {t}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Moldura simples para imagens com cantos. */
export function Cantos({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      {children}
      {["left-2 top-2 border-l border-t", "right-2 top-2 border-r border-t", "bottom-2 left-2 border-b border-l", "bottom-2 right-2 border-b border-r"].map((p) => (
        <span key={p} aria-hidden className={`pointer-events-none absolute h-3 w-3 border-white/50 ${p}`} />
      ))}
    </div>
  );
}
