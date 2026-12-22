"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { MAPA } from "./dados";

/* Mapa estratégico de Agrestina · Fortaleza 360.
   Ruas, rodovias e quadras vêm do OpenStreetMap (dados.ts, gerado por script);
   a área construída foi traçada sobre a imagem de satélite. Duas vistas: 2D
   limpo e 3D oblíquo com volume nas quadras e o domo do cerco. */

export type Camada = "cerco" | "centro" | "corredor" | "predios" | "pracas" | "bairros" | "atalaias";

export const CAMADAS: { id: Camada; nome: string; cor: string; n: number; desc: string }[] = [
  { id: "cerco", nome: "Cerco eletrônico", cor: "#FF6343", n: 13, desc: "Leitura de placas nas 5 entradas e em 3 acessos rurais" },
  { id: "centro", nome: "Centro", cor: "#5FD3FF", n: 16, desc: "Praça, matriz, prefeitura, feira e comércio" },
  { id: "corredor", nome: "Corredor da BR-104", cor: "#E8EEF2", n: 6, desc: "Principais cruzamentos" },
  { id: "predios", nome: "Prédios públicos", cor: "#FFB547", n: 12, desc: "Escolas, UBS e secretarias, com cerca digital à noite" },
  { id: "pracas", nome: "Praças e lazer", cor: "#3DDC97", n: 6, desc: "Parque Ambiental, Arena Andorinhas e praças" },
  { id: "bairros", nome: "Bairros", cor: "#A98BFF", n: 7, desc: "Ruas principais dos bairros mais populosos" },
  { id: "atalaias", nome: "Totens Atalaia", cor: "#FFFFFF", n: 5, desc: "Entradas norte e sul, praça, feira e parque" },
];
const COR = Object.fromEntries(CAMADAS.map((c) => [c.id, c.cor])) as Record<Camada, string>;
const TODAS = Object.fromEntries(CAMADAS.map((c) => [c.id, true])) as Record<Camada, boolean>;
const v = (o: Record<string, string | number>) => o as CSSProperties;

/* ------------------------------ marcadores ------------------------------ */

function Cone({ x, y, a, cor, r = 24 }: { x: number; y: number; a: number; cor: string; r?: number }) {
  const ab = 26;
  const p = (g: number) => [x + r * Math.cos(((a + g) * Math.PI) / 180), y + r * Math.sin(((a + g) * Math.PI) / 180)];
  const [x1, y1] = p(-ab);
  const [x2, y2] = p(ab);
  return <path d={`M${x} ${y}L${x1.toFixed(1)} ${y1.toFixed(1)}A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}Z`} fill={cor} fillOpacity="0.13" stroke={cor} strokeOpacity="0.28" strokeWidth="0.5" />;
}

function Marcador({ c, x, y, s = 1 }: { c: Camada; x: number; y: number; s?: number }) {
  const cor = COR[c];
  const r = 5 * s;
  if (c === "cerco") return <rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill={cor} stroke="#050607" strokeWidth={1.2 * s} />;
  if (c === "corredor") return <path d={`M${x} ${y - r * 1.25}L${x + r * 1.25} ${y}L${x} ${y + r * 1.25}L${x - r * 1.25} ${y}Z`} fill={cor} stroke="#050607" strokeWidth={1.2 * s} />;
  if (c === "predios") return <path d={`M${x - r} ${y + r}V${y - r * 0.2}L${x} ${y - r * 1.2}L${x + r} ${y - r * 0.2}V${y + r}Z`} fill={cor} stroke="#050607" strokeWidth={1.2 * s} />;
  if (c === "pracas")
    return (
      <g>
        <circle cx={x} cy={y} r={r * 1.1} fill="#050607" stroke={cor} strokeWidth={2 * s} />
        <circle cx={x} cy={y} r={r * 0.45} fill={cor} />
      </g>
    );
  return <circle cx={x} cy={y} r={r} fill={cor} stroke="#050607" strokeWidth={1.2 * s} />;
}

function Atalaia({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  // totem estilizado: corpo claro, faixa ciano e giroflex vermelho/azul
  return (
    <g>
      <circle cx={x} cy={y} r={15 * s} stroke="#5FD3FF" strokeOpacity="0.55" className="ap-onda" style={v({ transformOrigin: `${x}px ${y}px` })} />
      <circle cx={x} cy={y} r={10 * s} fill="#050607" stroke="#5FD3FF" strokeWidth={1.4 * s} />
      <rect x={x - 2.6 * s} y={y - 6 * s} width={5.2 * s} height={12 * s} rx={1.2 * s} fill="#fff" />
      <rect x={x - 2.6 * s} y={y + 1 * s} width={5.2 * s} height={1.6 * s} fill="#5FD3FF" />
      <circle cx={x - 1.3 * s} cy={y - 7.4 * s} r={1.3 * s} fill="#FF3B3B" className="df-pisca" style={v({ "--dur": "0.9s" })} />
      <circle cx={x + 1.3 * s} cy={y - 7.4 * s} r={1.3 * s} fill="#3B7BFF" className="df-pisca" style={v({ "--dur": "0.9s", animationDelay: "0.45s" })} />
    </g>
  );
}

function Escudo({ x, y, t, s = 1, className = "" }: { x: number; y: number; t: string; s?: number; className?: string }) {
  const w = (t.length * 7.4 + 12) * s;
  const h = 15 * s;
  return (
    <g className={className}>
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} fill="#0b0d0f" stroke="rgb(255 255 255 / 0.7)" strokeWidth={0.9 * s} />
      <text x={x} y={y + 3.8 * s} textAnchor="middle" fontSize={10.5 * s} fill="#fff" letterSpacing={0.6 * s} className="ag-txt">
        {t}
      </text>
    </g>
  );
}

/* ------------------------------ vistas ------------------------------ */

function Vista2D({ ligada, satelite }: { ligada: Record<Camada, boolean>; satelite: boolean }) {
  const { d2, w, h } = MAPA;
  const dom = (cam: Camada) => ({ className: "df-camada", "data-ligada": String(ligada[cam]) });
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="block h-auto w-full" fill="none" role="img" aria-label="Mapa estratégico 2D de Agrestina com as câmeras com IA, os totens Atalaia e o cerco eletrônico">
      <defs>
        <pattern id="ag-grade" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M40 0H0V40" stroke="rgb(95 211 255 / 0.05)" strokeWidth="0.6" />
        </pattern>
        <radialGradient id="ag-radar" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(0 0) scale(420)">
          <stop offset="0" stopColor="#5FD3FF" stopOpacity="0.28" />
          <stop offset="1" stopColor="#5FD3FF" stopOpacity="0" />
        </radialGradient>
        <clipPath id="ag-clip-cerco">
          <path d={d2.cerco} />
        </clipPath>
      </defs>
      <rect width={w} height={h} fill="#050607" />
      {satelite && <image href="/proposta/agrestina/satelite.webp" x="0" y="0" width={w} height={h} preserveAspectRatio="none" opacity="0.55" />}
      <rect width={w} height={h} fill="url(#ag-grade)" />
      <path d={d2.area} fill="rgb(255 255 255 / 0.035)" stroke="rgb(255 255 255 / 0.14)" strokeWidth="0.8" strokeDasharray="2 3" />
      <path d={d2.parques} fill="#3DDC97" fillOpacity="0.1" stroke="#3DDC97" strokeOpacity="0.35" strokeWidth="0.6" />
      <path d={d2.quadras} fill="rgb(255 255 255 / 0.045)" stroke="rgb(255 255 255 / 0.1)" strokeWidth="0.45" />
      <path d={d2.vias.svc} stroke="rgb(255 255 255 / 0.12)" strokeWidth="0.5" />
      <path d={d2.vias.res} stroke="rgb(255 255 255 / 0.26)" strokeWidth="0.75" />
      <path d={d2.vias.ter} stroke="rgb(255 255 255 / 0.5)" strokeWidth="1.4" />
      <path d={d2.vias.pe} stroke="#050607" strokeWidth="5" />
      <path d={d2.vias.pe} stroke="rgb(255 255 255 / 0.75)" strokeWidth="2.4" />
      <path d={d2.vias.br} stroke="#050607" strokeWidth="6.5" />
      <path d={d2.vias.br} stroke="#fff" strokeWidth="3.4" />

      {/* cerco: anel, brilho e varredura */}
      <g {...dom("cerco")}>
        <g clipPath="url(#ag-clip-cerco)">
          <g className="ag-radar" style={v({ transformOrigin: "47% 52%" })}>
            <path d={`M${w * 0.47} ${h * 0.52}L${w * 0.47 + 440} ${h * 0.52 - 150}A460 460 0 0 1 ${w * 0.47 + 440} ${h * 0.52 + 150}Z`} fill="#5FD3FF" fillOpacity="0.07" />
          </g>
        </g>
        <path d={d2.cerco} stroke="#5FD3FF" strokeOpacity="0.16" strokeWidth="9" />
        <path d={d2.cerco} stroke="#5FD3FF" strokeOpacity="0.75" strokeWidth="1.4" className="df-fluxo" />
        <path d={d2.cerco} pathLength={1000} stroke="#fff" strokeWidth="2.4" strokeLinecap="round" className="ag-varre" />
      </g>

      {/* cones de visão e marcadores por camada */}
      {CAMADAS.filter((c) => c.id !== "atalaias").map((c) => (
        <g key={c.id} {...dom(c.id)}>
          {MAPA.pontos
            .filter((p) => p.c === c.id)
            .map((p, i) => (
              <Cone key={i} x={p.x} y={p.y} a={p.a} cor={c.cor} r={c.id === "cerco" ? 30 : 22} />
            ))}
          {MAPA.pontos
            .filter((p) => p.c === c.id)
            .map((p, i) => (
              <g key={i}>
                <title>{`${c.nome}: ${p.r}`}</title>
                {c.id === "cerco" && <circle cx={p.x} cy={p.y} r="9" stroke={c.cor} strokeOpacity="0.5" className="ap-onda" style={v({ transformOrigin: `${p.x}px ${p.y}px`, animationDelay: `${(i % 5) * 0.4}s` })} />}
                <Marcador c={c.id} x={p.x} y={p.y} />
              </g>
            ))}
        </g>
      ))}
      <g {...dom("atalaias")}>
        {MAPA.atalaias.map((a, i) => (
          <g key={i}>
            <title>{`Totem Atalaia: ${a.r}`}</title>
            <Atalaia x={a.x} y={a.y} />
          </g>
        ))}
      </g>

      {/* rótulos: no computador, rodovias e pontos de referência; no celular, só as rodovias e o centro, maiores */}
      {MAPA.rotulos.map((r, i) => (
        <g key={i}>
          <Escudo x={r.x} y={r.y} t={r.t} className="ag-so-desktop" />
          <Escudo x={r.x} y={r.y} t={r.t} s={2.1} className="ag-so-celular" />
        </g>
      ))}
      <g className="ag-so-desktop">
        {MAPA.marcos.map((m) => (
          <text key={m.t} x={m.x} y={m.y} textAnchor="middle" fontSize="9.5" fill="rgb(255 255 255 / 0.85)" letterSpacing="1.4" className="ag-txt" stroke="#050607" strokeWidth="3" paintOrder="stroke">
            {m.t.toUpperCase()}
          </text>
        ))}
      </g>
      <text x={MAPA.marcos[0].x} y={MAPA.marcos[0].y - 6} textAnchor="middle" fontSize="24" fill="#fff" letterSpacing="3" className="ag-txt ag-so-celular" stroke="#050607" strokeWidth="6" paintOrder="stroke">
        CENTRO
      </text>
    </svg>
  );
}

function Vista3D({ ligada }: { ligada: Record<Camada, boolean> }) {
  const { d3 } = MAPA;
  const dom = (cam: Camada) => ({ className: "df-camada", "data-ligada": String(ligada[cam]) });
  const { cx, cy, rx, ry } = d3.domo;
  const alt = rx * 0.5; // altura do domo
  return (
    <svg viewBox={`0 0 ${d3.w} ${d3.h}`} className="block h-auto w-full" fill="none" role="img" aria-label="Mapa estratégico 3D de Agrestina com o domo de proteção do Fortaleza 360">
      <defs>
        <linearGradient id="ag-domo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5FD3FF" stopOpacity="0.16" />
          <stop offset="1" stopColor="#5FD3FF" stopOpacity="0.02" />
        </linearGradient>
        <linearGradient id="ag-cortina" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5FD3FF" stopOpacity="0" />
          <stop offset="1" stopColor="#5FD3FF" stopOpacity="0.25" />
        </linearGradient>
      </defs>
      <rect width={d3.w} height={d3.h} fill="#050607" />
      <path d={d3.area} fill="rgb(255 255 255 / 0.04)" stroke="rgb(255 255 255 / 0.12)" strokeWidth="0.7" />
      <path d={d3.vias.res} stroke="rgb(255 255 255 / 0.2)" strokeWidth="0.6" />
      <path d={d3.vias.ter} stroke="rgb(255 255 255 / 0.42)" strokeWidth="1.1" />
      <path d={d3.vias.pe} stroke="rgb(255 255 255 / 0.7)" strokeWidth="2" />
      <path d={d3.vias.br} stroke="#fff" strokeWidth="2.8" />
      <g {...dom("cerco")}>
        <path d={d3.cerco} stroke="#5FD3FF" strokeOpacity="0.18" strokeWidth="8" />
        <path d={d3.cerco} stroke="#5FD3FF" strokeOpacity="0.8" strokeWidth="1.3" className="df-fluxo" />
        <path d={d3.cerco} pathLength={1000} stroke="#fff" strokeWidth="2.2" strokeLinecap="round" className="ag-varre" />
      </g>
      {/* quadras com volume, de trás para a frente */}
      <g>
        {d3.blocos.map(([pa, pb, teto, k], i) => (
          <g key={i}>
            {pb && <path d={pb} fill="#0e1418" stroke="#0e1418" strokeWidth="0.3" />}
            {pa && <path d={pa} fill="#18222a" stroke="#18222a" strokeWidth="0.3" />}
            <path d={teto} fill={`rgb(${Math.round(30 + 40 * k)} ${Math.round(44 + 60 * k)} ${Math.round(54 + 70 * k)})`} stroke="rgb(95 211 255 / 0.35)" strokeWidth="0.4" />
          </g>
        ))}
      </g>
      {/* pinos */}
      {CAMADAS.filter((c) => c.id !== "atalaias").map((c) => (
        <g key={c.id} {...dom(c.id)}>
          {MAPA.pontos
            .filter((p) => p.c === c.id)
            .map((p, i) => (
              <g key={i}>
                <line x1={p.x3} y1={p.y3} x2={p.x3} y2={p.y3 - 16} stroke={c.cor} strokeOpacity="0.7" strokeWidth="0.9" />
                <ellipse cx={p.x3} cy={p.y3} rx="3.5" ry="1.6" fill={c.cor} fillOpacity="0.5" />
                <Marcador c={c.id} x={p.x3} y={p.y3 - 16} s={0.9} />
              </g>
            ))}
        </g>
      ))}
      <g {...dom("atalaias")}>
        {MAPA.atalaias.map((a, i) => (
          <g key={i}>
            <line x1={a.x3} y1={a.y3} x2={a.x3} y2={a.y3 - 30} stroke="#5FD3FF" strokeWidth="1.2" />
            <Atalaia x={a.x3} y={a.y3 - 30} s={0.95} />
          </g>
        ))}
      </g>
      {/* domo do cerco */}
      <g {...dom("cerco")}>
        <path d={`M${cx - rx} ${cy}A${rx} ${alt} 0 0 1 ${cx + rx} ${cy}A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}Z`} fill="url(#ag-domo)" />
        <path d={`M${cx - rx} ${cy}A${rx} ${alt} 0 0 1 ${cx + rx} ${cy}`} stroke="#5FD3FF" strokeOpacity="0.55" strokeWidth="1" />
        {[0.72, 0.42].map((k) => (
          <path key={k} d={`M${cx - rx * k} ${cy - alt * Math.sqrt(1 - k * k) * 0.02}A${rx * k} ${alt * k * 0.55} 0 0 1 ${cx + rx * k} ${cy}`} stroke="#5FD3FF" strokeOpacity="0.18" strokeWidth="0.7" strokeDasharray="3 5" transform={`translate(0 ${-alt * Math.sqrt(1 - k * k)})`} />
        ))}
        <path d={`M${cx} ${cy - alt}V${cy}`} stroke="#5FD3FF" strokeOpacity="0.14" strokeDasharray="2 6" />
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} stroke="#5FD3FF" strokeOpacity="0.25" strokeDasharray="4 6" className="df-fluxo" />
        <g className="ag-domo-varre" style={v({ transformOrigin: `${cx}px ${cy}px` })}>
          <path d={`M${cx - rx} ${cy}A${rx} ${alt} 0 0 1 ${cx + rx} ${cy}`} stroke="#fff" strokeOpacity="0.5" strokeWidth="1.6" pathLength={100} strokeDasharray="10 90" className="ag-varre-domo" />
        </g>
      </g>
      {MAPA.rotulos.map((r, i) => (
        <g key={i}>
          <Escudo x={r.x3} y={r.y3} t={r.t} className="ag-so-desktop" />
          <Escudo x={r.x3} y={r.y3} t={r.t} s={2.1} className="ag-so-celular" />
        </g>
      ))}
      <g className="ag-so-desktop">
        {MAPA.marcos.map((m) => (
          <text key={m.t} x={m.x3} y={m.y3 - 22} textAnchor="middle" fontSize="9.5" fill="rgb(255 255 255 / 0.85)" letterSpacing="1.4" className="ag-txt" stroke="#050607" strokeWidth="3" paintOrder="stroke">
            {m.t.toUpperCase()}
          </text>
        ))}
      </g>
    </svg>
  );
}

/* ------------------------------ componente ------------------------------ */

function Botao({ ativo, onClick, children, rotulo }: { ativo: boolean; onClick: () => void; children: ReactNode; rotulo?: string }) {
  return (
    <button type="button" aria-pressed={ativo} aria-label={rotulo} onClick={onClick} className="df-botao">
      {children}
    </button>
  );
}

export function MapaEstrategico({ inicial = "2d", estatico = false, cabecalho }: { inicial?: "2d" | "3d"; estatico?: boolean; cabecalho?: ReactNode }) {
  const [modo, setModo] = useState<"2d" | "3d">(inicial);
  const [ligada, setLigada] = useState<Record<Camada, boolean>>(TODAS);
  const [satelite, setSatelite] = useState(false);
  const alterna = (c: Camada) => setLigada((l) => ({ ...l, [c]: !l[c] }));

  return (
    <div className="grid gap-[clamp(1rem,2vh,1.5rem)] lg:grid-cols-[auto_minmax(16rem,1fr)] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-[2.5vw]">
      {cabecalho && <div className="lg:col-start-2 lg:row-start-1">{cabecalho}</div>}
      <div className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:w-[min(calc((100svh-14.5rem)*1.138),60vw)]">
        {!estatico && (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Vista do mapa" className="flex">
              <Botao ativo={modo === "2d"} onClick={() => setModo("2d")}>
                Mapa 2D
              </Botao>
              <Botao ativo={modo === "3d"} onClick={() => setModo("3d")}>
                Vista 3D
              </Botao>
            </div>
            {modo === "2d" && (
              <Botao ativo={satelite} onClick={() => setSatelite((s) => !s)}>
                <span className="df-ponto bg-white" /> Satélite
              </Botao>
            )}
          </div>
        )}
        <div className="relative border border-white/10 bg-[#050607]">
          <div className={`transition-opacity duration-500 ${modo === "2d" ? "relative opacity-100" : "pointer-events-none absolute inset-0 opacity-0"}`} aria-hidden={modo !== "2d"}>
            <Vista2D ligada={ligada} satelite={satelite} />
          </div>
          <div className={`transition-opacity duration-500 ${modo === "3d" ? "relative opacity-100" : "pointer-events-none absolute inset-0 opacity-0"}`} aria-hidden={modo !== "3d"}>
            <Vista3D ligada={ligada} />
          </div>
          {["left-2 top-2 border-l border-t", "right-2 top-2 border-r border-t", "bottom-2 left-2 border-b border-l", "bottom-2 right-2 border-b border-r"].map((p) => (
            <span key={p} aria-hidden className={`pointer-events-none absolute h-3 w-3 border-white/40 ${p}`} />
          ))}
          <span className="ag-mono pointer-events-none absolute right-7 top-3 hidden items-center gap-2 text-[0.6rem] text-white/60 sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#5FD3FF]" /> Agrestina · PE
          </span>
        </div>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <p className="flex items-start gap-2.5 border border-[#FF6343]/45 bg-[#FF6343]/[0.06] px-3 py-2 text-[0.75rem] leading-snug text-white/80">
            <span aria-hidden className="mt-[0.4em] h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF6343]" />
            Planejamento ilustrativo – posições finais definidas após a vistoria técnica
          </p>
          <p className="text-[0.62rem] leading-snug text-white/35 sm:max-w-[34ch] sm:text-right">
            Ruas e rodovias: © OpenStreetMap contributors (ODbL). Satélite: Esri, Maxar, Earthstar Geographics e comunidade de usuários de SIG.
          </p>
        </div>
      </div>

      {/* legenda e camadas */}
      <div className="lg:col-start-2 lg:row-start-2">
        <p className="ag-mono mb-2.5 text-[0.66rem] text-white/45">Camadas · toque para ligar e desligar</p>
        <ul className="grid grid-cols-1 gap-1.5 min-[420px]:grid-cols-2 lg:grid-cols-1">
          {CAMADAS.map((c) => (
            <li key={c.id}>
              <button type="button" aria-pressed={ligada[c.id]} onClick={() => alterna(c.id)} className={`ag-camada-botao flex w-full items-center gap-3 border px-3 py-2 text-left transition-colors ${ligada[c.id] ? "border-white/25 bg-[#14181b]" : "border-white/10 bg-transparent opacity-50"}`}>
                <svg viewBox="-10 -10 20 20" className="h-5 w-5 shrink-0" aria-hidden>
                  {c.id === "atalaias" ? <Atalaia x={0} y={0} s={0.6} /> : <Marcador c={c.id} x={0} y={0} s={1.1} />}
                </svg>
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.85rem] leading-tight text-white">{c.nome}</span>
                  <span className="mt-0.5 block text-[0.7rem] leading-snug text-white/50">{c.desc}</span>
                </span>
                <span className="ap-num text-[1.05rem]" style={{ color: c.id === "atalaias" ? "#5FD3FF" : c.cor }}>
                  {c.n}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-3 border-t border-white/10 pt-3">
          <p className="ag-mono text-[0.62rem] leading-relaxed text-white/55">13 + 16 + 6 + 12 + 6 + 7</p>
          <p className="mt-1 text-[1.05rem] text-white">
            <span className="ap-num text-[#5FD3FF]">60</span> câmeras com IA · <span className="ap-num text-[#5FD3FF]">5</span> Atalaias
          </p>
        </div>
      </div>
    </div>
  );
}
