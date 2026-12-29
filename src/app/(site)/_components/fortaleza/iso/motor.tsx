import type { CSSProperties, ReactNode } from "react";
import type { Cam, Pt } from "./dados";

/*
 * Motor isométrico das cenas do Fortaleza 360: projeção, peças (prédios,
 * muros, galpões, árvores, postes, carros, câmeras, campos de visão e a cerca
 * digital como uma cortina de luz). Tudo em SVG, à noite, com a mesma luz,
 * o mesmo ângulo e as mesmas cores em todas as cenas.
 */

const K = 0.866;
export const C = "#5fd3ff";
export const A = "#f5b544";
export const COR = {
  fundo: "#050607",
  chao: "#0a0c0e",
  grama: "#0b100d",
  rua: "#121417",
  calcada: "#15181b",
  piso: "#13161a",
  topo: "#252a31",
  esq: "#191c21",
  dir: "#101215",
  aresta: "rgb(255 255 255 / 0.06)",
  janela: "#f3d9a4",
  apagada: "#0c0f13",
  muroTopo: "#2b3037",
  muroEsq: "#1d2126",
  muroDir: "#15181c",
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Planta (x, y, z) → tela. */
export function p(x: number, y: number, z = 0): [number, number] {
  return [r2((x - y) * K), r2((x + y) * 0.5 - z)];
}

export function pts(lista: (readonly [number, number] | readonly [number, number, number])[]) {
  return lista
    .map((v) => {
      const [a, b] = p(v[0], v[1], v[2] ?? 0);
      return `${a},${b}`;
    })
    .join(" ");
}

/** Caixa de visão (viewBox) que enquadra pontos da planta, com folga. */
export function enquadrar(lista: [number, number, number?][], folga = 3) {
  const t = lista.map(([x, y, z]) => p(x, y, z ?? 0));
  const xs = t.map((v) => v[0]);
  const ys = t.map((v) => v[1]);
  const x0 = Math.min(...xs) - folga;
  const y0 = Math.min(...ys) - folga;
  return `${r2(x0)} ${r2(y0)} ${r2(Math.max(...xs) - x0 + folga)} ${r2(Math.max(...ys) - y0 + folga)}`;
}

const aleatorio = (a: number, b: number, s: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

/* ---------- definições (degradês) de cada cena ---------- */

export function Defs({ id }: { id: string }) {
  return (
    <defs>
      <radialGradient id={`${id}-luz`}>
        <stop offset="0%" stopColor={COR.janela} stopOpacity="0.22" />
        <stop offset="100%" stopColor={COR.janela} stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${id}-farol`}>
        <stop offset="0%" stopColor="#fff3d6" stopOpacity="0.28" />
        <stop offset="100%" stopColor="#fff3d6" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`${id}-cortina`} x1="0" y1="1" x2="0" y2="0">
        <stop offset="0%" stopColor={C} stopOpacity="0.32" />
        <stop offset="100%" stopColor={C} stopOpacity="0" />
      </linearGradient>
      <linearGradient id={`${id}-cortinaA`} x1="0" y1="1" x2="0" y2="0">
        <stop offset="0%" stopColor={A} stopOpacity="0.38" />
        <stop offset="100%" stopColor={A} stopOpacity="0" />
      </linearGradient>
      <radialGradient id={`${id}-copa`} cx="40%" cy="35%">
        <stop offset="0%" stopColor="#1f2e25" />
        <stop offset="100%" stopColor="#0c140f" />
      </radialGradient>
      <linearGradient id={`${id}-agua`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#1b4152" />
        <stop offset="100%" stopColor="#0f2632" />
      </linearGradient>
      <pattern id={`${id}-grama`} width="2.4" height="1.4" patternUnits="userSpaceOnUse">
        <rect width="2.4" height="1.4" fill={COR.grama} />
        <circle cx="0.6" cy="0.4" r="0.12" fill="#16211a" />
        <circle cx="1.8" cy="1.1" r="0.1" fill="#131c16" />
      </pattern>
    </defs>
  );
}

/* ---------- chão ---------- */

export function Chao({ contorno, fill, stroke, z = 0, opacidade, largura = 0.15, tracejado }: { contorno: Pt[]; fill: string; stroke?: string; z?: number; opacidade?: number; largura?: number; tracejado?: string }) {
  return <polygon points={pts(contorno.map(([x, y]) => [x, y, z]))} fill={fill} fillOpacity={opacidade} stroke={stroke} strokeWidth={stroke ? largura : undefined} strokeDasharray={tracejado} strokeLinejoin="round" />;
}

/** Retângulo no chão (x0, y0) → (x1, y1). */
export const ret = (x0: number, y0: number, x1: number, y1: number): Pt[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
];

/** Linha no chão (faixas de rua, vagas). */
export function LinhaChao({ de, ate, cor = "rgb(255 255 255 / 0.18)", largura = 0.18, tracejado }: { de: Pt; ate: Pt; cor?: string; largura?: number; tracejado?: string }) {
  const [x1, y1] = p(de[0], de[1]);
  const [x2, y2] = p(ate[0], ate[1]);
  return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={cor} strokeWidth={largura} strokeDasharray={tracejado} />;
}

/** Brilho de poste no chão. */
export function LuzChao({ id, x, y, r = 6 }: { id: string; x: number; y: number; r?: number }) {
  const [a, b] = p(x, y);
  return <ellipse cx={a} cy={b} rx={r * 1.2} ry={r * 0.7} fill={`url(#${id}-luz)`} />;
}

/* ---------- volumes ---------- */

type Janelas = { linhas: number; colunas: number; base?: number; passo?: number; acesas?: number; semente?: number; faces?: ("x" | "y")[] };
type Porta = { face: "x" | "y"; de: number; ate: number; altura?: number; acesa?: boolean };

/** Prédio em caixa, com janelas acesas e porta. */
export function Caixa({ x, y, w, d, h, z = 0, tons, janelas, portas, contorno = true }: { x: number; y: number; w: number; d: number; h: number; z?: number; tons?: [string, string, string]; janelas?: Janelas; portas?: Porta[]; contorno?: boolean }) {
  const [topo, esq, dir] = tons ?? [COR.topo, COR.esq, COR.dir];
  const x1 = x + w;
  const y1 = y + d;
  const zt = z + h;
  const els: ReactNode[] = [];
  if (janelas) {
    const { linhas, colunas, base = 1.2, passo = 3, acesas = 0.45, semente = 1, faces = ["x", "y"] } = janelas;
    const altura = Math.min(1.5, passo * 0.5);
    faces.forEach((face) => {
      const comprimento = face === "y" ? w : d;
      const largura = comprimento / colunas;
      for (let l = 0; l < linhas; l++)
        for (let c = 0; c < colunas; c++) {
          const zz = z + base + l * passo;
          if (zz + altura > zt - 0.4) continue;
          const u0 = c * largura + largura * 0.25;
          const u1 = u0 + largura * 0.5;
          const acesa = aleatorio(l, c + (face === "x" ? 50 : 0), semente) < acesas;
          const quad: [number, number, number][] =
            face === "y"
              ? [
                  [x + u0, y1, zz],
                  [x + u1, y1, zz],
                  [x + u1, y1, zz + altura],
                  [x + u0, y1, zz + altura],
                ]
              : [
                  [x1, y + u0, zz],
                  [x1, y + u1, zz],
                  [x1, y + u1, zz + altura],
                  [x1, y + u0, zz + altura],
                ];
          els.push(<polygon key={`${face}${l}-${c}`} points={pts(quad)} fill={acesa ? COR.janela : COR.apagada} fillOpacity={acesa ? 0.35 + aleatorio(c, l, semente + 3) * 0.45 : 1} />);
        }
    });
  }
  portas?.forEach((pt, i) => {
    const alt = pt.altura ?? 2.4;
    const quad: [number, number, number][] =
      pt.face === "y"
        ? [
            [pt.de, y1, z],
            [pt.ate, y1, z],
            [pt.ate, y1, z + alt],
            [pt.de, y1, z + alt],
          ]
        : [
            [x1, pt.de, z],
            [x1, pt.ate, z],
            [x1, pt.ate, z + alt],
            [x1, pt.de, z + alt],
          ];
    els.push(<polygon key={`p${i}`} points={pts(quad)} fill={pt.acesa === false ? "#0d1014" : COR.janela} fillOpacity={pt.acesa === false ? 1 : 0.55} stroke="rgb(255 255 255 / 0.25)" strokeWidth="0.08" />);
  });
  const borda = contorno ? COR.aresta : undefined;
  return (
    <g strokeLinejoin="round">
      <polygon points={pts([[x, y1, z], [x1, y1, z], [x1, y1, zt], [x, y1, zt]])} fill={esq} stroke={borda} strokeWidth="0.08" />
      <polygon points={pts([[x1, y, z], [x1, y1, z], [x1, y1, zt], [x1, y, zt]])} fill={dir} stroke={borda} strokeWidth="0.08" />
      <polygon points={pts([[x, y, zt], [x1, y, zt], [x1, y1, zt], [x, y1, zt]])} fill={topo} stroke="rgb(255 255 255 / 0.1)" strokeWidth="0.08" />
      {els}
    </g>
  );
}

/** Galpão ou casa com telhado de duas águas (cumeeira no sentido x). */
export function Galpao({ x, y, w, d, h, hr, tons, portas, janelas }: { x: number; y: number; w: number; d: number; h: number; hr: number; tons?: [string, string, string]; portas?: Porta[]; janelas?: Janelas }) {
  const x1 = x + w;
  const y1 = y + d;
  const ym = y + d / 2;
  return (
    <g strokeLinejoin="round">
      <Caixa x={x} y={y} w={w} d={d} h={h} tons={tons ?? ["#1e2228", "#1a1d22", "#111317"]} portas={portas} janelas={janelas} />
      <polygon points={pts([[x1, y, h], [x1, y1, h], [x1, ym, h + hr]])} fill="#14171b" stroke={COR.aresta} strokeWidth="0.08" />
      <polygon points={pts([[x, y1, h], [x1, y1, h], [x1, ym, h + hr], [x, ym, h + hr]])} fill="#2a2f36" stroke="rgb(255 255 255 / 0.1)" strokeWidth="0.08" />
      <line x1={p(x, ym, h + hr)[0]} y1={p(x, ym, h + hr)[1]} x2={p(x1, ym, h + hr)[0]} y2={p(x1, ym, h + hr)[1]} stroke="rgb(255 255 255 / 0.2)" strokeWidth="0.1" />
    </g>
  );
}

/** Muro reto (alinhado a x ou a y). */
export function Muro({ de, ate, h = 2.2, e = 0.35 }: { de: Pt; ate: Pt; h?: number; e?: number }) {
  const t: [string, string, string] = [COR.muroTopo, COR.muroEsq, COR.muroDir];
  if (de[1] === ate[1]) {
    const x0 = Math.min(de[0], ate[0]);
    return <Caixa x={x0} y={de[1] - e / 2} w={Math.abs(ate[0] - de[0])} d={e} h={h} tons={t} />;
  }
  const y0 = Math.min(de[1], ate[1]);
  return <Caixa x={de[0] - e / 2} y={y0} w={e} d={Math.abs(ate[1] - de[1])} h={h} tons={t} />;
}

/** Cerca de fazenda (mourões e arame), em qualquer direção. */
export function CercaArame({ contorno, h = 1.4 }: { contorno: Pt[]; h?: number }) {
  const linhas: ReactNode[] = [];
  contorno.forEach((a, i) => {
    const b = contorno[(i + 1) % contorno.length];
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4);
    for (let s = 0; s < n; s++) {
      const x = a[0] + ((b[0] - a[0]) * s) / n;
      const y = a[1] + ((b[1] - a[1]) * s) / n;
      const [px, py] = p(x, y);
      linhas.push(<line key={`${i}-${s}`} x1={px} y1={py} x2={px} y2={py - h} stroke="#3a3328" strokeWidth="0.16" />);
    }
    [0.55, 1.1].forEach((zz, k) => {
      const [x1, y1] = p(a[0], a[1], zz);
      const [x2, y2] = p(b[0], b[1], zz);
      linhas.push(<line key={`f${i}-${k}`} x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgb(255 255 255 / 0.16)" strokeWidth="0.06" />);
    });
  });
  return <g>{linhas}</g>;
}

export function Arvore({ id, x, y, r = 1.8, h = 4 }: { id: string; x: number; y: number; r?: number; h?: number }) {
  const [a, b] = p(x, y);
  return (
    <g>
      <ellipse cx={a + r * 0.5} cy={b + 0.2} rx={r * 1.1} ry={r * 0.5} fill="#000" fillOpacity="0.35" />
      <line x1={a} y1={b} x2={a} y2={b - h * 0.55} stroke="#2a241c" strokeWidth="0.3" />
      <ellipse cx={a} cy={b - h * 0.62} rx={r} ry={r * 0.92} fill={`url(#${id}-copa)`} stroke="rgb(255 255 255 / 0.05)" strokeWidth="0.08" />
    </g>
  );
}

export function Poste({ x, y, h = 6 }: { x: number; y: number; h?: number }) {
  const [a, b] = p(x, y);
  return (
    <g>
      <line x1={a} y1={b} x2={a} y2={b - h} stroke="#3a3f46" strokeWidth="0.18" />
      <circle cx={a} cy={b - h} r="0.42" fill={COR.janela} fillOpacity="0.9" />
      <circle cx={a} cy={b - h} r="1.4" fill={COR.janela} fillOpacity="0.08" />
    </g>
  );
}

const TONS_CARRO = ["#2b3038", "#3a3f47", "#1f2a37", "#352f29", "#283028", "#40444b"];

/** Carro (eixo x ou y), com faróis voltados para `frente`. */
export function Carro({ id, x, y, eixo = "x", cor = 0, frente = 1, farol = false }: { id: string; x: number; y: number; eixo?: "x" | "y"; cor?: number; frente?: 1 | -1; farol?: boolean }) {
  const [L, W] = [4.3, 1.8];
  const w = eixo === "x" ? L : W;
  const d = eixo === "x" ? W : L;
  const x0 = x - w / 2;
  const y0 = y - d / 2;
  const base = TONS_CARRO[cor % TONS_CARRO.length];
  const t: [string, string, string] = [base, "#15181c", "#0e1013"];
  const fx = eixo === "x" ? x + (frente * L) / 2 : x;
  const fy = eixo === "y" ? y + (frente * L) / 2 : y;
  const [lx, ly] = p(fx + (eixo === "x" ? frente * 6 : 0), fy + (eixo === "y" ? frente * 6 : 0));
  return (
    <g>
      {farol && <ellipse cx={lx} cy={ly} rx="5" ry="2.6" fill={`url(#${id}-farol)`} />}
      <Caixa x={x0} y={y0} w={w} d={d} h={0.75} z={0.25} tons={t} contorno={false} />
      <Caixa x={x0 + (eixo === "x" ? 1 : 0.15)} y={y0 + (eixo === "y" ? 1 : 0.15)} w={eixo === "x" ? 2.2 : 1.5} d={eixo === "y" ? 2.2 : 1.5} h={0.55} z={1} tons={["#1a1e24", "#0f1215", "#0b0d10"]} contorno={false} />
      {farol && (
        <>
          <circle cx={p(fx, fy, 0.65)[0]} cy={p(fx, fy, 0.65)[1]} r="0.28" fill="#fff6dc" />
        </>
      )}
    </g>
  );
}

/** Caminhão (cavalo + baú) no eixo x. */
export function Caminhao({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <Caixa x={x} y={y} w={11} d={2.5} h={3.4} z={0.6} tons={["#2c3138", "#1b1e23", "#121418"]} />
      <Caixa x={x + 11.3} y={y + 0.1} w={2.6} d={2.3} h={2.4} z={0.5} tons={["#2a2f36", "#1d2026", "#13161a"]} />
    </g>
  );
}

/* ---------- segurança: câmeras, campos de visão e cerca digital ---------- */

/** Setor do campo de visão no chão. */
export function Cone({ cena, cam, ativo = false, aceso = true }: { cena: string; cam: Cam; ativo?: boolean; aceso?: boolean }) {
  const passos = Math.max(6, Math.round(cam.ab / 6));
  const lista: [number, number][] = [[cam.x, cam.y]];
  for (let i = 0; i <= passos; i++) {
    const a = ((cam.dir - cam.ab / 2 + (cam.ab * i) / passos) * Math.PI) / 180;
    lista.push([cam.x + Math.cos(a) * cam.r, cam.y + Math.sin(a) * cam.r]);
  }
  const [cx, cy] = p(cam.x, cam.y);
  const gid = `${cena}-cone-${cam.id}-${ativo ? 1 : 0}`;
  return (
    <g className="f3-transicao" style={{ opacity: aceso ? 1 : 0, transition: "opacity 0.6s ease" }}>
      <defs>
        <radialGradient id={gid} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={cam.r * 0.95}>
          <stop offset="0%" stopColor={C} stopOpacity={ativo ? 0.42 : 0.2} />
          <stop offset="100%" stopColor={C} stopOpacity={ativo ? 0.08 : 0.02} />
        </radialGradient>
      </defs>
      <polygon points={pts(lista)} fill={`url(#${gid})`} stroke={C} strokeOpacity={ativo ? 0.7 : 0.22} strokeWidth={ativo ? 0.16 : 0.1} strokeLinejoin="round" style={{ transition: "stroke-opacity 0.3s" }} />
    </g>
  );
}

/** Câmera num poste, com etiqueta do número. */
export function Camera({ cam, ativo = false, h = 3.2, rotulo = true, visivel = true }: { cam: Cam; ativo?: boolean; h?: number; rotulo?: boolean; visivel?: boolean }) {
  const [a, b] = p(cam.x, cam.y);
  const dx = Math.cos((cam.dir * Math.PI) / 180);
  const dy = Math.sin((cam.dir * Math.PI) / 180);
  const [ex, ey] = p(cam.x + dx * 0.7, cam.y + dy * 0.7, h);
  return (
    <g className="f3-transicao" style={{ opacity: visivel ? 1 : 0, transform: visivel ? "none" : "translateY(-2px)", transition: "opacity 0.5s ease, transform 0.5s ease" }}>
      <line x1={a} y1={b} x2={a} y2={b - h} stroke="#59606a" strokeWidth="0.16" />
      <line x1={a} y1={b - h} x2={ex} y2={ey} stroke="#d5d9de" strokeWidth="0.55" strokeLinecap="round" />
      <circle cx={ex} cy={ey} r="0.2" fill={ativo ? C : "#7d858f"} />
      {ativo && <circle cx={a} cy={b - h} r="1.3" fill="none" stroke={C} strokeWidth="0.14" className="f3-pisca" />}
      {rotulo && (
        <g transform={`translate(${a + 0.6} ${b - h - 1.1})`}>
          <rect width="2.5" height="1.25" fill={ativo ? C : "#0b0d0f"} stroke={ativo ? C : "rgb(255 255 255 / 0.3)"} strokeWidth="0.06" />
          <text x="1.25" y="0.93" textAnchor="middle" fontFamily="var(--sh-mono)" fontSize="0.9" fill={ativo ? "#000" : "#fff"}>
            {cam.id}
          </text>
        </g>
      )}
    </g>
  );
}

/** Linha no chão da cerca digital (com brilho). */
export function CercaChao({ contorno, alerta = false, visivel = true }: { contorno: Pt[]; alerta?: boolean; visivel?: boolean }) {
  const cor = alerta ? A : C;
  const fechado = pts([...contorno, contorno[0]]);
  return (
    <g className="f3-transicao" style={{ opacity: visivel ? 1 : 0, transition: "opacity 0.6s ease" }}>
      <polyline points={fechado} fill="none" stroke={cor} strokeOpacity="0.22" strokeWidth="1.1" strokeLinejoin="round" style={{ transition: "stroke 0.4s" }} />
      <polyline points={fechado} fill="none" stroke={cor} strokeWidth="0.22" strokeLinejoin="round" style={{ transition: "stroke 0.4s" }} />
    </g>
  );
}

/** Cortina de luz vertical da cerca digital (por cima da cena, translúcida). */
export function CercaCortina({ id, contorno, alerta = false, h = 3.4, visivel = true }: { id: string; contorno: Pt[]; alerta?: boolean; h?: number; visivel?: boolean }) {
  const cor = alerta ? A : C;
  return (
    <g className="f3-transicao" style={{ opacity: visivel ? 1 : 0, transition: "opacity 0.6s ease" }} pointerEvents="none">
      {contorno.map((a, i) => {
        const b = contorno[(i + 1) % contorno.length];
        return <polygon key={i} points={pts([[a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], h], [a[0], a[1], h]])} fill={`url(#${id}-${alerta ? "cortinaA" : "cortina"})`} />;
      })}
      <polyline points={pts([...contorno, contorno[0]].map(([x, y]) => [x, y, h]))} fill="none" stroke={cor} strokeOpacity="0.4" strokeWidth="0.1" />
      {contorno.map(([x, y], i) => {
        const [a, b] = p(x, y);
        return (
          <g key={`m${i}`}>
            <line x1={a} y1={b} x2={a} y2={b - h} stroke={cor} strokeOpacity="0.7" strokeWidth="0.12" />
            <circle cx={a} cy={b - h} r="0.3" fill={cor} />
          </g>
        );
      })}
    </g>
  );
}

/** Ponto de luz no lugar da pessoa (sem boneco): azul caminhando, laranja depois de cruzar a cerca. */
export function Pessoa({ x, y, destaque = false, alerta = false, rotulo }: { x: number; y: number; destaque?: boolean; alerta?: boolean; rotulo?: string; parado?: boolean }) {
  const [a, b] = p(x, y);
  const k = 1.35; // tamanho do ponto
  const cor = alerta ? A : C;
  const t = { transition: "fill 0.3s, stroke 0.3s" };
  return (
    <g>
      {/* brilho no chão */}
      <ellipse cx={a} cy={b} rx="1.7" ry="0.85" fill={cor} fillOpacity="0.16" style={t} />
      <ellipse cx={a} cy={b} rx="0.9" ry="0.45" fill={cor} fillOpacity="0.28" style={t} />
      <ellipse cx={a} cy={b} rx="1.25" ry="0.62" fill="none" stroke={cor} strokeWidth="0.08" strokeOpacity="0.8" className="f3-pisca" style={t} />
      {/* feixe curto e o ponto */}
      <line x1={a} y1={b} x2={a} y2={b - 1.1} stroke={cor} strokeWidth="0.1" strokeOpacity="0.55" style={t} />
      <circle cx={a} cy={b - 1.15} r={0.55 * k} fill={cor} fillOpacity="0.25" style={t} />
      <circle cx={a} cy={b - 1.15} r={0.28 * k} fill="#fff" />
      <circle cx={a} cy={b - 1.15} r={0.28 * k} fill={cor} fillOpacity="0.55" style={t} />
      {destaque && (
        <g>
          {/* marcação da IA em volta do ponto */}
          <path d={`M${a - 1.1} ${b - 1.7} v-0.6 h0.6 M${a + 0.5} ${b - 2.3} h0.6 v0.6 M${a + 1.1} ${b + 0.1} v0.6 h-0.6 M${a - 0.5} ${b + 0.7} h-0.6 v-0.6`} fill="none" stroke={cor} strokeWidth="0.14" style={{ transition: "stroke 0.3s" }} />
          {rotulo && (
            <g transform={`translate(${a - 1.1} ${b - 3.7})`}>
              <rect width={rotulo.length * 0.62 + 0.6} height="1.15" fill={cor} style={t} />
              <text x="0.3" y="0.86" fontFamily="var(--sh-mono)" fontSize="0.82" fill="#000">
                {rotulo}
              </text>
            </g>
          )}
        </g>
      )}
    </g>
  );
}

/** Marcador de ponto vulnerável (projeto). */
export function PontoVulneravel({ x, y, visivel = true, atraso = 0 }: { x: number; y: number; visivel?: boolean; atraso?: number }) {
  const [a, b] = p(x, y);
  return (
    <g className="f3-transicao" style={{ opacity: visivel ? 1 : 0, transition: `opacity 0.5s ease ${atraso}ms` } as CSSProperties}>
      <ellipse cx={a} cy={b} rx="1.8" ry="0.95" fill="none" stroke={A} strokeWidth="0.14" className="f3-pisca" />
      <ellipse cx={a} cy={b} rx="0.5" ry="0.26" fill={A} />
    </g>
  );
}
