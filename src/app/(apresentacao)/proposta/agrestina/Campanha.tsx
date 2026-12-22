"use client";

import type { CSSProperties, ReactNode } from "react";
import { SimboloF360 } from "./Visuais";

/* Peças das seções "O que Agrestina ganha" e "Comunicação e lançamento":
   ícones grandes animados e os mockups da campanha (placa na BR-104,
   post nas redes sociais, tela do vídeo institucional e selo). */

const C = "#5FD3FF";
const Q = "#FF6343";
const MONO = "var(--df-mono)";
const v = (o: Record<string, string | number>) => o as CSSProperties;

/* ------------------------------ ícones grandes ------------------------------ */

export type NomeGanho = "dissuasao" | "resposta" | "veiculo" | "prova" | "comercio" | "patrimonio" | "dados" | "referencia";

const ICONES: Record<NomeGanho, ReactNode> = {
  dissuasao: (
    <>
      <circle cx="24" cy="24" r="20" stroke={C} strokeOpacity="0.5" className="ap-onda" />
      <path d="M24 6l14 5v11c0 9.5-6 16.5-14 20-8-3.5-14-10.5-14-20V11z" stroke="#fff" strokeWidth="1.6" />
      <circle cx="24" cy="22" r="5.5" stroke={C} strokeWidth="1.6" />
      <circle cx="24" cy="22" r="1.8" fill={C} />
      <path d="M15 22c3-4.5 6-6.5 9-6.5s6 2 9 6.5c-3 4.5-6 6.5-9 6.5s-6-2-9-6.5z" stroke={C} strokeOpacity="0.6" />
    </>
  ),
  resposta: (
    <>
      <circle cx="24" cy="26" r="16" stroke="#fff" strokeWidth="1.6" />
      <path d="M20 6h8M24 6v4M37 13l2.5-2.5" stroke="#fff" strokeWidth="1.6" />
      <g className="ag-g-ponteiro">
        <path d="M24 26V14" stroke={C} strokeWidth="1.8" />
      </g>
      <circle cx="24" cy="26" r="2" fill={C} />
      <path d="M2 20h7M0 26h8M2 32h7" stroke={C} strokeOpacity="0.6" className="df-pisca" />
    </>
  ),
  veiculo: (
    <>
      <path d="M8 30l3.5-10c.6-1.8 2.3-3 4.2-3h16.6c1.9 0 3.6 1.2 4.2 3L40 30" stroke="#fff" strokeWidth="1.6" />
      <rect x="5" y="30" width="38" height="9" rx="2" stroke="#fff" strokeWidth="1.6" />
      <path d="M8 39v3M40 39v3" stroke="#fff" strokeWidth="1.6" />
      <rect x="17" y="32" width="14" height="5" fill="#fff" fillOpacity="0.9" />
      <rect x="17" y="32" width="14" height="1.4" fill="#1f4fa3" />
      <rect x="3" y="10" width="42" height="1.2" fill={C} className="ag-g-scan" />
      <circle cx="41" cy="9" r="3" fill={Q} className="df-pisca" style={v({ "--dur": "1.2s" })} />
    </>
  ),
  prova: (
    <>
      <rect x="4" y="9" width="30" height="22" stroke="#fff" strokeWidth="1.6" />
      <path d="M4 14h30M4 26h30" stroke="#fff" strokeOpacity="0.35" />
      <path d="M16 16.5v7l6-3.5z" fill={C} />
      <circle cx="33" cy="32" r="8" stroke={C} strokeWidth="1.8" fill="#050607" />
      <path d="M39 38l6 6" stroke={C} strokeWidth="2.2" />
      <path d="M29.5 32h7" stroke={C} strokeOpacity="0.7" className="df-pisca" />
    </>
  ),
  comercio: (
    <>
      <path d="M6 18h36l-3-9H9z" stroke="#fff" strokeWidth="1.6" />
      <path d="M6 18c0 3 2.2 4.5 4.5 4.5S15 21 15 18c0 3 2.2 4.5 4.5 4.5S24 21 24 18c0 3 2.2 4.5 4.5 4.5S33 21 33 18c0 3 2.2 4.5 4.5 4.5S42 21 42 18" stroke="#fff" strokeWidth="1.6" />
      <path d="M9 23v19h30V23" stroke="#fff" strokeWidth="1.6" />
      <path d="M20 42V31h8v11" stroke="#fff" strokeOpacity="0.5" />
      <g className="ag-g-sobe">
        <path d="M36 33V24M32 28l4-4 4 4" stroke={C} strokeWidth="1.8" />
      </g>
    </>
  ),
  patrimonio: (
    <>
      <path d="M6 42V22l16-9 16 9v20z" stroke="#fff" strokeWidth="1.6" />
      <path d="M18 42v-9h8v9M11 26h5M28 26h5" stroke="#fff" strokeOpacity="0.5" />
      <path d="M38 6a6 6 0 1 0 5 9.5A7 7 0 0 1 38 6z" fill={C} fillOpacity="0.85" />
      <path d="M2 45h44" stroke={C} strokeDasharray="2.5 2.5" className="ag-g-cerca" />
    </>
  ),
  dados: (
    <>
      <path d="M5 42h38M5 42V6" stroke="#fff" strokeWidth="1.6" />
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={10 + i * 8.5} y={42 - [12, 19, 15, 27][i]} width="5.5" height={[12, 19, 15, 27][i]} fill={i === 3 ? C : "rgb(255 255 255 / 0.35)"} className="ag-g-barra" style={v({ animationDelay: `${i * 0.15}s` })} />
      ))}
      <path d="M10 26l9-7 8 4 13-12" stroke={C} strokeWidth="1.4" strokeDasharray="60" className="ag-g-linha" />
    </>
  ),
  referencia: (
    <>
      <path d="M24 44s14-12.5 14-24a14 14 0 1 0-28 0c0 11.5 14 24 14 24z" stroke="#fff" strokeWidth="1.6" />
      <path d="M24 12l2.4 5 5.4.7-4 3.7 1 5.4-4.8-2.6-4.8 2.6 1-5.4-4-3.7 5.4-.7z" fill={C} />
      <circle cx="24" cy="20" r="18" stroke={C} strokeOpacity="0.45" className="ap-onda" />
    </>
  ),
};

export function IconeGanho({ nome, className = "" }: { nome: NomeGanho; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={`ag-g-icone ${className}`} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {ICONES[nome]}
    </svg>
  );
}

/* ------------------------------ selo ------------------------------ */

export function Selo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} fill="none" aria-label="Selo Agrestina Fortaleza 360 · Cidade Protegida" role="img">
      <defs>
        <path id="ag-selo-arco" d="M60 60m-45 0a45 45 0 1 1 90 0a45 45 0 1 1 -90 0" />
      </defs>
      <circle cx="60" cy="60" r="57" fill="#050607" stroke={C} strokeOpacity="0.7" />
      <circle cx="60" cy="60" r="36" stroke="rgb(255 255 255 / 0.2)" />
      <g className="ag-gira" style={{ transformOrigin: "60px 60px", animationDuration: "40s" }}>
        <text fontSize="8.2" fill="#fff" fontFamily={MONO} letterSpacing="2.1">
          <textPath href="#ag-selo-arco">AGRESTINA · FORTALEZA 360 · CIDADE PROTEGIDA ·</textPath>
        </text>
      </g>
      <SimboloF360 x={36} y={36} tam={48} />
    </svg>
  );
}

/* ------------------------------ mockups ------------------------------ */

/** Placa "Cidade monitorada por inteligência artificial" na entrada pela BR-104. */
export function MockupPlaca() {
  return (
    <div className="relative overflow-hidden border border-white/10 bg-[#06080a]">
      <svg viewBox="0 0 400 220" className="block h-auto w-full" fill="none" aria-label="Mockup da placa Cidade monitorada por inteligência artificial na entrada de Agrestina pela BR-104" role="img">
        <defs>
          <linearGradient id="ag-ceu" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0b1a26" />
            <stop offset="1" stopColor="#06080a" />
          </linearGradient>
          <linearGradient id="ag-asfalto" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#15191d" />
            <stop offset="1" stopColor="#0c0f12" />
          </linearGradient>
        </defs>
        <rect width="400" height="220" fill="url(#ag-ceu)" />
        {/* horizonte e morros */}
        <path d="M0 128c40-10 70-18 110-14s70 10 110 4 90-16 180-8v20H0z" fill="#0d1418" />
        <path d="M0 132h400" stroke="rgb(255 255 255 / 0.08)" />
        {/* estrada em perspectiva */}
        <path d="M170 132h40l150 88H40z" fill="url(#ag-asfalto)" />
        <path d="M190 134v8M190 150v12M190 172v18M190 200v20" stroke="#fff" strokeOpacity="0.55" strokeWidth="2" />
        <path d="M172 132L40 220M208 132l152 88" stroke="#fff" strokeOpacity="0.25" />
        {/* escudo BR-104 */}
        <g transform="translate(72 116)">
          <path d="M0 18V0h22v18" stroke="#fff" strokeOpacity="0.4" />
          <path d="M-8 -24h38v14c0 8-8 13-19 15C0 3-8-2-8-10z" fill="#f4f6f8" />
          <text x="11" y="-12" textAnchor="middle" fontSize="7" fontWeight="700" fill="#0a0c0e" fontFamily={MONO}>
            BR
          </text>
          <text x="11" y="-3" textAnchor="middle" fontSize="8" fontWeight="700" fill="#0a0c0e" fontFamily={MONO}>
            104
          </text>
        </g>
        {/* placa */}
        <g transform="translate(232 28)">
          <path d="M22 72V128M118 72V128" stroke="#9aa4ab" strokeWidth="3" />
          <rect x="0" y="0" width="140" height="76" fill="#07141d" stroke={C} strokeWidth="1.4" />
          <rect x="0" y="0" width="140" height="76" fill="none" stroke={C} strokeOpacity="0.25" strokeWidth="6" className="df-pisca" style={v({ "--dur": "3s" })} />
          <SimboloF360 x={8} y={9} tam={26} animado />
          <text x="40" y="18" fontSize="6.2" fill={C} fontFamily={MONO} letterSpacing="1.2">
            AGRESTINA
          </text>
          <text x="40" y="30" fontSize="9.5" fontWeight="600" fill="#fff" letterSpacing="-0.2">
            Fortaleza 360
          </text>
          <path d="M8 42h124" stroke="rgb(255 255 255 / 0.18)" />
          <text x="8" y="54" fontSize="8.4" fontWeight="600" fill="#fff">
            Cidade monitorada por
          </text>
          <text x="8" y="65" fontSize="8.4" fontWeight="600" fill="#fff">
            inteligência artificial
          </text>
          <circle cx="128" cy="60" r="3" fill={Q} className="df-pisca" style={v({ "--dur": "1.6s" })} />
        </g>
        {/* faróis chegando */}
        <g className="ag-g-farol">
          <circle cx="196" cy="140" r="2.2" fill="#fff" />
          <circle cx="204" cy="140" r="2.2" fill="#fff" />
        </g>
        <text x="12" y="210" fontSize="7" fill="rgb(255 255 255 / 0.55)" fontFamily={MONO} letterSpacing="1">
          ENTRADA · BR-104 NORTE
        </text>
      </svg>
    </div>
  );
}

/** Post nas redes sociais, dentro de um celular. */
export function MockupPost() {
  return (
    <div className="mx-auto w-full max-w-[13.5rem] rounded-[1.6rem] border border-white/15 bg-[#0b0e11] p-2 shadow-[0_20px_60px_-20px_rgb(95_211_255_/_0.35)]">
      <div className="overflow-hidden rounded-[1.2rem] bg-[#050607]">
        <div className="flex items-center gap-2 px-3 py-2">
          <span className="grid h-6 w-6 place-items-center rounded-full border border-white/20 text-[0.5rem] text-white/70">PA</span>
          <span className="min-w-0">
            <span className="block truncate text-[0.62rem] leading-tight text-white">Prefeitura de Agrestina</span>
            <span className="block text-[0.5rem] leading-tight text-white/45">Patrocinado · institucional</span>
          </span>
        </div>
        <div className="relative aspect-square overflow-hidden bg-[radial-gradient(circle_at_50%_40%,#0d2a3a,#050607_70%)]">
          <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
            <SimboloF360 className="h-14 w-14" animado />
            <p className="mt-2 text-[0.55rem] tracking-[0.25em] text-[#5FD3FF]">AGRESTINA</p>
            <p className="font-titulo text-[1.05rem] leading-tight tracking-[-0.02em] text-white">Fortaleza 360</p>
            <p className="mt-2 text-[0.62rem] leading-snug text-white/75">A cidade que vê, entende e protege.</p>
          </div>
          <span className="absolute left-2 top-2 border border-white/25 px-1.5 py-0.5 text-[0.45rem] tracking-[0.15em] text-white/70">70 CÂMERAS COM IA</span>
        </div>
        <div className="flex items-center gap-3 px-3 py-2 text-white/80">
          <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#FF6343]" fill="currentColor" aria-hidden>
            <path d="M12 21s-7.5-4.6-9.5-9.2C1 8.4 3.2 5 6.6 5c2 0 3.4 1.1 4.4 2.6C12 6.1 13.4 5 15.4 5 18.8 5 21 8.4 19.5 11.8 17.5 16.4 12 21 12 21z" />
          </svg>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
            <path d="M4 5h16v11H9l-5 4z" />
          </svg>
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
            <path d="M4 12l16-8-6 16-3-6z" />
          </svg>
        </div>
        <p className="px-3 pb-3 text-[0.55rem] leading-snug text-white/60">
          <span className="text-white">Agrestina agora é Fortaleza 360.</span> Câmeras com IA nas entradas e no centro, 24 horas por dia.
        </p>
      </div>
    </div>
  );
}

/** Tela do vídeo institucional. */
export function MockupVideo() {
  return (
    <div className="relative overflow-hidden border border-white/10 bg-[#050607]">
      <svg viewBox="0 0 320 180" className="block h-auto w-full" fill="none" aria-label="Tela do vídeo institucional do Fortaleza 360" role="img">
        <defs>
          <radialGradient id="ag-video-luz" cx="0.5" cy="0.6" r="0.6">
            <stop offset="0" stopColor="#0f3347" />
            <stop offset="1" stopColor="#050607" />
          </radialGradient>
        </defs>
        <rect width="320" height="180" fill="url(#ag-video-luz)" />
        {/* cidade e domo */}
        <ellipse cx="160" cy="128" rx="120" ry="26" stroke={C} strokeOpacity="0.55" strokeDasharray="3 3" />
        <path d="M40 128a120 86 0 0 1 240 0" stroke={C} strokeOpacity="0.25" />
        <path d="M80 128a80 58 0 0 1 160 0" stroke={C} strokeOpacity="0.15" />
        {[[100, 22], [118, 34], [136, 18], [152, 44], [170, 30], [188, 38], [206, 24], [222, 16]].map(([x, h], i) => (
          <rect key={i} x={x} y={128 - h} width="12" height={h} fill="rgb(255 255 255 / 0.08)" stroke="rgb(255 255 255 / 0.25)" strokeWidth="0.6" />
        ))}
        <g transform="translate(250 82)">
          <rect x="-3" y="0" width="6" height="40" fill="#e9edf0" />
          <rect x="-4" y="-4" width="8" height="3" fill="#5fa8ff" className="df-pisca" style={v({ "--dur": "0.9s" })} />
        </g>
        {/* título */}
        <text x="20" y="34" fontSize="7" fill={C} fontFamily={MONO} letterSpacing="1.6">
          VÍDEO INSTITUCIONAL
        </text>
        <text x="20" y="52" fontSize="15" fontWeight="600" fill="#fff" letterSpacing="-0.3">
          O cerco inteligente
        </text>
        <text x="20" y="68" fontSize="15" fontWeight="600" fill="#fff" letterSpacing="-0.3">
          de Agrestina
        </text>
        {/* play */}
        <circle cx="160" cy="92" r="15" fill="rgb(5 6 7 / 0.6)" stroke="#fff" strokeOpacity="0.8" />
        <path d="M155 84v16l13-8z" fill="#fff" />
        {/* barra de reprodução */}
        <path d="M20 164H300" stroke="rgb(255 255 255 / 0.2)" strokeWidth="2" />
        <path d="M20 164H300" stroke={C} strokeWidth="2" className="ag-g-progresso" />
        <text x="300" y="156" textAnchor="end" fontSize="6.5" fill="rgb(255 255 255 / 0.55)" fontFamily={MONO}>
          01:24 / 02:30
        </text>
      </svg>
    </div>
  );
}
