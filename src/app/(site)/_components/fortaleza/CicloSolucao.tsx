"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/*
 * "A solução": ciclo giratório em 4 etapas (câmera → alerta no celular →
 * ação com o escudo → ficha registrada), como um carrossel numa órbita vista
 * em perspectiva. A cada 3 s a próxima etapa vem para a frente, maior e acesa;
 * as outras seguem visíveis atrás, menores e mais escuras. Um rastro de luz
 * corre pela órbita de uma etapa à outra (laranja ao chegar no alerta) e, da
 * quarta, volta para a primeira sem pausa. Só a etapa da frente mostra texto.
 * Só anima enquanto aparece na tela. Com "reduzir movimento", as quatro etapas
 * aparecem paradas, lado a lado (computador) ou uma embaixo da outra (celular).
 */

const C = "#5fd3ff";
const LAR = "#ff8a3d";
const PASSO = 3; // segundos por etapa
const GIRO = 0.9; // duração do giro, no fim de cada etapa

type Pt = [number, number];
type V3 = [number, number, number];
const p = (x: number, y: number, z = 0): Pt => [(x - y) * 0.866, (x + y) * 0.5 - z];
const pts = (l: V3[]) => l.map((v) => p(v[0], v[1], v[2]).join(",")).join(" ");
const lim = (v: number) => Math.max(0, Math.min(1, v));
const suave = (k: number) => k * k * (3 - 2 * k);

/* ------------------------------ volumes ------------------------------ */

type Mat = { topo: string; esq: string; dir: string; borda: string };

function Bloco({ x, y, z = 0, w, d, h, m }: { x: number; y: number; z?: number; w: number; d: number; h: number; m: Mat }) {
  return (
    <g stroke={m.borda} strokeWidth="0.12" strokeLinejoin="round">
      <polygon points={pts([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]])} fill={m.esq} />
      <polygon points={pts([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]])} fill={m.dir} />
      <polygon points={pts([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]])} fill={m.topo} />
    </g>
  );
}
const face = (l: V3[], fill: string, op = 1, stroke?: string, sw = 0.14) => <polygon points={pts(l)} fill={fill} fillOpacity={op} stroke={stroke} strokeWidth={stroke ? sw : undefined} strokeLinejoin="round" />;

function Defs({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}-topo`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#5a6573" />
        <stop offset="0.55" stopColor="#343c47" />
        <stop offset="1" stopColor="#262c34" />
      </linearGradient>
      <linearGradient id={`${id}-esq`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#323a44" />
        <stop offset="1" stopColor="#181c22" />
      </linearGradient>
      <linearGradient id={`${id}-dir`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#222830" />
        <stop offset="1" stopColor="#0f1216" />
      </linearGradient>
      <linearGradient id={`${id}-vidro`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={C} stopOpacity="0.42" />
        <stop offset="0.5" stopColor={C} stopOpacity="0.12" />
        <stop offset="1" stopColor={C} stopOpacity="0.28" />
      </linearGradient>
      <linearGradient id={`${id}-anel`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={C} stopOpacity="0.12" />
        <stop offset="1" stopColor={C} stopOpacity="0.7" />
      </linearGradient>
      <radialGradient id={`${id}-chao`}>
        <stop offset="0" stopColor={C} stopOpacity="0.2" />
        <stop offset="0.6" stopColor={C} stopOpacity="0.05" />
        <stop offset="1" stopColor={C} stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${id}-sombra`}>
        <stop offset="0" stopColor="#000" stopOpacity="0.85" />
        <stop offset="1" stopColor="#000" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${id}-brilho`}>
        <stop offset="0" stopColor="#fff" stopOpacity="1" />
        <stop offset="0.25" stopColor={C} stopOpacity="0.9" />
        <stop offset="1" stopColor={C} stopOpacity="0" />
      </radialGradient>
    </defs>
  );
}

/* ------------------------------ peças (base no chão, em z = 0) ------------------------------ */
// `a` = 0..1: quanto da animação de destaque já aconteceu (0 = em repouso)

function PecaCamera({ m, a, vidro }: { m: Mat; a: number; vidro: string }) {
  const [lx, ly] = p(5.1, 0, 9.4);
  const cone = suave(lim(a * 2));
  return (
    <>
      <Bloco x={-3.2} y={-3.2} w={6.4} d={6.4} h={0.9} m={m} />
      <Bloco x={-0.65} y={-0.65} z={0.9} w={1.3} d={1.3} h={6.3} m={m} />
      <Bloco x={-1.4} y={-1.4} z={7.2} w={2.8} d={2.8} h={0.6} m={m} />
      <Bloco x={-5.2} y={-2.4} z={7.8} w={10.4} d={4.8} h={3.4} m={m} />
      <Bloco x={-5.6} y={-2.9} z={11.2} w={11.6} d={5.8} h={0.45} m={m} />
      {face([[-4.9, 2.41, 8.3], [3.6, 2.41, 8.3], [3.6, 2.41, 9.1], [-4.9, 2.41, 9.1]], C, 0.35)}
      {/* lente */}
      <circle cx={lx} cy={ly} r="2.05" fill="#05070a" stroke="#7d8896" strokeWidth="0.3" />
      <circle cx={lx} cy={ly} r="1.35" fill={vidro} />
      <circle cx={lx} cy={ly} r={0.55 + cone * 0.7} fill={C} opacity={0.45 + cone * 0.55} />
      <circle cx={lx - 0.5} cy={ly - 0.55} r="0.32" fill="#fff" opacity="0.85" />
      {/* campo de visão acendendo */}
      <polygon points={`${lx},${ly} ${p(9.5, 1.2, 3)[0]},${p(9.5, 1.2, 3)[1]} ${p(8, 4.4, 3)[0]},${p(8, 4.4, 3)[1]}`} fill={C} opacity={cone * 0.13} />
      <circle cx={lx} cy={ly} r={4 * cone} fill={C} opacity={cone * 0.2} />
    </>
  );
}

function PecaCelular({ m, a, vidro, cor }: { m: Mat; a: number; vidro: string; cor: string }) {
  const chega = suave(lim(a * 2.4));
  const zc = 14 - chega * 3.2; // a notificação desce do topo da tela
  return (
    <>
      {/* painel ao lado, recebendo o mesmo alerta */}
      <g transform={`translate(${p(-10.5, -6, 0)[0]} ${p(-10.5, -6, 0)[1]})`}>
        <Bloco x={-2.4} y={-2} w={4.8} d={4} h={0.5} m={m} />
        <Bloco x={-0.5} y={-0.5} z={0.5} w={1} d={1} h={3} m={m} />
        <Bloco x={-6.2} y={-0.5} z={3.5} w={12.4} d={1} h={7.6} m={m} />
        {face([[-5.7, 0.51, 4], [5.7, 0.51, 4], [5.7, 0.51, 10.6], [-5.7, 0.51, 10.6]], "#081016", 1)}
        {face([[-5.7, 0.52, 4], [5.7, 0.52, 4], [5.7, 0.52, 10.6], [-5.7, 0.52, 10.6]], vidro, 0.5 + chega * 0.3)}
        {[
          [-5.2, 7.5],
          [-2.3, 7.5],
          [-5.2, 4.5],
          [-2.3, 4.5],
        ].map(([x0, z0], j) => (
          <g key={j}>{face([[x0, 0.53, z0], [x0 + 2.6, 0.53, z0], [x0 + 2.6, 0.53, z0 + 2.6], [x0, 0.53, z0 + 2.6]], j === 0 ? cor : C, j === 0 ? 0.25 + chega * 0.6 : 0.22)}</g>
        ))}
        {face([[0.8, 0.53, 4.5], [5.2, 0.53, 4.5], [5.2, 0.53, 10.1], [0.8, 0.53, 10.1]], "#0b1418", 0.95, "rgb(95 211 255 / 0.5)", 0.1)}
        <circle cx={p(3, 0.54, 7.3)[0]} cy={p(3, 0.54, 7.3)[1]} r={0.5 + chega * 0.35} fill={cor} opacity={0.4 + chega * 0.6} />
      </g>
      <Bloco x={-3} y={-2.6} w={6} d={5.2} h={0.8} m={m} />
      <Bloco x={-3.9} y={-0.7} z={0.8} w={7.8} d={1.4} h={15.4} m={m} />
      {face([[-3.3, 0.71, 1.7], [3.3, 0.71, 1.7], [3.3, 0.71, 15.4], [-3.3, 0.71, 15.4]], "#081016", 1)}
      {face([[-3.3, 0.72, 1.7], [3.3, 0.72, 1.7], [3.3, 0.72, 15.4], [-3.3, 0.72, 15.4]], vidro, 0.55 + chega * 0.3)}
      {/* reflexo do vidro */}
      {face([[-3.3, 0.73, 11], [-0.6, 0.73, 15.4], [0.6, 0.73, 15.4], [-3.3, 0.73, 8.6]], "#fff", 0.07)}
      {/* notificação com foto e local */}
      <g opacity={chega}>
        {face([[-2.8, 0.74, zc - 3], [2.8, 0.74, zc - 3], [2.8, 0.74, zc], [-2.8, 0.74, zc]], "#e9f3f8", 0.95)}
        {face([[-2.5, 0.75, zc - 2.7], [-0.6, 0.75, zc - 2.7], [-0.6, 0.75, zc - 0.3], [-2.5, 0.75, zc - 0.3]], cor, 0.95)}
        {[zc - 0.9, zc - 1.8].map((z, i) => {
          const [x1, y1] = p(-0.2, 0.75, z);
          const [x2, y2] = p(2.3 - i * 0.9, 0.75, z);
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#3a4552" strokeWidth="0.32" strokeLinecap="round" />;
        })}
      </g>
      {/* pino de local */}
      <g opacity={0.35 + chega * 0.65}>
        <circle cx={p(0, 0.75, 6.4)[0]} cy={p(0, 0.75, 6.4)[1]} r="1" fill="none" stroke={cor} strokeWidth="0.35" />
        <circle cx={p(0, 0.75, 6.4)[0]} cy={p(0, 0.75, 6.4)[1]} r="0.35" fill={cor} />
      </g>
    </>
  );
}

function PecaEscudo({ m, a }: { m: Mat; a: number }) {
  const g = suave(lim(a * 1.8));
  const [cx, cy] = p(0, 0, 9);
  const forma = (dx: number, dy: number, s = 1) =>
    `M${cx + dx} ${cy - 7.2 * s + dy} L${cx + 6 * s + dx} ${cy - 5 * s + dy} L${cx + 5.6 * s + dx} ${cy + 1.4 * s + dy} Q${cx + 4.4 * s + dx} ${cy + 6 * s + dy} ${cx + dx} ${cy + 8.4 * s + dy} Q${cx - 4.4 * s + dx} ${cy + 6 * s + dy} ${cx - 5.6 * s + dx} ${cy + 1.4 * s + dy} L${cx - 6 * s + dx} ${cy - 5 * s + dy}Z`;
  return (
    <>
      <Bloco x={-4.4} y={-4.4} w={8.8} d={8.8} h={1} m={m} />
      <circle cx={cx} cy={cy} r={9 + g * 2} fill={C} opacity={g * 0.12} />
      {/* espessura */}
      {[1.4, 1.05, 0.7, 0.35].map((k) => (
        <path key={k} d={forma(k, k * 0.6)} fill={m.dir} stroke={m.borda} strokeWidth="0.1" />
      ))}
      <path d={forma(0, 0)} fill={m.topo} stroke={C} strokeWidth="0.32" strokeLinejoin="round" />
      <path d={forma(0, 0.35, 0.7)} fill={C} fillOpacity={0.1 + g * 0.22} stroke={C} strokeOpacity={0.5 + g * 0.5} strokeWidth="0.22" />
      <path d={`M${cx - 4.6} ${cy - 4.8} L${cx} ${cy - 6.4} L${cx} ${cy + 7}`} fill="none" stroke="#fff" strokeOpacity="0.12" strokeWidth="0.5" />
      <path d={`M${cx - 2.3} ${cy + 0.6}l1.7 1.9 3.4-3.8`} fill="none" stroke="#fff" strokeWidth="0.55" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - (0.25 + g * 0.75)} opacity={0.5 + g * 0.5} />
    </>
  );
}

function PecaFicha({ m, a, vidro }: { m: Mat; a: number; vidro: string }) {
  const foto = suave(lim(a * 2.2));
  const linhas = [0.35, 0.55, 0.75].map((t0) => suave(lim((a - t0) * 4)));
  return (
    <>
      {[0, 1, 2].map((i) => (
        <Bloco key={i} x={-6.6 + i * 0.45} y={-5 - i * 0.45} z={i * 1.15} w={13} d={10} h={0.85} m={m} />
      ))}
      {face([[-5.4, -5.85, 3.22], [6.3, -5.85, 3.22], [6.3, 4.05, 3.22], [-5.4, 4.05, 3.22]], "#0b1116", 1, "rgb(95 211 255 / 0.55)")}
      {/* foto */}
      {face([[-4.6, -5, 3.24], [1, -5, 3.24], [1, 1.2, 3.24], [-4.6, 1.2, 3.24]], vidro, 0.25 + foto * 0.75, C, 0.12)}
      <g opacity={foto}>
        <polygon points={pts([[-4.2, -1, 3.25], [-2.4, -3.2, 3.25], [-0.6, -1.4, 3.25], [0.6, -2.4, 3.25], [0.6, 0.8, 3.25], [-4.2, 0.8, 3.25]])} fill={C} opacity="0.55" />
        <circle cx={p(-1.2, -4, 3.25)[0]} cy={p(-1.2, -4, 3.25)[1]} r="0.5" fill="#fff" opacity="0.8" />
      </g>
      {/* horário e local preenchendo */}
      {linhas.map((k, i) => {
        const y = -4.3 + i * 2.1;
        const [x1, y1] = p(2.2, y, 3.25);
        const [x2, y2] = p(2.2 + 3.4 * k - (i === 2 ? 0.8 * k : 0), y, 3.25);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={i === 0 ? C : "rgb(255 255 255 / 0.75)"} strokeWidth="0.38" strokeLinecap="round" opacity={k > 0.01 ? 1 : 0} />;
      })}
      {face([[-5.4, 2, 3.26], [6.3, 2, 3.26], [6.3, 2.1, 3.26], [-5.4, 2.1, 3.26]], C, 0.4)}
    </>
  );
}

/* ------------------------------ órbita ------------------------------ */

type Geo = { cx: number; cy: number; rx: number; ry: number; k: number; vb: string };
const GEO_PC: Geo = { cx: 500, cy: 400, rx: 340, ry: 140, k: 19, vb: "40 120 920 480" };
const GEO_CEL: Geo = { cx: 500, cy: 400, rx: 262, ry: 118, k: 18, vb: "115 125 770 470" };

function estado(t: number) {
  const n = Math.floor(t / PASSO);
  const f = t - n * PASSO;
  const giro = suave(lim((f - (PASSO - GIRO)) / GIRO));
  return { frente: ((n % 4) + 4) % 4, f, giro, s: n + giro };
}

function Orbita({ geo, t, parado }: { geo: Geo; t: number; parado: boolean }) {
  const id = useId().replace(/:/g, "");
  const m: Mat = { topo: `url(#${id}-topo)`, esq: `url(#${id}-esq)`, dir: `url(#${id}-dir)`, borda: "rgb(150 220 255 / 0.28)" };
  const vidro = `url(#${id}-vidro)`;
  const { frente, f, giro, s } = estado(parado ? 0 : t);
  const ang = (i: number) => 90 - (i - s) * 90; // graus na tela; 90 = frente
  const pos = (deg: number): Pt => [geo.cx + geo.rx * Math.cos((deg * Math.PI) / 180), geo.cy + geo.ry * Math.sin((deg * Math.PI) / 180)];

  // rastro de luz: sai da peça da frente e vai até a próxima; depois acompanha o giro
  const proxima = (frente + 1) % 4;
  const corre = suave(lim((f - 0.3) / 1.5));
  const cabeca = f < PASSO - GIRO ? 90 - 90 * corre : ang(proxima);
  const indo = Math.min(90 * corre, 46);
  const laranja = proxima === 1 ? lim((corre - 0.45) * 3) : 0;
  const alertaFrente = frente === 1 && f < 1.1 && giro === 0 ? 1 - lim((f - 0.6) / 0.5) : 0;
  const corRastro = laranja > 0.5 || (frente === 1 && f < 0.8) ? LAR : C;
  const opRastro = f < 0.3 ? f / 0.3 : f > PASSO - GIRO ? 1 - giro : 1;

  const pecas = [0, 1, 2, 3].map((i) => {
    const deg = ang(i);
    const d = (Math.sin((deg * Math.PI) / 180) + 1) / 2;
    return { i, deg, d };
  });

  const desenho = (i: number, a: number, corCel: string) =>
    i === 0 ? <PecaCamera m={m} a={a} vidro={vidro} /> : i === 1 ? <PecaCelular m={m} a={a} vidro={vidro} cor={corCel} /> : i === 2 ? <PecaEscudo m={m} a={a} /> : <PecaFicha m={m} a={a} vidro={vidro} />;

  return (
    <svg viewBox={geo.vb} className="block h-auto w-full overflow-visible" aria-hidden>
      <Defs id={id} />
      {/* brilho leve no chão e a órbita */}
      <ellipse cx={geo.cx} cy={geo.cy} rx={geo.rx * 0.78} ry={geo.ry * 0.78} fill={`url(#${id}-chao)`} />
      <ellipse cx={geo.cx} cy={geo.cy} rx={geo.rx} ry={geo.ry} fill="none" stroke={`url(#${id}-anel)`} strokeWidth="1.6" />
      <ellipse cx={geo.cx} cy={geo.cy} rx={geo.rx * 1.04} ry={geo.ry * 1.04} fill="none" stroke={C} strokeOpacity="0.1" strokeWidth="1" strokeDasharray="2 9" />

      {/* rastro de luz pela órbita */}
      {!parado && (
        <g opacity={opRastro}>
          {Array.from({ length: 22 }, (_, j) => {
            const k = j / 21;
            const [x, y] = pos(cabeca + indo * k);
            return <circle key={j} cx={x} cy={y} r={(6 - k * 4) * (geo.k / 19) * 1.2} fill={corRastro} opacity={(1 - k) * 0.55} />;
          })}
          {(() => {
            const [x, y] = pos(cabeca);
            return <circle cx={x} cy={y} r={20 * (geo.k / 19)} fill={`url(#${id}-brilho)`} />;
          })()}
        </g>
      )}

      {/* peças, de trás para a frente */}
      {[...pecas]
        .sort((u, v) => u.d - v.d)
        .map(({ i, deg, d }) => {
          const [x, y] = pos(deg);
          const esc = 0.44 + 0.56 * Math.pow(d, 1.3);
          const ehFrente = parado || (i === frente && giro === 0) || (i === proxima && giro > 0.85);
          const a = parado ? 1 : i === frente && giro === 0 ? lim(f / (PASSO - GIRO)) : i === frente ? 1 - giro : 0;
          const luz = parado ? 1 : 0.4 + 0.6 * Math.pow(d, 1.6);
          const corCel = i === 1 && alertaFrente > 0 ? LAR : C;
          return (
            <g key={i} style={{ opacity: luz }}>
              <ellipse cx={x} cy={y + 4} rx={geo.k * 8 * esc} ry={geo.k * 2.4 * esc} fill={`url(#${id}-sombra)`} />
              <ellipse cx={x} cy={y + 2} rx={geo.k * 6.5 * esc} ry={geo.k * 1.9 * esc} fill={i === 1 && alertaFrente > 0 ? LAR : C} opacity={ehFrente ? 0.16 : 0.05} />
              <g transform={`translate(${x} ${y}) scale(${geo.k * esc})`}>{desenho(i, a, corCel)}</g>
            </g>
          );
        })}
    </svg>
  );
}

/* ------------------------------ bloco completo ------------------------------ */

type Etapa = { nome: string; frase: string };
export type TextosCiclo = { de: string; passo: string; alt: string; etapas: Etapa[] };

function useRelogio() {
  const ref = useRef<HTMLDivElement>(null);
  const [vis, setVis] = useState(false);
  const [parado, setParado] = useState<boolean | null>(null);
  const [t, setT] = useState(0);
  useEffect(() => {
    setParado(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const el = ref.current;
    if (!el) return;
    const o = new IntersectionObserver(([e]) => setVis(e.isIntersecting), { threshold: 0.25 });
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    if (!vis || parado !== false) return;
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
  return { ref, t, setT, parado };
}

function TextoEtapa({ e, n, de, centro, compacto }: { e: Etapa; n: number; de: string; centro?: boolean; compacto?: boolean }) {
  return (
    <div key={n} className={`f3-ciclo-texto ${centro ? "text-center" : ""}`}>
      <p className="font-[family-name:var(--sh-mono)] text-[0.75rem] uppercase tracking-[0.2em] text-[#5fd3ff]">
        {n + 1} {de} 4
      </p>
      <h3 className={`mt-3 text-[2.125rem] font-light leading-[1.05] tracking-[-0.03em] text-white sm:text-[2.75rem] xl:mt-4 ${compacto ? "xl:text-[2.25rem]" : "xl:text-[clamp(3rem,4.2vw,4.5rem)]"}`}>{e.nome}</h3>
      <p className={`mt-3 text-lg leading-snug text-white/75 sm:text-xl xl:mt-5 ${compacto ? "xl:text-lg" : "xl:text-[1.5rem]"}`}>{e.frase.replace(/ (\S+)$/, "\u00a0$1")}</p>
    </div>
  );
}

function Tracos({ atual, rotulo, ir, centro }: { atual: number; rotulo: string; ir: (i: number) => void; centro?: boolean }) {
  return (
    <div className={`flex gap-2 ${centro ? "justify-center" : ""}`}>
      {[0, 1, 2, 3].map((i) => (
        <button key={i} type="button" onClick={() => ir(i)} aria-label={`${rotulo} ${i + 1}`} aria-current={i === atual ? "step" : undefined} className="group py-3">
          <span className={`block h-px w-10 transition-colors duration-500 sm:w-14 ${i === atual ? "bg-[#5fd3ff]" : "bg-white/25 group-hover:bg-white/50"}`} />
        </button>
      ))}
    </div>
  );
}

export default function CicloSolucao({ textos }: { textos: TextosCiclo }) {
  const { ref, t, setT, parado } = useRelogio();
  const { frente, giro } = estado(t);
  const atual = giro > 0.5 ? (frente + 1) % 4 : frente;
  const ir = (i: number) => setT(i * PASSO + 0.01);

  if (parado) {
    return (
      <div ref={ref} role="img" aria-label={textos.alt}>
        <ol className="grid gap-12 xl:grid-cols-4 xl:gap-8">
          {textos.etapas.map((e, i) => (
            <li key={i} className="text-center">
              <div className="mx-auto max-w-[16rem]">
                <PecaSozinha i={i} />
              </div>
              <TextoEtapa e={e} n={i} de={textos.de} centro compacto />
            </li>
          ))}
        </ol>
      </div>
    );
  }

  return (
    <div ref={ref}>
      <p className="sr-only">{textos.alt}</p>
      {/* computador */}
      <div className="hidden items-center gap-10 xl:grid xl:grid-cols-[0.78fr_1.22fr]">
        <div>
          <div className="min-h-[19rem]" aria-live="polite">
            <TextoEtapa e={textos.etapas[atual]} n={atual} de={textos.de} />
          </div>
          <div className="mt-6">
            <Tracos atual={atual} rotulo={textos.passo} ir={ir} />
          </div>
        </div>
        <Orbita geo={GEO_PC} t={t} parado={false} />
      </div>
      {/* celular e tablet */}
      <div className="xl:hidden">
        <div className="mx-auto max-w-[40rem]">
          <Orbita geo={GEO_CEL} t={t} parado={false} />
        </div>
        <div className="mx-auto mt-6 h-[11.5rem] max-w-[30rem] sm:h-[12.5rem]" aria-live="polite">
          <TextoEtapa e={textos.etapas[atual]} n={atual} de={textos.de} centro />
        </div>
        <Tracos atual={atual} rotulo={textos.passo} ir={ir} centro />
      </div>
    </div>
  );
}

/** Uma peça sozinha, acesa (versão sem movimento). */
function PecaSozinha({ i }: { i: number }) {
  const id = useId().replace(/:/g, "");
  const m: Mat = { topo: `url(#${id}-topo)`, esq: `url(#${id}-esq)`, dir: `url(#${id}-dir)`, borda: "rgb(150 220 255 / 0.28)" };
  const vidro = `url(#${id}-vidro)`;
  const pecas: ReactNode[] = [<PecaCamera key={0} m={m} a={1} vidro={vidro} />, <PecaCelular key={1} m={m} a={1} vidro={vidro} cor={LAR} />, <PecaEscudo key={2} m={m} a={1} />, <PecaFicha key={3} m={m} a={1} vidro={vidro} />];
  return (
    <svg viewBox="-215 -335 390 375" className="block h-auto w-full" aria-hidden>
      <Defs id={id} />
      <ellipse cx="0" cy="4" rx="120" ry="36" fill={`url(#${id}-chao)`} />
      <g transform="scale(14)">{pecas[i]}</g>
    </svg>
  );
}
