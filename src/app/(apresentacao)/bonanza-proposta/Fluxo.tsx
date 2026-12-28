"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { reduzido } from "../_compartilhado/slide";
import { p, pts, type V3 } from "./cena";
import { C, G, Prisma, R, type Tons } from "./Checkout3D";

/*
 * "Como funciona, em resumo": um fluxo contínuo (câmeras e PDV → IA da AIP →
 * tudo certo / algo não bate → tela ou celular do fiscal → item no cupom →
 * painel, com a volta tracejada para a IA). Ao aparecer, monta-se em ~5 s;
 * depois segue um produto pelo caminho, alternando um café com diferença e
 * um produto certo. No computador corre na horizontal; no celular, na
 * vertical. Com animações desativadas, fica completo e parado.
 */

type Pt = [number, number];
type No = "cam" | "pdv" | "aip" | "certo" | "erro" | "tela" | "cel" | "cupom" | "painel" | "volta";
type Aresta = "cam" | "pdv" | "saida" | "certo" | "erro" | "aTela" | "aCel" | "dTela" | "dCel" | "painel" | "volta";

type Texto = { x: number; y: number; ancora?: "start" | "middle" | "end"; nome?: string[]; frase?: string[]; cor?: string };
type Layout = {
  w: number;
  h: number;
  nome: number; // tamanho da letra do nome (unidades do desenho)
  frase: number;
  linha: number; // distância entre linhas
  icones: Partial<Record<No, { x: number; y: number; k: number }>>;
  textos: Record<No, Texto>;
  arestas: Record<Aresta, Pt[]>;
  valor: Pt;
};

const TXT = {
  cam: { nome: "Câmeras com IA", frase: ["Veem cada produto", "que passa."] },
  pdv: { nome: "PDV", frase: ["Informa o que entrou", "no cupom."] },
};

/* ------------------------------ computador: da esquerda para a direita ------------------------------ */

const HORIZONTAL: Layout = {
  w: 1500,
  h: 528,
  nome: 22,
  frase: 18.5,
  linha: 23,
  icones: {
    cam: { x: 110, y: 112, k: 4 },
    pdv: { x: 110, y: 340, k: 4 },
    aip: { x: 380, y: 236, k: 4.4 },
    tela: { x: 815, y: 128, k: 3.5 },
    cel: { x: 815, y: 340, k: 3.6 },
    cupom: { x: 1060, y: 240, k: 3.9 },
    painel: { x: 1370, y: 236, k: 4.4 },
  },
  textos: {
    cam: { x: 110, y: 180, nome: [TXT.cam.nome], frase: TXT.cam.frase },
    pdv: { x: 110, y: 408, nome: [TXT.pdv.nome], frase: TXT.pdv.frase },
    aip: { x: 380, y: 62, nome: ["Inteligência", "artificial da AIP"], frase: ["Compara os dois, na hora."] },
    certo: { x: 560, y: 46, ancora: "start", nome: ["Tudo certo"], cor: G },
    erro: { x: 610, y: 218, nome: ["Algo não bate"], cor: R },
    tela: { x: 815, y: 202, nome: ["Tela do", "autoatendimento"], frase: ["O cliente corrige."] },
    cel: { x: 815, y: 410, nome: ["Celular do fiscal"], frase: ["A equipe ajuda a corrigir."] },
    cupom: { x: 1060, y: 312, nome: ["Item no cupom"], frase: ["O valor volta", "para o caixa."] },
    painel: { x: 1370, y: 330, nome: ["Painel do Bonanza"], frase: ["Mostra o que foi", "recuperado, por loja,", "caixa e horário."] },
    volta: { x: 934, y: 490, frase: ["Cada caso ajuda a ajustar o sistema e a orientar a equipe."] },
  },
  arestas: {
    cam: [[160, 112], [235, 112], [235, 212], [306, 212]],
    pdv: [[160, 340], [235, 340], [235, 256], [306, 256]],
    saida: [[462, 236], [520, 236]],
    certo: [[520, 236], [520, 62], [1370, 62], [1370, 172]],
    erro: [[520, 236], [700, 236]],
    aTela: [[700, 236], [700, 128], [776, 128]],
    aCel: [[700, 236], [700, 340], [782, 340]],
    dTela: [[856, 128], [950, 128], [950, 240], [1022, 240]],
    dCel: [[850, 340], [950, 340], [950, 240], [1022, 240]],
    painel: [[1098, 240], [1306, 240]],
    volta: [[1434, 236], [1488, 236], [1488, 505], [380, 505], [380, 290]],
  },
  valor: [1200, 222],
};

/* ------------------------------ celular: de cima para baixo ------------------------------ */

const VERTICAL: Layout = {
  w: 350,
  h: 948,
  nome: 16.5,
  frase: 15.5,
  linha: 19.5,
  icones: {
    cam: { x: 85, y: 50, k: 3.3 },
    pdv: { x: 262, y: 48, k: 3 },
    aip: { x: 92, y: 236, k: 3 },
    tela: { x: 78, y: 472, k: 2.6 },
    cel: { x: 238, y: 474, k: 2.8 },
    cupom: { x: 156, y: 668, k: 3 },
    painel: { x: 156, y: 788, k: 3.2 },
  },
  textos: {
    cam: { x: 85, y: 106, nome: [TXT.cam.nome], frase: ["Veem cada", "produto que passa."] },
    pdv: { x: 262, y: 106, nome: [TXT.pdv.nome], frase: ["Informa o que", "entrou no cupom."] },
    aip: { x: 162, y: 224, ancora: "start", nome: ["Inteligência", "artificial da AIP"], frase: ["Compara os dois,", "na hora."] },
    certo: { x: 110, y: 336, ancora: "start", nome: ["Tudo certo"], frase: [], cor: G },
    erro: { x: 84, y: 384, ancora: "end", nome: ["Algo não", "bate"], cor: R },
    tela: { x: 78, y: 526, nome: ["Tela do", "autoatendimento"], frase: ["O cliente", "corrige."] },
    cel: { x: 238, y: 526, nome: ["Celular", "do fiscal"], frase: ["A equipe ajuda", "a corrigir."] },
    cupom: { x: 192, y: 662, ancora: "start", nome: ["Item no cupom"], frase: ["O valor volta", "para o caixa."] },
    painel: { x: 156, y: 850, nome: ["Painel do Bonanza"], frase: ["Mostra o que foi recuperado,", "por loja, caixa e horário."] },
    volta: { x: 175, y: 920, frase: ["Cada caso ajuda a ajustar o sistema", "e a orientar a equipe."] },
  },
  arestas: {
    cam: [[116, 48], [172, 48], [172, 164], [92, 164], [92, 200]],
    pdv: [[230, 48], [172, 48], [172, 164], [92, 164], [92, 200]],
    saida: [[92, 274], [92, 345]],
    certo: [[92, 345], [334, 345], [334, 788], [194, 788]],
    erro: [[92, 345], [92, 420]],
    aTela: [[92, 420], [78, 420], [78, 440]],
    aCel: [[92, 420], [238, 420], [238, 444]],
    dTela: [[100, 472], [156, 472], [156, 640]],
    dCel: [[216, 472], [156, 472], [156, 640]],
    painel: [[156, 694], [156, 756]],
    volta: [[190, 806], [344, 806], [344, 182], [124, 182], [124, 214]],
  },
  valor: [84, 760],
};

/* ------------------------------ ícones 3D ------------------------------ */

const ESCURO: Tons = ["#2b3038", "#1e2228", "#171a1f"];
const CLARO: Tons = ["#e6e9ed", "#c3c8cf", "#a7adb5"];

/** Desenho isométrico centrado em (0,0), na escala k. */
function Iso({ x, y, k, centro, children }: { x: number; y: number; k: number; centro: V3; children: ReactNode }) {
  const [cx, cy] = p(...centro);
  return <g transform={`translate(${x} ${y}) scale(${k}) translate(${-cx} ${-cy})`}>{children}</g>;
}

const face = (l: V3[], cor: string, op = 1) => <polygon points={pts(l)} fill={cor} opacity={op} />;

function IconeCamera() {
  return (
    <>
      <Prisma x={-0.6} y={-0.6} z={7.4} w={1.2} d={1.2} h={3.6} tons={ESCURO} />
      <Prisma x={-5} y={-2.2} z={4} w={10} d={4.4} h={3.6} tons={CLARO} />
      <circle cx={p(5, 0, 5.8)[0]} cy={p(5, 0, 5.8)[1]} r="1.5" fill="#0b0d10" stroke={C} strokeWidth="0.35" />
      <circle cx={p(5, 0, 5.8)[0]} cy={p(5, 0, 5.8)[1]} r="0.45" fill={C} />
    </>
  );
}

function IconePDV() {
  return (
    <>
      <Prisma x={-6} y={-4} z={0} w={12} d={8} h={3} tons={ESCURO} />
      <Prisma x={-0.6} y={-3.4} z={3} w={1.2} d={1.2} h={3} tons={ESCURO} />
      <Prisma x={-4.5} y={-4.2} z={6} w={9} d={0.8} h={6} tons={ESCURO} />
      {face([[-4, -3.39, 6.6], [4, -3.39, 6.6], [4, -3.39, 11.4], [-4, -3.39, 11.4]], C, 0.22)}
      {[10.2, 8.8, 7.4].map((z, i) => {
        const [a, b] = p(-3.2, -3.38, z);
        const [c, d] = p(-3.2 + 5 - i * 1.2, -3.38, z);
        return <line key={z} x1={a} y1={b} x2={c} y2={d} stroke="rgb(255 255 255 / 0.55)" strokeWidth="0.35" />;
      })}
      <Prisma x={2.4} y={1.4} z={3} w={2.6} d={0.3} h={3.6} tons={["#f3f5f7", "#e3e6ea", "#cfd4da"]} />
    </>
  );
}

function IconeAIP({ id }: { id: string }) {
  const [x, y] = p(0, 0, 5);
  return (
    <>
      <Prisma x={-11} y={-11} z={0} w={22} d={22} h={5} tons={["#1d232b", "#161a20", "#111418"]} traco="rgb(95 211 255 / 0.35)" />
      {face([[-9, -9, 5.02], [9, -9, 5.02], [9, 9, 5.02], [-9, 9, 5.02]], C, 0.08)}
      <polygon points={pts([[-9, -9, 5.02], [9, -9, 5.02], [9, 9, 5.02], [-9, 9, 5.02]])} fill="none" stroke={C} strokeWidth="0.22" opacity="0.6" />
      {/* logotipo da AIP (PNG usado como máscara, em branco) */}
      <mask id={`${id}-logo`} style={{ maskType: "alpha" }}>
        <image href="/aip-logo.png" x={x - 9} y={y - 2.36} width="18" height="4.72" preserveAspectRatio="xMidYMid meet" />
      </mask>
      <rect x={x - 9} y={y - 2.36} width="18" height="4.72" fill="#fff" mask={`url(#${id}-logo)`} />
    </>
  );
}

function IconeTela({ alerta }: { alerta: boolean }) {
  return (
    <>
      <Prisma x={-3} y={-3} z={0} w={6} d={6} h={9} tons={ESCURO} />
      <Prisma x={-4.6} y={-3.6} z={9} w={9.2} d={0.8} h={8} tons={ESCURO} />
      {face([[-4, -2.79, 9.6], [4, -2.79, 9.6], [4, -2.79, 16.4], [-4, -2.79, 16.4]], alerta ? R : C, alerta ? 0.35 : 0.2)}
    </>
  );
}

function IconeCelular({ estado }: { estado: "calmo" | "alerta" | "ok" }) {
  const cor = estado === "alerta" ? R : estado === "ok" ? G : C;
  const [x, y] = p(0, 0.61, 6.2);
  return (
    <>
      <Prisma x={-3.2} y={-0.6} z={0} w={6.4} d={1.2} h={12.4} tons={ESCURO} />
      {face([[-2.6, 0.61, 1.2], [2.6, 0.61, 1.2], [2.6, 0.61, 11.2], [-2.6, 0.61, 11.2]], cor, estado === "calmo" ? 0.16 : 0.4)}
      {estado === "alerta" && (
        <text x={x} y={y + 1.5} textAnchor="middle" fontSize="4.6" fontWeight="700" fill="#fff">
          !
        </text>
      )}
      {estado === "ok" && <path d={`M${x - 1.6} ${y}l1.2 1.3 2.3-2.6`} fill="none" stroke="#fff" strokeWidth="0.55" strokeLinecap="round" strokeLinejoin="round" />}
    </>
  );
}

function IconeCupom({ ok }: { ok: boolean }) {
  return (
    <>
      <Prisma x={-3.5} y={-0.2} z={0} w={7} d={0.4} h={10} tons={["#f3f5f7", "#e3e6ea", "#cfd4da"]} traco="rgb(0 0 0 / 0.25)" />
      {[8.4, 7, 5.6, 4.2].map((z, i) => {
        const [a, b] = p(-2.6, 0.21, z);
        const [c, d] = p(-2.6 + 4.6 - (i % 2) * 1.4, 0.21, z);
        return <line key={z} x1={a} y1={b} x2={c} y2={d} stroke={i === 3 && ok ? G : "#7d8794"} strokeWidth={i === 3 && ok ? 0.6 : 0.35} />;
      })}
      {ok && <circle cx={p(3.6, 0.2, 10)[0]} cy={p(3.6, 0.2, 10)[1]} r="1.6" fill={G} />}
    </>
  );
}

function IconePainel() {
  return (
    <>
      <Prisma x={-3} y={-2.5} z={0} w={6} d={5} h={0.5} tons={ESCURO} />
      <Prisma x={-0.7} y={-0.6} z={0.5} w={1.4} d={1.2} h={3.6} tons={ESCURO} />
      <Prisma x={-7} y={-0.6} z={4} w={14} d={1.2} h={9} tons={ESCURO} />
      {face([[-6.3, 0.61, 4.7], [6.3, 0.61, 4.7], [6.3, 0.61, 12.3], [-6.3, 0.61, 12.3]], C, 0.1)}
      {[2.6, 4, 5.4, 7].map((h, i) => {
        const x = -5 + i * 2.6;
        return <g key={h}>{face([[x, 0.62, 5.4], [x + 1.6, 0.62, 5.4], [x + 1.6, 0.62, 5.4 + h], [x, 0.62, 5.4 + h]], C, 0.75)}</g>;
      })}
    </>
  );
}

/** Produto que percorre o caminho (café ou leite), com um brilho. */
function ProdutoAndando({ at, tipo, cor }: { at: Pt; tipo: "cafe" | "leite"; cor: string }) {
  const tons: Tons = tipo === "cafe" ? ["#7a5236", "#61412b", "#4d3322"] : ["#f3f5f7", "#dde2e8", "#c3c9d1"];
  const [w, d, h] = tipo === "cafe" ? [4.2, 2.2, 4.8] : [2.9, 2.9, 5.6];
  return (
    <g>
      <circle cx={at[0]} cy={at[1]} r="13" fill={cor} opacity="0.22" />
      <circle cx={at[0]} cy={at[1]} r="6.5" fill={cor} opacity="0.35" />
      <Iso x={at[0]} y={at[1]} k={2.2} centro={[0, 0, h / 2]}>
        <Prisma x={-w / 2} y={-d / 2} z={0} w={w} d={d} h={h} tons={tons} traco="rgb(0 0 0 / 0.35)" />
      </Iso>
    </g>
  );
}

/* ------------------------------ linha do tempo ------------------------------ */

const MONTA = 5; // segundos para montar
const ORDEM: Record<No, number> = { cam: 0, pdv: 0, aip: 1, certo: 2, erro: 2, tela: 3, cel: 3, cupom: 4, painel: 5, volta: 6 };
const ORDEM_ARESTA: Record<Aresta, number> = { cam: 0.5, pdv: 0.5, saida: 1.5, certo: 2, erro: 2, aTela: 2.6, aCel: 2.6, dTela: 3.6, dCel: 3.6, painel: 4.6, volta: 5.6 };
const PASSO = MONTA / 6.6;

type Etapa = { ate: number; ativos: No[]; arestas: Aresta[]; anda?: { caminho: Aresta[]; tipo: "cafe" | "leite"; cor: string; de: number }; extra?: Aresta[] };
/** Café com diferença (8,6 s) e depois um produto certo (5,6 s). */
const HISTORIA: Etapa[] = [
  { ate: 1.4, ativos: ["cam"], arestas: ["cam"], anda: { caminho: ["cam"], tipo: "cafe", cor: C, de: 0 } },
  { ate: 2.4, ativos: ["aip"], arestas: [] },
  { ate: 3.6, ativos: ["erro"], arestas: ["saida", "erro", "aCel"], anda: { caminho: ["saida", "erro", "aCel"], tipo: "cafe", cor: R, de: 2.4 } },
  { ate: 4.7, ativos: ["cel"], arestas: ["aCel"] },
  { ate: 5.9, ativos: ["cupom"], arestas: ["dCel"], anda: { caminho: ["dCel"], tipo: "cafe", cor: G, de: 4.7 } },
  { ate: 7.1, ativos: ["painel"], arestas: ["painel"], anda: { caminho: ["painel"], tipo: "cafe", cor: G, de: 5.9 } },
  { ate: 8.6, ativos: ["volta", "painel"], arestas: ["volta"] },
  { ate: 9.9, ativos: ["cam", "pdv"], arestas: ["cam", "pdv"], anda: { caminho: ["pdv"], tipo: "leite", cor: C, de: 8.6 }, extra: ["cam"] },
  { ate: 10.7, ativos: ["aip"], arestas: [] },
  { ate: 12.9, ativos: ["certo"], arestas: ["saida", "certo"], anda: { caminho: ["saida", "certo"], tipo: "leite", cor: G, de: 10.7 } },
  { ate: 14.2, ativos: ["painel"], arestas: [] },
];
const CICLO = HISTORIA[HISTORIA.length - 1].ate;

/** Ponto a uma fração k (0–1) de uma linha quebrada. */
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
  const [parado, setParado] = useState(false);
  const [t, setT] = useState(0);
  useEffect(() => {
    setParado(reduzido());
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

/* ------------------------------ desenho ------------------------------ */

const COR_ARESTA: Record<Aresta, string> = { cam: C, pdv: C, saida: C, certo: G, erro: R, aTela: R, aCel: R, dTela: G, dCel: G, painel: G, volta: C };

function Desenho({ L, t, parado, id }: { L: Layout; t: number; parado: boolean; id: string }) {
  const montando = !parado && t < MONTA;
  const tc = (t - MONTA) % CICLO;
  const etapa = montando || parado ? null : HISTORIA.find((e) => tc < e.ate) ?? HISTORIA[0];
  const ini = etapa ? (HISTORIA[HISTORIA.indexOf(etapa) - 1]?.ate ?? 0) : 0;

  const visivelNo = (n: No) => (parado || !montando ? 1 : Math.max(0, Math.min(1, (t - ORDEM[n] * PASSO) / 0.6)));
  const desenhoAresta = (a: Aresta) => (parado || !montando ? 1 : Math.max(0, Math.min(1, (t - ORDEM_ARESTA[a] * PASSO) / 0.7)));
  const ativo = (n: No) => !etapa || etapa.ativos.includes(n);
  const opNo = (n: No) => visivelNo(n) * (ativo(n) ? 1 : 0.45);
  const arestaAtiva = (a: Aresta) => !etapa || etapa.arestas.includes(a) || !!etapa.extra?.includes(a);

  // produto andando
  let produto: { at: Pt; tipo: "cafe" | "leite"; cor: string } | null = null;
  if (etapa?.anda) {
    const linha = etapa.anda.caminho.flatMap((a, i) => (i ? L.arestas[a].slice(1) : L.arestas[a]));
    const k = suave(Math.min(1, (tc - etapa.anda.de) / (etapa.ate - etapa.anda.de - 0.15)));
    produto = { at: pontoEm(linha, k), tipo: etapa.anda.tipo, cor: etapa.anda.cor };
  }
  // segundo produto (o certo é visto pela câmera e pelo PDV ao mesmo tempo)
  let produto2: Pt | null = null;
  if (etapa?.extra) {
    const k = suave(Math.min(1, (tc - (etapa.anda?.de ?? ini)) / (etapa.ate - (etapa.anda?.de ?? ini) - 0.15)));
    produto2 = pontoEm(L.arestas.cam, k);
  }
  // estados das peças
  const celEstado = etapa && tc >= 3.6 && tc < 4.7 ? "alerta" : etapa && tc >= 4.7 && tc < 8.6 ? "ok" : "calmo";
  const cupomOk = parado || (!!etapa && tc >= 5.7 && tc < 8.6);
  const valor = etapa && tc >= 6.9 && tc < 8.6 ? Math.min(1, (tc - 6.9) / 0.5) : 0;

  const icone = (n: No, el: ReactNode, centro: V3) => {
    const ic = L.icones[n];
    if (!ic) return null;
    return (
      <g style={{ opacity: opNo(n), transition: "opacity 0.35s" }}>
        {ativo(n) && etapa && <circle cx={ic.x} cy={ic.y} r={ic.k * 12} fill={n === "cel" && celEstado === "alerta" ? R : C} opacity="0.08" />}
        <Iso x={ic.x} y={ic.y} k={ic.k} centro={centro}>
          {el}
        </Iso>
      </g>
    );
  };

  const texto = (n: No) => {
    const tx = L.textos[n];
    const nomes = tx.nome ?? [];
    const frases = tx.frase ?? [];
    return (
      <text key={n} x={tx.x} y={tx.y} textAnchor={tx.ancora ?? "middle"} style={{ opacity: visivelNo(n) * (ativo(n) ? 1 : 0.62), transition: "opacity 0.35s" }}>
        {nomes.map((s, i) => (
          <tspan key={`n${i}`} x={tx.x} dy={i ? L.linha * 1.05 : 0} fontSize={L.nome} fontWeight="600" fill={tx.cor ?? "#fff"}>
            {s}
          </tspan>
        ))}
        {frases.map((s, i) => (
          <tspan key={`f${i}`} x={tx.x} dy={nomes.length || i ? L.linha : 0} fontSize={L.frase} fill={n === "volta" ? "rgb(255 255 255 / 0.62)" : "rgb(255 255 255 / 0.72)"}>
            {s}
          </tspan>
        ))}
      </text>
    );
  };

  const arestas = Object.keys(L.arestas) as Aresta[];
  const certoTx = L.textos.certo;

  return (
    <svg viewBox={`0 0 ${L.w} ${L.h}`} className="block h-auto w-full overflow-visible" role="img" aria-label="Como funciona: câmeras e PDV vão para a inteligência artificial da AIP, que compara os dois. Se está tudo certo, a compra segue. Se algo não bate, o aviso vai para a tela do autoatendimento ou para o celular do fiscal, o item entra no cupom e tudo aparece no painel do Bonanza.">
      {/* linhas */}
      {arestas.map((a) => {
        const l = L.arestas[a];
        const prog = desenhoAresta(a);
        const on = arestaAtiva(a);
        const cor = COR_ARESTA[a];
        const tracejada = a === "volta";
        return (
          <g key={a} style={{ opacity: on ? 1 : 0.4, transition: "opacity 0.35s" }}>
            <polyline points={l.map((q) => q.join(",")).join(" ")} fill="none" stroke={cor} strokeOpacity={tracejada ? 0.55 : 0.4} strokeWidth={on && etapa ? 2.2 : 1.4} strokeLinejoin="round" pathLength={1} strokeDasharray={tracejada ? undefined : "1 1"} strokeDashoffset={tracejada ? undefined : 1 - prog} />
            {tracejada && prog > 0 && <polyline points={l.map((q) => q.join(",")).join(" ")} fill="none" stroke={C} strokeOpacity="0.7" strokeWidth="1.4" strokeDasharray="5 6" strokeLinejoin="round" style={{ opacity: prog }} />}
            {/* pontos de luz que correm sem parar */}
            {!parado && prog >= 1 && <polyline points={l.map((q) => q.join(",")).join(" ")} fill="none" stroke={cor} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="0.1 26" className="bz-luz" />}
          </g>
        );
      })}

      {/* ícones */}
      {icone("cam", <IconeCamera />, [0, 0, 6.5])}
      {icone("pdv", <IconePDV />, [0, 0, 5.5])}
      {icone("aip", <IconeAIP id={id} />, [0, 0, 2.5])}
      {icone("tela", <IconeTela alerta={false} />, [0, 0, 8.5])}
      {icone("cel", <IconeCelular estado={celEstado} />, [0, 0, 6.2])}
      {icone("cupom", <IconeCupom ok={cupomOk} />, [0, 0, 5])}
      {icone("painel", <IconePainel />, [0, 0, 6.5])}

      {/* textos */}
      {(["cam", "pdv", "aip", "erro", "tela", "cel", "cupom", "painel", "volta"] as No[]).map(texto)}
      <text x={certoTx.x} y={certoTx.y} textAnchor={certoTx.ancora ?? "start"} style={{ opacity: visivelNo("certo") * (ativo("certo") ? 1 : 0.62), transition: "opacity 0.35s" }}>
        <tspan fontSize={L.nome} fontWeight="600" fill={G}>
          Tudo certo
        </tspan>
        {L === HORIZONTAL ? (
          <tspan dx="14" fontSize={L.frase} fill="rgb(255 255 255 / 0.72)">
            A compra segue normalmente.
          </tspan>
        ) : (
          <tspan x={certoTx.x} dy={L.linha * 1.55} fontSize={L.frase} fill="rgb(255 255 255 / 0.72)">
            A compra segue normalmente.
          </tspan>
        )}
      </text>

      {/* produto seguindo o caminho e o valor que chega ao painel (ilustrativo) */}
      {produto2 && <ProdutoAndando at={produto2} tipo="leite" cor={C} />}
      {produto && <ProdutoAndando {...produto} />}
      {valor > 0 && (
        <g style={{ opacity: valor }} transform={`translate(0 ${-10 * valor})`}>
          <rect x={L.valor[0] - 46} y={L.valor[1] - 19} width="92" height="28" rx="3" fill="#0d1014" stroke={C} strokeWidth="1.2" />
          <text x={L.valor[0]} y={L.valor[1]} textAnchor="middle" fontSize={L.nome * 0.85} fontWeight="700" fill={C} className="bz-num">
            + R$ 19
          </text>
        </g>
      )}
    </svg>
  );
}

export function Fluxo() {
  const { ref, t, parado } = useRelogio();
  return (
    <div ref={ref}>
      <div className="bz-fluxo-h mx-auto hidden lg:block">
        <Desenho L={HORIZONTAL} t={t} parado={parado} id="fh" />
      </div>
      <div className="mx-auto max-w-[26rem] lg:hidden">
        <Desenho L={VERTICAL} t={t} parado={parado} id="fv" />
      </div>
    </div>
  );
}
