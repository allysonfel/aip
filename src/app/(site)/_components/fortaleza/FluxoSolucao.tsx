"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

/*
 * "A solução": fluxo animado do Fortaleza 360, da câmera a quem pode agir.
 * Câmeras + regras do local → inteligência artificial → tudo normal (verde) ou
 * risco identificado (laranja) → aplicativo/WhatsApp e painel ao mesmo tempo →
 * responsável → forças de segurança → registro, com a volta tracejada para a IA.
 *
 * Peças isométricas em SVG (metal escuro, vidro e bordas acesas) ligadas por
 * linhas finas; um ponto de luz com o ícone da situação percorre o caminho e
 * cada peça acende e cresce um pouco na sua vez. Cada volta traz uma situação
 * (invasão, placa de interesse, tudo normal, fumaça, pessoa caída).
 * Os textos ficam em HTML por cima do desenho, em unidades da largura do
 * desenho (cqw), para quebrar linha sozinhos em qualquer idioma sem cruzar as linhas.
 * Computador: da esquerda para a direita. Celular: de cima para baixo, uma peça por linha.
 * Só anima enquanto aparece na tela; com "reduzir movimento", fica parado e todo aceso.
 */

const C = "#5fd3ff";
const L_ = "#ff8a3d"; // laranja: só o risco
const G = "#3dd68c"; // verde: só o "tudo normal"

type Pt = [number, number];
type V3 = [number, number, number];
type Tons = [string, string, string];

const p = (x: number, y: number, z = 0): Pt => [(x - y) * 0.866, (x + y) * 0.5 - z];
const pts = (l: V3[]) => l.map((v) => p(v[0], v[1], v[2]).join(",")).join(" ");

const METAL: Tons = ["#343b45", "#252b33", "#1b2026"];
const ESCURO: Tons = ["#262c34", "#1c2127", "#15191e"];
const BORDA = "rgb(95 211 255 / 0.45)";

function Prisma({ x, y, z = 0, w, d, h, tons = METAL, traco = BORDA }: { x: number; y: number; z?: number; w: number; d: number; h: number; tons?: Tons; traco?: string }) {
  return (
    <g stroke={traco} strokeWidth="0.14" strokeLinejoin="round">
      <polygon points={pts([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]])} fill={tons[1]} />
      <polygon points={pts([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]])} fill={tons[2]} />
      <polygon points={pts([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]])} fill={tons[0]} />
    </g>
  );
}
const face = (l: V3[], cor: string, op = 1, traco?: string) => <polygon points={pts(l)} fill={cor} fillOpacity={op} stroke={traco} strokeWidth={traco ? 0.16 : undefined} />;

/* ------------------------------ peças ------------------------------ */

type Estado = { on: boolean; cor: string };

function PecaCamera({ on }: Estado) {
  const [lx, ly] = p(5.05, 0, 9.2);
  return (
    <>
      <Prisma x={-3} y={-3} z={0} w={6} d={6} h={0.8} tons={ESCURO} />
      <Prisma x={-0.6} y={-0.6} z={0.8} w={1.2} d={1.2} h={6.6} tons={ESCURO} />
      <Prisma x={-5} y={-2.2} z={7.4} w={10} d={4.4} h={3.6} />
      {face([[-5, -2.2, 11.02], [5, -2.2, 11.02], [5, 2.2, 11.02], [-5, 2.2, 11.02]], C, 0.07)}
      <circle cx={lx} cy={ly} r="1.7" fill="#07090b" stroke={C} strokeWidth="0.35" />
      <circle cx={lx} cy={ly} r={on ? 0.75 : 0.5} fill={C} />
    </>
  );
}

function PecaRegras({ on }: Estado) {
  const zona: V3[] = [[-5, -4, 1.02], [3, -5.5, 1.02], [5.5, 2, 1.02], [-1, 5.5, 1.02], [-5.5, 2.5, 1.02]];
  return (
    <>
      <Prisma x={-7} y={-7} z={0} w={14} d={14} h={1} tons={ESCURO} />
      {face(zona, C, on ? 0.2 : 0.1, C)}
      {/* painel de vidro com a lista e o relógio */}
      <Prisma x={-6} y={-7.6} z={1} w={7.5} d={0.5} h={7} tons={["#1f2a33", "#18232b", "#121a20"]} />
      {face([[-5.4, -7.09, 1.6], [0.9, -7.09, 1.6], [0.9, -7.09, 7.4], [-5.4, -7.09, 7.4]], C, 0.12)}
      {[6.4, 5.1, 3.8].map((z, i) => {
        const [a, b] = p(-4.6, -7.08, z);
        const [c, d] = p(-4.6 + 4.4 - i * 1.1, -7.08, z);
        return <line key={z} x1={a} y1={b} x2={c} y2={d} stroke="rgb(255 255 255 / 0.7)" strokeWidth="0.3" strokeLinecap="round" />;
      })}
      {([[3.5, 3, 1], [-3, 0, 1]] as V3[]).map((q, i) => {
        const [x, y] = p(...q);
        return (
          <g key={i}>
            <line x1={x} y1={y} x2={x} y2={y - 2.6} stroke={C} strokeWidth="0.3" />
            <circle cx={x} cy={y - 2.9} r="0.7" fill={C} />
          </g>
        );
      })}
    </>
  );
}

function estrela(cx: number, cy: number, r: number) {
  return Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.44 : r;
    return `${(cx + Math.cos(a) * rr).toFixed(2)},${(cy + Math.sin(a) * rr).toFixed(2)}`;
  }).join(" ");
}

function PecaIA({ on }: Estado) {
  const [sx, sy] = p(0, 0, 11.5);
  return (
    <>
      <Prisma x={-12} y={-12} z={0} w={24} d={24} h={4} tons={["#222830", "#191e24", "#13171b"]} />
      {face([[-10, -10, 4.02], [10, -10, 4.02], [10, 10, 4.02], [-10, 10, 4.02]], C, on ? 0.12 : 0.06, "rgb(95 211 255 / 0.6)")}
      {/* anel de 360° no chão da peça */}
      <ellipse cx={p(0, 0, 4.03)[0]} cy={p(0, 0, 4.03)[1]} rx={7.6 * 1.22} ry={7.6 * 0.71} fill="none" stroke={C} strokeOpacity="0.55" strokeWidth="0.22" strokeDasharray="0.8 0.6" />
      {/* feixe e a estrela do Fortaleza 360 */}
      <path d={`M${sx - 0.25} ${sy + 4} L${p(0, 0, 4.03)[0] - 2.4} ${p(0, 0, 4.03)[1]} L${p(0, 0, 4.03)[0] + 2.4} ${p(0, 0, 4.03)[1]} L${sx + 0.25} ${sy + 4}Z`} fill={C} opacity={on ? 0.16 : 0.07} />
      <polygon points={estrela(sx + 0.55, sy + 0.55, 6.4)} fill="#0b1014" opacity="0.9" />
      <polygon points={estrela(sx, sy, 6.4)} fill="#1a222b" stroke={C} strokeWidth="0.32" strokeLinejoin="round" />
      <polygon points={estrela(sx, sy, 3.6)} fill="none" stroke={C} strokeOpacity="0.35" strokeWidth="0.18" />
      <circle cx={sx} cy={sy} r={on ? 1.05 : 0.8} fill={C} />
    </>
  );
}

function PecaCelular({ on, cor, tipo }: Estado & { tipo: "alerta" | "confirma" }) {
  const [x, y] = p(0, 0.61, 7);
  return (
    <>
      <Prisma x={-3.4} y={-0.6} z={0} w={6.8} d={1.2} h={13.4} tons={ESCURO} />
      {face([[-2.8, 0.61, 1.3], [2.8, 0.61, 1.3], [2.8, 0.61, 12.2], [-2.8, 0.61, 12.2]], tipo === "alerta" && on ? cor : C, on ? 0.3 : 0.14)}
      {tipo === "alerta" ? (
        <>
          {face([[-2.2, 0.62, 8.6], [2.2, 0.62, 8.6], [2.2, 0.62, 11.2], [-2.2, 0.62, 11.2]], "#fff", on ? 0.85 : 0.5)}
          {face([[-1.8, 0.63, 9.3], [-0.4, 0.63, 9.3], [-0.4, 0.63, 10.6], [-1.8, 0.63, 10.6]], on ? cor : C, 0.9)}
          {[6.6, 5.4].map((z, i) => {
            const [a, b] = p(-2, 0.62, z);
            const [c, d] = p(1.6 - i, 0.62, z);
            return <line key={z} x1={a} y1={b} x2={c} y2={d} stroke="rgb(255 255 255 / 0.6)" strokeWidth="0.3" strokeLinecap="round" />;
          })}
        </>
      ) : (
        <>
          <circle cx={x} cy={y} r="2.3" fill="none" stroke={on ? "#fff" : C} strokeWidth="0.35" />
          <path d={`M${x - 1.1} ${y + 0.1}l0.8 0.9 1.6-1.9`} fill="none" stroke={on ? "#fff" : C} strokeWidth="0.42" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </>
  );
}

function PecaPainel({ on }: Estado) {
  return (
    <>
      <Prisma x={-3} y={-2.5} z={0} w={6} d={5} h={0.6} tons={ESCURO} />
      <Prisma x={-0.7} y={-0.6} z={0.6} w={1.4} d={1.2} h={3.4} tons={ESCURO} />
      <Prisma x={-7.4} y={-0.6} z={4} w={14.8} d={1.2} h={9.4} tons={ESCURO} />
      {face([[-6.8, 0.61, 4.6], [6.8, 0.61, 4.6], [6.8, 0.61, 12.8], [-6.8, 0.61, 12.8]], C, on ? 0.14 : 0.08)}
      {/* quatro câmeras e o mapa */}
      {[
        [-6.2, 8.9],
        [-2.6, 8.9],
        [-6.2, 5.2],
        [-2.6, 5.2],
      ].map(([x0, z0], i) => face([[x0, 0.62, z0], [x0 + 3.2, 0.62, z0], [x0 + 3.2, 0.62, z0 + 3.3], [x0, 0.62, z0 + 3.3]], C, i === 0 && on ? 0.55 : 0.28))}
      {face([[1.2, 0.62, 5.2], [6.2, 0.62, 5.2], [6.2, 0.62, 12.2], [1.2, 0.62, 12.2]], "#0b1418", 0.9, "rgb(95 211 255 / 0.5)")}
      <polygon points={pts([[2, 0.63, 6.2], [5.4, 0.63, 7], [5, 0.63, 10.8], [2.4, 0.63, 11]])} fill="none" stroke={C} strokeWidth="0.25" />
      <circle cx={p(3.8, 0.63, 8.8)[0]} cy={p(3.8, 0.63, 8.8)[1]} r="0.7" fill={on ? L_ : C} />
    </>
  );
}

function PecaEscudo({ on }: Estado) {
  // escudo genérico (sem brasão), de pé, com espessura
  const [cx, cy] = p(0, 0, 8);
  const forma = (dx: number, dy: number, s = 1) =>
    `M${cx + dx} ${cy - 6.6 * s + dy} L${cx + 5.4 * s + dx} ${cy - 4.6 * s + dy} L${cx + 5 * s + dx} ${cy + 1.2 * s + dy} Q${cx + 4 * s + dx} ${cy + 5.4 * s + dy} ${cx + dx} ${cy + 7.6 * s + dy} Q${cx - 4 * s + dx} ${cy + 5.4 * s + dy} ${cx - 5 * s + dx} ${cy + 1.2 * s + dy} L${cx - 5.4 * s + dx} ${cy - 4.6 * s + dy}Z`;
  return (
    <>
      <Prisma x={-4} y={-4} z={0} w={8} d={8} h={1} tons={ESCURO} />
      <path d={forma(1.1, 0.7)} fill="#12161b" />
      <path d={forma(0, 0)} fill="#2a313a" stroke={C} strokeWidth="0.34" strokeLinejoin="round" />
      <path d={forma(0, 0.3, 0.66)} fill={C} fillOpacity={on ? 0.2 : 0.08} stroke={C} strokeOpacity="0.5" strokeWidth="0.2" />
      <path d={`M${cx - 2} ${cy + 0.4}l1.5 1.7 3-3.4`} fill="none" stroke={on ? "#fff" : C} strokeWidth="0.45" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

function PecaRegistro({ on }: Estado) {
  return (
    <>
      {[0, 1.3, 2.6].map((z, i) => (
        <Prisma key={z} x={-6 + i * 0.5} y={-4.5 - i * 0.5} z={z} w={12} d={9} h={1} tons={i === 2 ? METAL : ESCURO} />
      ))}
      {face([[-4.5, -4.5, 3.62], [1.2, -4.5, 3.62], [1.2, 1.8, 3.62], [-4.5, 1.8, 3.62]], C, on ? 0.45 : 0.25, "rgb(95 211 255 / 0.7)")}
      {[-2.5, -0.5, 1.5].map((y, i) => {
        const [a, b] = p(2.4, y - 1, 3.63);
        const [c, d] = p(5.4 - i * 0.8, y - 1, 3.63);
        return <line key={y} x1={a} y1={b} x2={c} y2={d} stroke="rgb(255 255 255 / 0.65)" strokeWidth="0.3" strokeLinecap="round" />;
      })}
    </>
  );
}

/* ------------------------------ layouts ------------------------------ */

type No = "cameras" | "regras" | "ia" | "normal" | "risco" | "app" | "painel" | "responsavel" | "forcas" | "registro" | "volta";
type Aresta = "cameras" | "regras" | "saida" | "normal" | "risco" | "aApp" | "aPainel" | "dApp" | "dPainel" | "forcas" | "registro" | "volta";
type Peca = { x: number; y: number; k: number };
type Caixa = { x: number; y: number; w: number; alinha: "center" | "left"; meio?: boolean };
type Layout = {
  w: number;
  h: number;
  nome: number;
  frase: number;
  token: number;
  pecas: Partial<Record<No, Peca>>;
  textos: Record<No, Caixa>;
  arestas: Record<Aresta, Pt[]>;
  chip: Caixa; // nome da situação, junto de "Risco identificado"
};

const HORIZONTAL: Layout = {
  w: 1700,
  h: 770,
  nome: 28.5,
  frase: 23,
  token: 21,
  pecas: {
    cameras: { x: 125, y: 170, k: 5.4 },
    regras: { x: 125, y: 470, k: 5.2 },
    ia: { x: 440, y: 320, k: 6.4 },
    app: { x: 965, y: 180, k: 5.2 },
    painel: { x: 965, y: 478, k: 5 },
    responsavel: { x: 1226, y: 329, k: 5.2 },
    forcas: { x: 1428, y: 329, k: 5.4 },
    registro: { x: 1600, y: 329, k: 5.1 },
  },
  textos: {
    cameras: { x: 125, y: 248, w: 236, alinha: "center" },
    regras: { x: 125, y: 548, w: 236, alinha: "center" },
    ia: { x: 440, y: 62, w: 300, alinha: "center" },
    normal: { x: 832, y: 64, w: 520, alinha: "left" },
    risco: { x: 634, y: 316, w: 178, alinha: "left" },
    app: { x: 965, y: 264, w: 240, alinha: "center" },
    painel: { x: 965, y: 560, w: 240, alinha: "center" },
    responsavel: { x: 1226, y: 404, w: 200, alinha: "center" },
    forcas: { x: 1428, y: 410, w: 196, alinha: "center" },
    registro: { x: 1600, y: 404, w: 158, alinha: "center" },
    volta: { x: 1064, y: 716, w: 760, alinha: "center" },
  },
  chip: { x: 634, y: 342, w: 178, alinha: "left" },
  arestas: {
    cameras: [[178, 170], [262, 170], [262, 318], [318, 318]],
    regras: [[180, 470], [262, 470], [262, 342], [318, 342]],
    saida: [[562, 329], [622, 329]],
    normal: [[622, 329], [622, 90], [800, 90]],
    risco: [[622, 329], [822, 329]],
    aApp: [[822, 329], [822, 180], [936, 180]],
    aPainel: [[822, 329], [822, 478], [918, 478]],
    dApp: [[996, 180], [1104, 180], [1104, 329], [1196, 329]],
    dPainel: [[1012, 478], [1104, 478], [1104, 329], [1196, 329]],
    forcas: [[1262, 329], [1384, 329]],
    registro: [[1472, 329], [1552, 329]],
    volta: [[1648, 329], [1690, 329], [1690, 696], [440, 696], [440, 440]],
  },
};

const VERTICAL: Layout = {
  w: 390,
  h: 1330,
  nome: 18,
  frase: 15.5,
  token: 14,
  pecas: {
    cameras: { x: 84, y: 62, k: 2.7 },
    regras: { x: 84, y: 196, k: 2.6 },
    ia: { x: 84, y: 348, k: 2.75 },
    app: { x: 84, y: 646, k: 2.9 },
    painel: { x: 84, y: 790, k: 2.5 },
    responsavel: { x: 84, y: 930, k: 2.9 },
    forcas: { x: 84, y: 1068, k: 2.7 },
    registro: { x: 84, y: 1206, k: 2.6 },
  },
  textos: {
    cameras: { x: 150, y: 62, w: 232, alinha: "left", meio: true },
    regras: { x: 150, y: 196, w: 232, alinha: "left", meio: true },
    ia: { x: 150, y: 342, w: 232, alinha: "left", meio: true },
    normal: { x: 150, y: 462, w: 232, alinha: "left", meio: true },
    risco: { x: 106, y: 532, w: 276, alinha: "left", meio: true },
    app: { x: 150, y: 646, w: 232, alinha: "left", meio: true },
    painel: { x: 150, y: 790, w: 232, alinha: "left", meio: true },
    responsavel: { x: 150, y: 930, w: 232, alinha: "left", meio: true },
    forcas: { x: 150, y: 1068, w: 232, alinha: "left", meio: true },
    registro: { x: 150, y: 1206, w: 232, alinha: "left", meio: true },
    volta: { x: 34, y: 1290, w: 348, alinha: "left", meio: true },
  },
  chip: { x: 106, y: 566, w: 276, alinha: "left", meio: true },
  arestas: {
    cameras: [[54, 62], [14, 62], [14, 336], [34, 336]],
    regras: [[84, 228], [84, 292]],
    saida: [[84, 402], [84, 462]],
    normal: [[84, 462], [132, 462]],
    risco: [[84, 462], [84, 596]],
    aApp: [[84, 596], [84, 610]],
    aPainel: [[84, 596], [36, 596], [36, 790], [56, 790]],
    dApp: [[114, 646], [132, 646], [132, 930], [114, 930]],
    dPainel: [[84, 822], [84, 896]],
    forcas: [[84, 962], [84, 1032]],
    registro: [[84, 1102], [84, 1172]],
    volta: [[52, 1206], [5, 1206], [5, 360], [30, 360]],
  },
};

/* ------------------------------ linha do tempo ------------------------------ */

type Situacao = 0 | 1 | 2 | 3 | -1; // índice em situacoes; -1 = tudo normal
const VOLTAS: Situacao[] = [0, 1, -1, 2, 3];
const DUR_RISCO = 10;
const DUR_NORMAL = 7;

type Trecho = { arestas: Aresta[][]; de: number; ate: number; cor: string; tracejado?: boolean };
const TRECHOS_RISCO: Trecho[] = [
  { arestas: [["cameras"], ["regras"]], de: 0, ate: 1.2, cor: C },
  { arestas: [["saida", "risco"]], de: 2.2, ate: 3.3, cor: L_ },
  { arestas: [["aApp"], ["aPainel"]], de: 3.3, ate: 4.3, cor: L_ },
  { arestas: [["dApp"], ["dPainel"]], de: 5.0, ate: 6.0, cor: L_ },
  { arestas: [["forcas"]], de: 6.5, ate: 7.3, cor: L_ },
  { arestas: [["registro"]], de: 7.8, ate: 8.5, cor: L_ },
  { arestas: [["volta"]], de: 8.8, ate: 10, cor: C, tracejado: true },
];
const TRECHOS_NORMAL: Trecho[] = [
  { arestas: [["cameras"], ["regras"]], de: 0, ate: 1.2, cor: C },
  { arestas: [["saida", "normal"]], de: 2.2, ate: 3.6, cor: G },
];
const ACESO_RISCO: [No, number, number][] = [
  ["cameras", 0, 1.3],
  ["regras", 0, 1.3],
  ["ia", 1.1, 2.4],
  ["risco", 2.2, 10],
  ["app", 4.15, 5.2],
  ["painel", 4.15, 5.2],
  ["responsavel", 5.85, 6.8],
  ["forcas", 7.15, 8.0],
  ["registro", 8.35, 9.3],
  ["volta", 8.8, 10],
];
const ACESO_NORMAL: [No, number, number][] = [
  ["cameras", 0, 1.3],
  ["regras", 0, 1.3],
  ["ia", 1.1, 2.4],
  ["normal", 3.3, 7],
];
// arestas acesas junto com o trecho
const ARESTA_ACESA = (tr: Trecho[], t: number) => new Set(tr.filter((x) => t >= x.de && t <= x.ate + 0.6).flatMap((x) => x.arestas.flat()));

function pontoEm(l: Pt[], k: number): Pt {
  const seg = l.slice(1).map((b, i) => Math.hypot(b[0] - l[i][0], b[1] - l[i][1]));
  let resto = Math.max(0, Math.min(1, k)) * seg.reduce((s, v) => s + v, 0);
  for (let i = 0; i < seg.length; i++) {
    if (resto <= seg[i] || i === seg.length - 1) {
      const f = seg[i] ? resto / seg[i] : 0;
      return [l[i][0] + (l[i + 1][0] - l[i][0]) * f, l[i][1] + (l[i + 1][1] - l[i][1]) * f];
    }
    resto -= seg[i];
  }
  return l[l.length - 1];
}
const suave = (k: number) => k * k * (3 - 2 * k);

function useRelogio() {
  const ref = useRef<HTMLDivElement>(null);
  const [vis, setVis] = useState(false);
  const [parado, setParado] = useState(true);
  const [t, setT] = useState(0);
  useEffect(() => {
    setParado(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const el = ref.current;
    if (!el) return;
    const o = new IntersectionObserver(([e]) => setVis(e.isIntersecting), { threshold: 0.2 });
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    if (!vis || parado) return;
    let raf = 0;
    let ultimo = performance.now();
    const passo = (n: number) => {
      const dt = Math.min(0.06, (n - ultimo) / 1000);
      ultimo = n;
      setT((v) => v + dt);
      raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [vis, parado]);
  return { ref, t, parado };
}

/* ------------------------------ ícone dentro do ponto de luz ------------------------------ */

function IconeSituacao({ s, cor }: { s: Situacao; cor: string }) {
  const tr = { fill: "none", stroke: cor, strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (s === 0)
    return (
      <g {...tr}>
        <path d="M-6 -7v14" strokeDasharray="2 2" />
        <path d="M-9 0h13M1 -4l4 4-4 4" />
      </g>
    );
  if (s === 1)
    return (
      <g {...tr}>
        <rect x="-7.5" y="-4.5" width="15" height="9" rx="1.4" />
        <path d="M-4.5 0h9" />
      </g>
    );
  if (s === 2) return <path {...tr} d="M0 7.5c-3.6 0-6-2.4-6-5.4 0-2.4 1.8-4.2 3-5.4 0 1.8 1.2 3 2.4 3-.6-3 1.2-5.4 3.6-6.6-.6 2.4.6 3.6 1.8 5.4.6 1.2 1.2 2.4 1.2 3.6 0 3-2.4 5.4-6 5.4Z" />;
  if (s === 3)
    return (
      <g {...tr}>
        <circle cx="-5" cy="-1.5" r="2" />
        <path d="M-2.5 -0.5h8.5M-8 5h16" />
      </g>
    );
  return <circle r="2.6" fill={cor} />;
}

/* ------------------------------ desenho ------------------------------ */

type Txt = { nome: string; frase: string };
export type TextosFluxo = {
  cameras: Txt;
  regras: Txt;
  ia: Txt;
  normal: Txt;
  risco: string;
  app: Txt;
  painel: Txt;
  responsavel: Txt;
  forcas: Txt;
  registro: Txt;
  volta: string;
  situacoes: string[];
};

const PECAS: Partial<Record<No, { el: (e: Estado) => ReactNode; centro: V3 }>> = {
  cameras: { el: (e) => <PecaCamera {...e} />, centro: [0, 0, 6] },
  regras: { el: (e) => <PecaRegras {...e} />, centro: [0, 0, 3] },
  ia: { el: (e) => <PecaIA {...e} />, centro: [0, 0, 5.5] },
  app: { el: (e) => <PecaCelular {...e} tipo="alerta" />, centro: [0, 0, 6.7] },
  painel: { el: (e) => <PecaPainel {...e} />, centro: [0, 0, 7] },
  responsavel: { el: (e) => <PecaCelular {...e} tipo="confirma" />, centro: [0, 0, 6.7] },
  forcas: { el: (e) => <PecaEscudo {...e} />, centro: [0, 0, 7] },
  registro: { el: (e) => <PecaRegistro {...e} />, centro: [0, 0, 2] },
};

const COR_ARESTA: Record<Aresta, string> = { cameras: C, regras: C, saida: C, normal: G, risco: L_, aApp: L_, aPainel: L_, dApp: L_, dPainel: L_, forcas: L_, registro: L_, volta: C };

function Desenho({ L, t, parado, textos, rotulo }: { L: Layout; t: number; parado: boolean; textos: TextosFluxo; rotulo: string }) {
  // qual volta e em que momento dela
  const total = VOLTAS.reduce<number>((s, v) => s + (v === -1 ? DUR_NORMAL : DUR_RISCO), 0);
  let tv = parado ? 0 : t % total;
  let volta: Situacao = VOLTAS[0];
  for (const v of VOLTAS) {
    const d = v === -1 ? DUR_NORMAL : DUR_RISCO;
    if (tv < d) {
      volta = v;
      break;
    }
    tv -= d;
  }
  const normal = volta === -1;
  const trechos = normal ? TRECHOS_NORMAL : TRECHOS_RISCO;
  const acesoTab = normal ? ACESO_NORMAL : ACESO_RISCO;
  const aceso = (n: No) => parado || acesoTab.some(([m, a, b]) => m === n && tv >= a && tv <= b);
  const arestasAcesas = ARESTA_ACESA(trechos, tv);
  const corPonto = (tr: Trecho) => tr.cor;

  // pontos de luz (um por caminho do trecho atual; parados no fim enquanto a peça trabalha)
  const pontos: { at: Pt; cor: string }[] = [];
  if (!parado) {
    const atual = [...trechos].reverse().find((x) => tv >= x.de);
    if (atual) {
      const prox = trechos[trechos.indexOf(atual) + 1];
      const fimVolta = atual === trechos[trechos.length - 1] && tv > atual.ate + 0.5;
      if (!fimVolta && (!prox || tv < prox.de)) {
        const k = suave(Math.min(1, (tv - atual.de) / (atual.ate - atual.de)));
        for (const cam of atual.arestas) {
          const linha = cam.flatMap((a, i) => (i ? L.arestas[a].slice(1) : L.arestas[a]));
          pontos.push({ at: pontoEm(linha, k), cor: corPonto(atual) });
        }
      }
    }
  }
  const sit: Situacao = volta;

  const s = (px: number) => `${((px / L.w) * 100).toFixed(3)}cqw`;
  const caixa = (c: Caixa): CSSProperties => ({
    position: "absolute",
    left: `${((c.alinha === "center" ? c.x - c.w / 2 : c.x) / L.w) * 100}%`,
    top: `${(c.y / L.h) * 100}%`,
    width: `${(c.w / L.w) * 100}%`,
    textAlign: c.alinha,
    transform: c.meio ? "translateY(-50%)" : undefined,
  });
  const opTexto = (n: No) => (aceso(n) ? 1 : 0.78);

  const bloco = (n: Exclude<No, "risco" | "volta">) => {
    const tx = textos[n];
    const cor = n === "normal" ? G : "#fff";
    return (
      <div key={n} style={{ ...caixa(L.textos[n]), opacity: opTexto(n), transition: "opacity .35s" }}>
        <p style={{ fontSize: s(L.nome), lineHeight: 1.15, color: cor }} className="font-medium tracking-[-0.01em]">
          {tx.nome}
        </p>
        <p style={{ fontSize: s(L.frase), lineHeight: 1.3, marginTop: s(L.frase * 0.3) }} className="text-white/75">
          {tx.frase}
        </p>
      </div>
    );
  };

  return (
    <div className="@container relative" style={{ aspectRatio: `${L.w} / ${L.h}` }}>
      <svg viewBox={`0 0 ${L.w} ${L.h}`} className="absolute inset-0 h-full w-full overflow-visible" role="img" aria-label={rotulo}>
        {/* linhas */}
        {(Object.keys(L.arestas) as Aresta[]).map((a) => {
          const l = L.arestas[a].map((q) => q.join(",")).join(" ");
          const on = parado || arestasAcesas.has(a);
          const cor = COR_ARESTA[a];
          const tracejada = a === "volta";
          return (
            <g key={a}>
              <polyline points={l} fill="none" stroke={cor} strokeOpacity={on ? 0.9 : 0.42} strokeWidth={on ? 2.4 : 1.5} strokeDasharray={tracejada ? "6 7" : undefined} strokeLinejoin="round" style={{ transition: "stroke-opacity .35s" }} />
              {!parado && !tracejada && <polyline points={l} fill="none" stroke={cor} strokeOpacity="0.8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="0.1 30" className="f3-fluxo-luz" />}
            </g>
          );
        })}
        {/* terminal do "tudo normal" */}
        {(() => {
          const l = L.arestas.normal;
          const [x, y] = l[l.length - 1];
          return <circle cx={x} cy={y} r={L.token * 0.42} fill="#07090b" stroke={G} strokeWidth="1.8" opacity={aceso("normal") ? 1 : 0.8} />;
        })()}

        {/* peças */}
        {(Object.keys(PECAS) as No[]).map((n) => {
          const pc = L.pecas[n];
          const def = PECAS[n];
          if (!pc || !def) return null;
          const on = aceso(n);
          const vivo = on && !parado;
          const [cx, cy] = p(...def.centro);
          return (
            <g key={n} style={{ opacity: on ? 1 : 0.8, transition: "opacity .35s" }}>
              <circle cx={pc.x} cy={pc.y} r={pc.k * 15} fill={n === "app" && vivo ? L_ : C} opacity={vivo ? 0.1 : 0} style={{ transition: "opacity .35s" }} />
              <g style={{ transform: `translate(${pc.x}px, ${pc.y}px) scale(${vivo ? 1.07 : 1})`, transition: "transform .4s cubic-bezier(.3,1.4,.5,1)" }}>
                <g transform={`scale(${pc.k}) translate(${-cx} ${-cy})`}>{def.el({ on, cor: L_ })}</g>
              </g>
            </g>
          );
        })}

        {/* pontos de luz com o ícone da situação */}
        {pontos.map((pt, i) => (
          <g key={i} transform={`translate(${pt.at[0]} ${pt.at[1]})`}>
            <circle r={L.token * 1.9} fill={pt.cor} opacity="0.14" />
            <circle r={L.token} fill="#07090b" stroke={pt.cor} strokeWidth="2" />
            <g transform={`scale(${L.token / 13})`}>
              <IconeSituacao s={normal && pt.cor === G ? -1 : sit} cor={pt.cor === C ? "#e9faff" : pt.cor} />
            </g>
          </g>
        ))}
      </svg>

      {/* textos */}
      {(["cameras", "regras", "ia", "normal", "app", "painel", "responsavel", "forcas", "registro"] as const).map(bloco)}
      <div style={{ ...caixa(L.textos.risco), ...(L === HORIZONTAL ? { transform: "translateY(-100%)", paddingBottom: s(10) } : {}), opacity: normal && !parado ? 0.78 : 1, transition: "opacity .35s" }}>
        <p style={{ fontSize: s(L.nome * 0.92), lineHeight: 1.15, color: L_ }} className="font-medium">
          {textos.risco}
        </p>
      </div>
      <div style={{ ...caixa(L.chip), opacity: !parado && !normal && aceso("risco") ? 1 : 0, transition: "opacity .35s" }} aria-hidden>
        <span style={{ fontSize: s(L.frase * 0.76), padding: `${s(L.frase * 0.15)} ${s(L.frase * 0.45)}`, borderColor: L_ }} className="inline-block border font-[family-name:var(--sh-mono)] uppercase tracking-[0.06em] text-[#ffb27f]">
          {textos.situacoes[normal ? 0 : (volta as number)]}
        </span>
      </div>
      <div style={{ ...caixa(L.textos.volta), opacity: aceso("volta") ? 1 : 0.78, transition: "opacity .35s" }}>
        <p style={{ fontSize: s(L.frase), lineHeight: 1.3 }} className="italic text-white/70">
          {textos.volta}
        </p>
      </div>
    </div>
  );
}

export default function FluxoSolucao({ textos, alt }: { textos: TextosFluxo; alt: string }) {
  const { ref, t, parado } = useRelogio();
  return (
    <div ref={ref}>
      <div className="hidden xl:block">
        <Desenho L={HORIZONTAL} t={t} parado={parado} textos={textos} rotulo={alt} />
      </div>
      <div className="mx-auto max-w-[30rem] xl:hidden">
        <Desenho L={VERTICAL} t={t} parado={parado} textos={textos} rotulo={alt} />
      </div>
    </div>
  );
}
