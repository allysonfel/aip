"use client";

import type { CSSProperties, ReactNode } from "react";
import { LogoA, LogoAIP } from "../../_compartilhado/Logos";
import { Conta, d } from "../../_compartilhado/slide";

const C = "#5FD3FF";
const Q = "#FF6343";
const L = "rgb(255 255 255 / 0.55)";
const F = "rgb(255 255 255 / 0.16)";

const v = (o: Record<string, string | number>) => o as CSSProperties;

/* ------------------------------ mini visuais dos cartões ------------------------------ */

/** Quadro pequeno de "tela de análise" (160 × 90) para os cartões. */
function Quadro({ children }: { children: ReactNode }) {
  return (
    <div className="relative overflow-hidden border border-white/[0.08] bg-[#050607]">
      <svg viewBox="0 0 160 90" aria-hidden className="block h-auto w-full" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M0 30H160M0 60H160M40 0V90M80 0V90M120 0V90" stroke="rgb(95 211 255 / 0.05)" />
        {children}
      </svg>
    </div>
  );
}

function Pessoa({ x, y, cor = L, e = 1 }: { x: number; y: number; cor?: string; e?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${e})`} stroke={cor} strokeWidth="1.4">
      <circle cx="0" cy="-12" r="3.2" />
      <path d="M0 -8.5V3M-5 -4.5h10M0 3l-4 8M0 3l4 8" />
    </g>
  );
}

function Cantos({ x, y, w, h, cor = C, t = 6 }: { x: number; y: number; w: number; h: number; cor?: string; t?: number }) {
  const r = x + w;
  const b = y + h;
  return <path d={`M${x} ${y + t}V${y}h${t} M${r - t} ${y}h${t}v${t} M${r} ${b - t}v${t}h-${t} M${x + t} ${b}h-${t}v-${t}`} stroke={cor} strokeWidth="1.5" />;
}

export type NomeMini =
  | "placas"
  | "cerca"
  | "briga"
  | "fogo"
  | "crianca"
  | "caida"
  | "restricao"
  | "busca"
  | "alertas"
  | "orgaos"
  | "fluxo"
  | "calor"
  | "pouco"
  | "picos"
  | "praca"
  | "permanencia"
  | "eventos"
  | "relatorio"
  | "vagas"
  | "lojista"
  | "furto";

const MINIS: Record<NomeMini, ReactNode> = {
  placas: (
    <>
      <rect x="44" y="28" width="72" height="34" fill="#f4f6f8" />
      <rect x="44" y="28" width="72" height="8" fill="#1f4fa3" />
      <text x="80" y="56" textAnchor="middle" fontSize="13" fontWeight="600" fill="#0a0c0e" fontFamily="var(--df-mono)">
        QYA4F21
      </text>
      <rect x="44" y="28" width="2" height="34" fill={C} className="df-le" style={v({ "--df-le": "70px" })} />
      <Cantos x={36} y={20} w={88} h={50} />
      <circle cx="140" cy="14" r="3" fill={Q} className="df-pisca" />
    </>
  ),
  cerca: (
    <>
      <path d="M30 20H130V72H30Z" stroke={Q} strokeWidth="1.4" className="df-cerca" fill={Q} fillOpacity="0.05" />
      <g className="df-cruza" style={v({ "--dx": "54px", "--dur": "3s" })}>
        <Pessoa x={14} y={58} cor="#fff" e={0.9} />
      </g>
      <text x="80" y="14" textAnchor="middle" fontSize="7" fill={L} fontFamily="var(--df-mono)" letterSpacing="1">
        22H — 6H
      </text>
    </>
  ),
  briga: (
    <>
      <g className="df-cruza" style={v({ "--dx": "26px", "--dur": "1.2s" })}>
        <Pessoa x={40} y={60} cor="#fff" />
        <path d="M24 48h-10M26 54h-14M24 60h-8" stroke={L} />
      </g>
      <g className="df-cruza" style={v({ "--dx": "22px", "--dur": "1.4s", "--atraso": "-.4s" })}>
        <Pessoa x={74} y={62} cor="#fff" />
      </g>
      <g className="df-cruza" style={v({ "--dx": "18px", "--dur": "1.3s", "--atraso": "-.8s" })}>
        <Pessoa x={110} y={60} cor="#fff" />
      </g>
      <circle cx="80" cy="50" r="40" stroke={Q} strokeOpacity="0.5" strokeDasharray="3 4" />
    </>
  ),
  fogo: (
    <>
      <path d="M20 80H140" stroke={F} />
      <circle cx="74" cy="34" r="14" fill="rgb(255 255 255 / 0.14)" className="ap-respira" />
      <circle cx="90" cy="24" r="10" fill="rgb(255 255 255 / 0.1)" className="ap-respira" style={{ animationDelay: "1.2s" }} />
      <circle cx="62" cy="22" r="8" fill="rgb(255 255 255 / 0.08)" className="ap-respira" style={{ animationDelay: "2.2s" }} />
      <path d="M80 78c-14-8-12-20-4-30 0 8 4 10 7 10-2-10 4-18 10-22-2 10 8 16 8 26 0 10-8 14-21 16z" fill={Q} fillOpacity="0.9" className="df-pisca" style={v({ "--dur": "1.4s" })} />
      <path d="M82 78c-6-4-5-10-1-14 1 4 3 5 5 5 0-4 2-7 4-8 0 6 4 8 2 12-1 3-4 5-10 5z" fill="#FFB547" />
      <Cantos x={52} y={12} w={60} h={70} cor={Q} />
      <text x="130" y="20" textAnchor="middle" fontSize="7" fill={Q} fontFamily="var(--df-mono)" letterSpacing="1">
        21:08
      </text>
    </>
  ),
  crianca: (
    <>
      <Pessoa x={30} y={64} />
      <Pessoa x={130} y={64} />
      <Pessoa x={56} y={66} e={0.8} />
      <g>
        <Pessoa x={96} y={70} cor={C} e={0.7} />
        <Cantos x={84} y={50} w={24} h={30} />
        <circle cx="96" cy="64" r="18" stroke={C} className="ap-onda" />
      </g>
      <text x="96" y="18" textAnchor="middle" fontSize="7" fill={C} fontFamily="var(--df-mono)" letterSpacing="1">
        CAMISETA VERMELHA
      </text>
    </>
  ),
  caida: (
    <>
      <g stroke="#fff" strokeWidth="1.4">
        <circle cx="54" cy="66" r="3.2" />
        <path d="M58 66h22M64 66l-4-6M72 66l4 6M80 66l6-4M80 66l6 4" />
      </g>
      <Cantos x={44} y={52} w={50} h={26} cor={Q} />
      <circle cx="69" cy="65" r="16" stroke={Q} className="ap-onda" />
      <text x="118" y="38" textAnchor="middle" fontSize="7" fill={Q} fontFamily="var(--df-mono)" letterSpacing="1">
        EMERGÊNCIA
      </text>
      <text x="118" y="50" textAnchor="middle" fontSize="7" fill={L} fontFamily="var(--df-mono)">
        00:12 sem levantar
      </text>
    </>
  ),
  restricao: (
    <>
      <circle cx="40" cy="38" r="12" stroke="#fff" strokeWidth="1.3" />
      <path d="M22 70c2-10 9-14 18-14s16 4 18 14" stroke="#fff" strokeWidth="1.3" />
      <Cantos x={24} y={22} w={32} h={34} cor={Q} />
      {[24, 40, 56].map((y, i) => (
        <g key={y}>
          <rect x="76" y={y - 6} width="64" height="12" fill={i === 1 ? Q : "rgb(255 255 255 / 0.06)"} fillOpacity={i === 1 ? 0.2 : 1} stroke={i === 1 ? Q : F} className={i === 1 ? "df-pisca" : undefined} />
          <rect x="80" y={y - 2} width={i === 1 ? 40 : 30} height="4" fill={i === 1 ? "#fff" : F} />
        </g>
      ))}
    </>
  ),
  busca: (
    <>
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i}>
          <rect x={14 + (i % 4) * 34} y={14 + Math.floor(i / 4) * 34} width="28" height="28" fill="rgb(255 255 255 / 0.04)" stroke={i === 6 ? C : F} />
          <Pessoa x={28 + (i % 4) * 34} y={36 + Math.floor(i / 4) * 34} cor={i === 6 ? C : "rgb(255 255 255 / 0.35)"} e={0.75} />
        </g>
      ))}
      <rect x="82" y="48" width="28" height="28" stroke={C} strokeWidth="1.6" className="df-pisca" />
    </>
  ),
  alertas: (
    <>
      <rect x="62" y="10" width="36" height="70" rx="5" stroke="#fff" strokeOpacity="0.6" />
      <rect x="67" y="24" width="26" height="16" fill={C} fillOpacity="0.15" stroke={C} strokeOpacity="0.7" className="df-pisca" />
      <rect x="67" y="45" width="26" height="4" fill={F} />
      <rect x="67" y="53" width="18" height="4" fill={F} />
      <circle cx="104" cy="16" r="4" fill={Q} />
      <circle cx="104" cy="16" r="4" stroke={Q} className="ap-onda" />
      <path d="M20 45h30" stroke={C} className="df-fluxo" />
      <path d="M110 45h30" stroke={C} className="df-fluxo" />
    </>
  ),
  orgaos: (
    <>
      <path d="M36 22 52 28v12c0 9-7 16-16 19-9-3-16-10-16-19V28z" stroke="#fff" strokeOpacity="0.7" />
      <path d="M30 40l4 4 8-8" stroke={C} strokeWidth="1.6" />
      <path d="M60 45H104" stroke={C} strokeWidth="1.6" className="df-fluxo" />
      <rect x="66" y="34" width="22" height="14" stroke={C} fill={C} fillOpacity="0.12" className="df-cruza" style={v({ "--dx": "18px", "--dur": "1.6s" })} />
      <path d="M112 66V36l18-10 18 10v30zM112 66h36M120 66V46h8v20M134 46h6v8h-6z" stroke="#fff" strokeOpacity="0.6" />
    </>
  ),
  fluxo: (
    <>
      {[30, 46, 58, 70, 52, 40, 64, 78, 60, 44, 34, 26].map((h, i) => (
        <rect key={i} x={14 + i * 11.5} y={82 - h} width="7" height={h} fill={i === 7 ? C : "rgb(255 255 255 / 0.22)"} className="df-sobe" style={v({ "--a": 0.55, "--b": 1, "--dur": `${2.6 + (i % 4) * 0.4}s`, "--atraso": `${-i * 0.3}s` })} />
      ))}
    </>
  ),
  calor: (
    <>
      <defs>
        <radialGradient id="mini-calor">
          <stop offset="0" stopColor={Q} stopOpacity="0.8" />
          <stop offset="0.45" stopColor="#FFB547" stopOpacity="0.35" />
          <stop offset="1" stopColor={C} stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M10 30H150M10 62H150M60 10V80" stroke={F} />
      <circle cx="44" cy="30" r="24" fill="url(#mini-calor)" className="ap-respira" />
      <circle cx="108" cy="62" r="20" fill="url(#mini-calor)" className="ap-respira" style={{ animationDelay: "1.4s" }} />
      <path id="mini-rota" d="M12 62H60V30H148" stroke={C} strokeDasharray="2 4" />
      <circle r="3" fill={C} className="df-percorre" style={v({ offsetPath: "path('M12 62H60V30H148')", "--dur": "4s" })} />
    </>
  ),
  pouco: (
    <>
      {Array.from({ length: 12 }, (_, i) => {
        const x = 14 + (i % 6) * 23;
        const y = 16 + Math.floor(i / 6) * 32;
        const fraca = i === 10;
        return <rect key={i} x={x} y={y} width="19" height="26" fill={fraca ? "none" : C} fillOpacity={fraca ? 0 : 0.08 + ((i * 7) % 5) * 0.06} stroke={fraca ? "#fff" : F} strokeDasharray={fraca ? "2 2" : undefined} />;
      })}
      <path d="M116 64V52m-4 4 4-4 4 4" stroke={C} strokeWidth="1.5" className="df-pisca" />
    </>
  ),
  picos: (
    <>
      <path d="M10 70C30 66 40 40 60 44S90 20 110 26 140 50 150 46" stroke={C} strokeWidth="1.6" />
      <path d="M10 74C30 72 40 56 60 58S90 46 110 50 140 62 150 60" stroke="rgb(255 255 255 / 0.4)" strokeWidth="1.2" strokeDasharray="3 3" />
      <circle cx="110" cy="26" r="3" fill={C} />
      <circle cx="110" cy="26" r="3" stroke={C} className="ap-onda" />
      <text x="110" y="16" textAnchor="middle" fontSize="7" fill={C} fontFamily="var(--df-mono)">
        PICO 19H
      </text>
    </>
  ),
  praca: (
    <>
      <circle cx="80" cy="48" r="32" stroke={Q} strokeOpacity="0.7" strokeDasharray="3 3" fill={Q} fillOpacity="0.05" />
      <circle cx="80" cy="48" r="34" stroke={Q} className="ap-onda" style={{ animationDuration: "3s" }} />
      {Array.from({ length: 22 }, (_, i) => {
        const a = (i * 137.5 * Math.PI) / 180;
        const r = Math.sqrt(((i * 53) % 97) / 97) * 26;
        return <circle key={i} cx={Math.round((80 + Math.cos(a) * r) * 10) / 10} cy={Math.round((48 + Math.sin(a) * r) * 10) / 10} r="1.8" fill="#fff" className="ap-deriva" style={v({ "--dx": `${(i % 5) - 2}px`, "--dy": `${(i % 3) - 1}px`, "--dur": `${4 + (i % 4)}s` })} />;
      })}
    </>
  ),
  permanencia: (
    <>
      <circle cx="50" cy="46" r="26" stroke={F} strokeWidth="3" />
      <circle cx="50" cy="46" r="26" stroke={C} strokeWidth="3" strokeDasharray="120 200" transform="rotate(-90 50 46)" />
      <text x="50" y="50" textAnchor="middle" fontSize="11" fill="#fff" fontFamily="var(--df-mono)">
        48 min
      </text>
      <circle cx="116" cy="34" r="8" stroke="#fff" strokeOpacity="0.6" strokeDasharray="2 2" />
      <path d="M100 64c2-9 8-13 16-13s14 4 16 13" stroke="#fff" strokeOpacity="0.6" strokeDasharray="2 2" />
      <text x="116" y="78" textAnchor="middle" fontSize="6.5" fill={L} fontFamily="var(--df-mono)" letterSpacing="1">
        ANÔNIMO
      </text>
    </>
  ),
  eventos: (
    <>
      <rect x="34" y="40" width="26" height="40" fill="rgb(255 255 255 / 0.22)" />
      <rect x="90" y="16" width="26" height="64" fill={C} className="df-sobe" style={v({ "--a": 0.7, "--b": 1, "--dur": "3s" })} />
      <text x="47" y="34" textAnchor="middle" fontSize="7" fill={L} fontFamily="var(--df-mono)">
        ANTES
      </text>
      <text x="138" y="30" textAnchor="middle" fontSize="11" fill={C} fontFamily="var(--df-mono)">
        +32%
      </text>
      <path d="M10 80H150" stroke={F} />
    </>
  ),
  relatorio: (
    <>
      <rect x="40" y="10" width="80" height="72" stroke="#fff" strokeOpacity="0.5" />
      <rect x="48" y="18" width="40" height="5" fill="#fff" fillOpacity="0.6" />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <rect x="48" y={32 + i * 9} width="16" height="4" fill={F} />
          <rect x="68" y={32 + i * 9} width={[44, 30, 38, 18, 26][i]} height="4" fill={i === 0 ? C : "rgb(255 255 255 / 0.3)"} className="ap-linha-x" />
        </g>
      ))}
    </>
  ),
  vagas: (
    <>
      {Array.from({ length: 16 }, (_, i) => {
        const livre = (i * 37 + 11) % 100 > 64;
        return <rect key={i} x={16 + (i % 8) * 16.5} y={i < 8 ? 18 : 52} width="13" height="22" fill={livre ? C : "rgb(255 255 255 / 0.3)"} fillOpacity={livre ? 0.2 : 1} stroke={livre ? C : "none"} className={i === 5 || i === 12 ? "df-pisca" : undefined} />;
      })}
      <path d="M10 46H150" stroke={F} strokeDasharray="6 6" />
    </>
  ),
  lojista: (
    <>
      <rect x="20" y="22" width="56" height="50" stroke="#fff" strokeOpacity="0.5" />
      <path d="M20 34h56M30 22v-6h36v6" stroke="#fff" strokeOpacity="0.5" />
      <rect x="104" y="14" width="34" height="64" rx="5" stroke="#fff" strokeOpacity="0.6" />
      <rect x="109" y="28" width="24" height="16" fill={C} fillOpacity="0.15" stroke={C} />
      <path d="M78 46h22" stroke={C} className="df-fluxo" />
      <circle cx="121" cy="56" r="5" fill={Q} className="df-pisca" />
    </>
  ),
  furto: (
    <>
      <rect x="20" y="16" width="44" height="60" stroke={F} />
      {[24, 38, 52].map((y) => (
        <path key={y} d={`M24 ${y}h36`} stroke={F} />
      ))}
      <Pessoa x={96} y={66} cor="#fff" />
      <rect x="100" y="50" width="8" height="8" fill={Q} className="df-cruza" style={v({ "--dx": "-6px", "--dur": "1.6s" })} />
      <Cantos x={82} y={38} w={34} h={42} cor={Q} />
      <text x="134" y="30" textAnchor="middle" fontSize="7" fill={Q} fontFamily="var(--df-mono)">
        ALERTA
      </text>
    </>
  ),
};

export function Mini({ nome }: { nome: NomeMini }) {
  return <Quadro>{MINIS[nome]}</Quadro>;
}

/* ------------------------------ painel da AIP (mockup) ------------------------------ */

const ALERTAS = [
  { hora: "19:42", local: "Corredor B", tipo: "Criança localizada", status: "Confirmado", aberto: true },
  { hora: "19:37", local: "Praça de Eventos", tipo: "Aglomeração", status: "Em andamento", aberto: true },
  { hora: "19:21", local: "Estacionamento · Entrada", tipo: "Placa em lista de restrição", status: "Equipe avisada", aberto: false },
  { hora: "18:58", local: "Estacionamento · Setor C", tipo: "Veículo parado por tempo anormal", status: "Verificado", aberto: false },
];

const HORAS = [22, 30, 41, 48, 44, 52, 61, 70, 66, 74, 88, 80];

export function Painel() {
  return (
    <div className="relative overflow-hidden border border-white/10 bg-[#07090b]">
      <div aria-hidden className="ap-varredura" style={{ "--t": "12s" } as CSSProperties} />
      {/* topo */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-[clamp(0.9rem,1.4vw,1.4rem)] py-3">
        <div className="flex items-center gap-4">
          <LogoAIP className="h-[clamp(0.8rem,1.1vw,1.05rem)] text-white" />
          <div className="df-mono hidden gap-1 text-[0.62rem] text-white/55 sm:flex">
            {["Mapa", "Alertas", "Câmeras", "Fluxo", "Relatórios"].map((u, i) => (
              <span key={u} className={`px-2.5 py-1 ${i === 0 ? "bg-white/10 text-white" : ""}`}>
                {u}
              </span>
            ))}
          </div>
        </div>
        <span className="df-mono flex items-center gap-2 text-[0.62rem] text-white/80">
          <span className="relative flex h-2 w-2">
            <span className="ap-onda absolute inset-0 rounded-full bg-[#5FD3FF]" />
            <span className="relative h-2 w-2 rounded-full bg-[#5FD3FF]" />
          </span>
          Ao vivo
        </span>
      </div>

      <div className="grid md:grid-cols-[1.15fr_1fr]">
        {/* mapa resumido */}
        <div className="border-b border-white/10 p-[clamp(0.8rem,1.2vw,1.2rem)] md:border-b-0 md:border-r">
          <p className="df-mono mb-2 text-[0.6rem] text-white/45">1º piso · calor agora</p>
          <svg viewBox="0 0 300 170" className="block h-auto w-full" fill="none" aria-hidden>
            <defs>
              <radialGradient id="pn-calor">
                <stop offset="0" stopColor={Q} stopOpacity="0.75" />
                <stop offset="0.45" stopColor="#FFB547" stopOpacity="0.3" />
                <stop offset="1" stopColor={C} stopOpacity="0" />
              </radialGradient>
            </defs>
            <path d="M8 22H100V10H282V70H292V162H8Z" stroke="rgb(255 255 255 / 0.5)" />
            {Array.from({ length: 8 }, (_, i) => (
              <rect key={i} x={54 + i * 17} y="64" width="15" height="38" fill="#101418" stroke="rgb(255 255 255 / 0.14)" />
            ))}
            <rect x="100" y="122" width="96" height="40" fill="#101418" stroke="rgb(255 255 255 / 0.14)" />
            <rect x="214" y="64" width="8" height="38" stroke="rgb(255 255 255 / 0.3)" />
            <rect x="228" y="58" width="8" height="38" stroke="rgb(255 255 255 / 0.3)" />
            <circle cx="130" cy="44" r="26" fill="url(#pn-calor)" className="ap-respira" />
            <circle cx="224" cy="80" r="28" fill="url(#pn-calor)" className="ap-respira" style={{ animationDelay: "1.2s" }} />
            <circle cx="30" cy="130" r="18" fill="url(#pn-calor)" className="ap-respira" style={{ animationDelay: "2s" }} />
            <circle cx="176" cy="56" r="4" fill={C} />
            <circle cx="176" cy="56" r="4" stroke={C} className="ap-onda" />
          </svg>
        </div>
        {/* indicadores + gráfico */}
        <div className="p-[clamp(0.8rem,1.2vw,1.2rem)]">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="df-mono text-[0.58rem] text-white/45">Pessoas hoje</p>
              <Conta ate={8362} milhar atraso={300} className="ap-num block text-[clamp(1.4rem,min(2.2vw,3.8vh),2.4rem)] leading-tight text-white" />
            </div>
            <div>
              <p className="df-mono text-[0.58rem] text-white/45">Vagas livres</p>
              <Conta ate={23} atraso={380} className="ap-num block text-[clamp(1.4rem,min(2.2vw,3.8vh),2.4rem)] leading-tight text-[#5FD3FF]" />
            </div>
          </div>
          <p className="df-mono mb-1.5 mt-3 text-[0.58rem] text-white/45">Fluxo por hora</p>
          <div className="flex h-[clamp(3.5rem,9vh,5.5rem)] items-end gap-[3px]">
            {HORAS.map((h, i) => (
              <span key={i} className={`ap-barra block flex-1 ${i === 10 ? "bg-[#5FD3FF]" : "bg-white/25"}`} style={{ height: `${h}%`, "--d": `${400 + i * 60}ms` } as CSSProperties} />
            ))}
          </div>
          <div className="df-mono mt-1 flex justify-between text-[0.52rem] text-white/35">
            <span>10h</span>
            <span>16h</span>
            <span>21h</span>
          </div>
        </div>
      </div>

      {/* alertas */}
      <ul className="divide-y divide-white/[0.07] border-t border-white/10 text-[clamp(0.74rem,min(0.92vw,1.7vh),1rem)]">
        {ALERTAS.map((a, i) => (
          <li key={a.hora} className="ap-in grid grid-cols-[3.4em_1fr_auto] items-center gap-x-3 px-[clamp(0.9rem,1.4vw,1.4rem)] py-[clamp(0.4rem,1vh,0.7rem)] md:grid-cols-[3.4em_minmax(0,0.9fr)_minmax(0,1.2fr)_auto]" style={d(700 + i * 160)}>
            <span className="ap-num text-white/55">{a.hora}</span>
            <span className="truncate text-white/90">{a.local}</span>
            <span className="col-start-2 truncate text-white/60 md:col-start-auto">{a.tipo}</span>
            <span className={`df-mono col-start-3 row-span-2 row-start-1 justify-self-end whitespace-nowrap border px-2 py-0.5 text-[0.62rem] md:col-start-auto md:row-span-1 md:row-start-auto ${a.aberto ? "border-[#5FD3FF]/45 text-[#5FD3FF]" : "border-white/12 text-white/50"}`}>{a.status}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------ app da segurança (mockup) ------------------------------ */

export function AppSeguranca() {
  return (
    <div className="mx-auto w-[min(16.5rem,74vw)] rounded-[2rem] border border-white/20 bg-[#030405] p-[0.45rem] shadow-[0_30px_80px_rgb(0_0_0/0.85)]">
      <div className="overflow-hidden rounded-[1.6rem] bg-[#090b0d]">
        <div className="flex items-center justify-between px-4 pb-2 pt-4">
          <span className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center bg-black ring-1 ring-white/15">
              <LogoA className="h-2.5 text-white" />
            </span>
            <span className="df-mono text-[0.58rem] text-white/80">Segurança</span>
          </span>
          <span className="relative flex h-2 w-2">
            <span className="ap-onda absolute inset-0 rounded-full bg-[#FF6343]" />
            <span className="relative h-2 w-2 rounded-full bg-[#FF6343]" />
          </span>
        </div>
        <div className="px-3 pb-4">
          <div className="border border-[#5FD3FF]/40 bg-[#5FD3FF]/[0.05]">
            <div className="relative aspect-video overflow-hidden bg-[#050607]">
              <svg viewBox="0 0 160 90" className="block h-full w-full" fill="none" aria-hidden>
                <path d="M0 70 60 40h40l60 30" stroke="rgb(255 255 255 / 0.12)" />
                <Pessoa x={40} y={66} />
                <Pessoa x={120} y={64} />
                <Pessoa x={84} y={70} cor={C} e={0.75} />
                <Cantos x={72} y={50} w={24} h={30} />
              </svg>
              <span className="df-mono absolute left-1.5 top-1.5 bg-black/70 px-1.5 py-0.5 text-[0.5rem] text-white/80">AO VIVO · 19:42</span>
            </div>
            <div className="p-2.5">
              <p className="df-mono text-[0.52rem] text-[#5FD3FF]">Busca visual · confirmada</p>
              <p className="mt-1 text-[0.82rem] leading-snug text-white">Criança localizada no Corredor B, 1º piso</p>
              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                <span className="df-mono bg-white py-1.5 text-center text-[0.52rem] text-black">Ver ao vivo</span>
                <span className="df-mono border border-white/25 py-1.5 text-center text-[0.52rem] text-white">Enviar equipe</span>
              </div>
            </div>
          </div>
          <ul className="mt-3 space-y-1.5">
            {[
              ["19:37", "Aglomeração · Praça"],
              ["19:21", "Placa em restrição"],
            ].map(([h, t]) => (
              <li key={h} className="flex items-center gap-2 border border-white/[0.08] px-2.5 py-2 text-[0.68rem] text-white/75">
                <span className="df-mono text-[0.56rem] text-white/45">{h}</span>
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
