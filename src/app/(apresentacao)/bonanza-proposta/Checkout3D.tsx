"use client";

import { useEffect, useRef, useState } from "react";
import { ALCANCE, estado, LUGAR, p, PRODUTO, pts, SITUACOES, type Estado, type Modo, type Situacao, type Tipo, type V3 } from "./cena";

/*
 * Cena isométrica de um checkout (SVG leve, sem bibliotecas): caixa de
 * autoatendimento, câmera no teto, leitor, sacola, carrinho e uma pessoa sem
 * rosto. Abaixo, os contadores "A câmera viu" e "O cupom registrou".
 * Ciano = leitura da IA; vermelho = diferença; verde = certo.
 * Em aparelho fraco ou com animações desativadas, mostra quadros parados.
 */

export const C = "#5FD3FF";
export const R = "#F0444B";
export const G = "#3DD68C";
const HORA = "14:32";

/* ------------------------------ peças ------------------------------ */

export type Tons = [string, string, string];

export function Prisma({ x, y, z = 0, w, d, h, tons, traco = "rgb(255 255 255 / 0.1)", opacidade = 1 }: { x: number; y: number; z?: number; w: number; d: number; h: number; tons: Tons; traco?: string; opacidade?: number }) {
  return (
    <g opacity={opacidade} stroke={traco} strokeWidth="0.1" strokeLinejoin="round">
      <polygon points={pts([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]])} fill={tons[1]} />
      <polygon points={pts([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]])} fill={tons[2]} />
      <polygon points={pts([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]])} fill={tons[0]} />
    </g>
  );
}

const TONS_PRODUTO: Record<Tipo, { tons: Tons; faixa: string }> = {
  leite: { tons: ["#f3f5f7", "#dde2e8", "#c3c9d1"], faixa: "#2f7fd1" },
  cafe: { tons: ["#7a5236", "#61412b", "#4d3322"], faixa: "#c9302c" },
  choco: { tons: ["#7b4bb3", "#653a96", "#512d79"], faixa: "#e9c46a" },
};

function caixaDoProduto(tipo: Tipo, pos: V3, k = 0) {
  const pr = PRODUTO[tipo];
  return { x: pos[0] - pr.w / 2 + k * (pr.w + 0.3), y: pos[1] - pr.d / 2, z: pos[2], w: pr.w, d: pr.d, h: pr.h };
}

export function Produto({ tipo, pos, n = 1 }: { tipo: Tipo; pos: V3; n?: number }) {
  const { tons, faixa } = TONS_PRODUTO[tipo];
  return (
    <g>
      {Array.from({ length: n }, (_, k) => {
        const b = caixaDoProduto(tipo, pos, k - (n - 1) / 2);
        const zf = b.z + b.h * 0.45;
        const hf = Math.max(0.25, b.h * 0.22);
        return (
          <g key={k}>
            <Prisma {...b} tons={tons} traco="rgb(0 0 0 / 0.35)" />
            <polygon points={pts([[b.x, b.y + b.d, zf], [b.x + b.w, b.y + b.d, zf], [b.x + b.w, b.y + b.d, zf + hf], [b.x, b.y + b.d, zf + hf]])} fill={faixa} />
            <polygon points={pts([[b.x + b.w, b.y, zf], [b.x + b.w, b.y + b.d, zf], [b.x + b.w, b.y + b.d, zf + hf], [b.x + b.w, b.y, zf + hf]])} fill={faixa} opacity="0.75" />
          </g>
        );
      })}
    </g>
  );
}

/** Retângulo na tela em volta do produto (para os colchetes da IA). */
export function contorno(tipo: Tipo, pos: V3, n = 1) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let k = 0; k < n; k++) {
    const b = caixaDoProduto(tipo, pos, k - (n - 1) / 2);
    for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]) {
      const [a, c] = p(b.x + dx * b.w, b.y + dy * b.d, b.z + dz * b.h);
      xs.push(a);
      ys.push(c);
    }
  }
  const f = 0.7;
  return { x0: Math.min(...xs) - f, y0: Math.min(...ys) - f, x1: Math.max(...xs) + f, y1: Math.max(...ys) + f };
}

export function Colchete({ x0, y0, x1, y1, cor, rotulo }: { x0: number; y0: number; x1: number; y1: number; cor: string; rotulo?: string }) {
  const l = Math.min(1.3, (x1 - x0) / 3, (y1 - y0) / 3);
  return (
    <g stroke={cor} strokeWidth="0.28" fill="none" strokeLinecap="square">
      <path d={`M${x0} ${y0 + l}V${y0}H${x0 + l}M${x1 - l} ${y0}H${x1}V${y0 + l}M${x1} ${y1 - l}V${y1}H${x1 - l}M${x0 + l} ${y1}H${x0}V${y1 - l}`} />
      {rotulo && (
        <g stroke="none">
          <rect x={x0} y={y0 - 2.5} width={rotulo.length * 0.92 + 1.2} height="2.1" fill={cor} />
          <text x={x0 + 0.6} y={y0 - 0.95} fontSize="1.45" fontWeight="600" fill="#0b0d10" fontFamily="var(--bz-mono)">
            {rotulo}
          </text>
        </g>
      )}
    </g>
  );
}

function Rotulo({ x, y, z, texto, ancora = "middle" }: { x: number; y: number; z: number; texto: string; ancora?: "start" | "middle" | "end" }) {
  const [a, b] = p(x, y, z);
  return (
    <text x={a} y={b} textAnchor={ancora} fontSize="1.55" letterSpacing="0.18" fill="rgb(255 255 255 / 0.5)" fontFamily="var(--bz-mono)" className="max-sm:hidden">
      {texto}
    </text>
  );
}

/** Ombro direito da pessoa (o braço sai daqui). */
const ombro = (x: number, y: number): V3 => [x + 1.4, y - 0.5, 14.4];
const distancia = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Pessoa estilizada, sem rosto. O braço nunca passa do tamanho normal (ALCANCE). */
function Pessoa({ x, y, mao, cor = "#3b4452" }: { x: number; y: number; mao: V3 | null; cor?: string }) {
  const [cx, cy] = p(x, y, 0);
  const [, topo] = p(x, y, 15.2);
  const [, quadril] = p(x, y, 8.6);
  const [, cabeca] = p(x, y, 17.1);
  const o = ombro(x, y);
  const ombroD = p(...o);
  const ombroE = p(x - 1.4, y + 0.5, 14.4);
  const repouso = p(x + 1.8, y - 0.4, 9.2);
  const repousoE = p(x - 1.9, y + 0.5, 9.2);
  let alvo = repouso;
  if (mao) {
    const m: V3 = [mao[0], mao[1], mao[2] + 1.2];
    const dd = distancia(o, m);
    const k = dd > ALCANCE ? ALCANCE / dd : 1;
    alvo = p(o[0] + (m[0] - o[0]) * k, o[1] + (m[1] - o[1]) * k, o[2] + (m[2] - o[2]) * k);
  }
  return (
    <g>
      <rect x={cx - 1.5} y={quadril} width="1.25" height={cy - quadril} fill="#272d36" />
      <rect x={cx + 0.25} y={quadril} width="1.25" height={cy - quadril} fill="#2c333d" />
      <rect x={cx - 1.9} y={topo} width="3.8" height={quadril - topo + 0.4} rx="0.9" fill={cor} />
      <line x1={ombroE[0]} y1={ombroE[1]} x2={repousoE[0]} y2={repousoE[1]} stroke={cor} strokeWidth="0.95" strokeLinecap="round" />
      <line x1={ombroD[0]} y1={ombroD[1]} x2={alvo[0]} y2={alvo[1]} stroke={cor} strokeWidth="0.95" strokeLinecap="round" />
      <circle cx={alvo[0]} cy={alvo[1]} r="0.55" fill="#9aa3ae" />
      <circle cx={cx} cy={cabeca} r="1.45" fill="#8b949f" />
    </g>
  );
}

function Carrinho({ fase }: { fase: "fundo" | "frente" }) {
  const [x0, y0, x1, y1, zb, zt] = [-16, 14.6, -6.6, 25.6, 4.2, 10.2];
  const linha = (a: V3, b: V3, k: number) => {
    const [ax, ay] = p(...a);
    const [bx, by] = p(...b);
    return <line key={k} x1={ax} y1={ay} x2={bx} y2={by} />;
  };
  if (fase === "fundo")
    return (
      <g stroke="rgb(200 208 218 / 0.5)" strokeWidth="0.14" fill="none">
        <polygon points={pts([[x0, y0, zb], [x1, y0, zb], [x1, y1, zb], [x0, y1, zb]])} fill="rgb(255 255 255 / 0.04)" />
        {linha([x0, y0, zb], [x0, y0, zt], 1)}
        {linha([x1, y0, zb], [x1, y0, zt], 2)}
        {linha([x0, y0, zt], [x1, y0, zt], 3)}
        {linha([x0, y0, zt], [x0, y1, zt], 4)}
        {[1, 2, 3].map((k) => linha([x0 + ((x1 - x0) * k) / 4, y0, zb], [x0 + ((x1 - x0) * k) / 4, y0, zt], 10 + k))}
        {[1, 2, 3].map((k) => linha([x0, y0 + ((y1 - y0) * k) / 4, zb], [x0, y0 + ((y1 - y0) * k) / 4, zt], 20 + k))}
      </g>
    );
  return (
    <g stroke="rgb(200 208 218 / 0.55)" strokeWidth="0.14" fill="none">
      {linha([x0, y1, zb], [x0, y1, zt], 1)}
      {linha([x1, y1, zb], [x1, y1, zt], 2)}
      {linha([x1, y0, zb], [x1, y1, zb], 3)}
      {linha([x1, y0, zt], [x1, y1, zt], 4)}
      {linha([x0, y1, zt], [x1, y1, zt], 5)}
      {linha([x0, y1, zb], [x1, y1, zb], 6)}
      {[1, 2, 3].map((k) => linha([x0 + ((x1 - x0) * k) / 4, y1, zb], [x0 + ((x1 - x0) * k) / 4, y1, zt], 10 + k))}
      {[1, 2, 3].map((k) => linha([x1, y0 + ((y1 - y0) * k) / 4, zb], [x1, y0 + ((y1 - y0) * k) / 4, zt], 20 + k))}
      {/* alça e rodas */}
      {linha([x1, y1 + 0.2, zt], [x1 + 1.6, y1 + 1.4, zt + 1.4], 30)}
      {linha([x1, y0 - 0.2, zt], [x1 + 1.6, y0 - 1.2, zt + 1.4], 31)}
      {linha([x1 + 1.6, y0 - 1.2, zt + 1.4], [x1 + 1.6, y1 + 1.4, zt + 1.4], 32)}
      {[[x0 + 1, y0 + 1], [x1 - 1, y0 + 1], [x0 + 1, y1 - 1], [x1 - 1, y1 - 1]].map(([a, b], k) => {
        const [rx, ry] = p(a, b, 0.6);
        return <circle key={k} cx={rx} cy={ry} r="0.6" fill="#1b1f25" />;
      })}
      {linha([x0 + 1, y1 - 1, 0.6], [x0 + 1, y1 - 1, zb], 40)}
      {linha([x1 - 1, y1 - 1, 0.6], [x1 - 1, y1 - 1, zb], 41)}
      {linha([x1 - 1, y0 + 1, 0.6], [x1 - 1, y0 + 1, zb], 42)}
    </g>
  );
}

/* ------------------------------ cena ------------------------------ */

const CAMERA: V3 = [22, 9, 30.5];
const BASE_VISAO: [number, number][] = [
  [-18, -2],
  [46, -2],
  [46, 28],
  [-18, 28],
];
export const VIEWBOX = "-40 -29 82 59";
/** Sacola: maior, para os produtos ficarem separados. */
const SAC = { x0: 32.5, x1: 44.5, y0: 2.4, y1: 10.2, z: 9, h: 4.4 };

/** Item erguido (na mão de alguém); deslizar na esteira não conta. */
const erguido = (i: Estado["itens"][number]) => i.segurando && i.pos[2] > 9.7;

/**
 * No autoatendimento o cliente anda ao longo do balcão (do cesto à sacola),
 * em vez de esticar o braço. A posição é suavizada entre os quadros.
 */
function useCliente(e: Estado, t: number, ativo: boolean) {
  const ref = useRef<{ x: number; t: number } | null>(null);
  if (!ativo) return LUGAR.cliente.auto[0];
  const pego = e.itens.find(erguido);
  const prox = e.itens.find((i) => i.it.rota !== "fica" && i.it.inicio - t >= -0.1 && i.it.inicio - t < 1.1);
  const corr = e.itens.find((i) => i.it.corrige !== undefined && !i.it.corrigeSoLinha && i.it.corrige - t > 0 && i.it.corrige - t < 1.4);
  const r = ref.current;
  let alvo = r?.x ?? LUGAR.cliente.auto[0];
  if (pego) alvo = pego.pos[0] - 1;
  else if (corr) alvo = 26;
  else if (prox) alvo = prox.pos[0] + 1;
  alvo = Math.min(29, Math.max(11, alvo));
  const x = !r || t < r.t || t - r.t > 0.5 ? alvo : r.x + (alvo - r.x) * Math.min(1, (t - r.t) * 3.2);
  ref.current = { x, t };
  return x;
}

/** Celular do fiscal (desenho plano, no canto da cena do caixa com operador). */
function CelularFiscal({ fase }: { fase: Estado["fase"] }) {
  const alerta = fase === "aviso" || fase === "escala";
  const ok = fase === "resolvido" || fase === "registro";
  const [x, y, w, h] = [29.5, -26.5, 9.6, 15.6];
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="1.3" fill="#0b0d10" stroke={alerta ? R : ok ? G : "rgb(255 255 255 / 0.35)"} strokeWidth="0.3" />
      <rect x={x + 0.8} y={y + 1.6} width={w - 1.6} height={h - 3.4} rx="0.4" fill={alerta ? "#3a1316" : ok ? "#0f2a1d" : "#15181d"} />
      <rect x={x + w / 2 - 1.2} y={y + 0.6} width="2.4" height="0.35" rx="0.17" fill="rgb(255 255 255 / 0.3)" />
      {alerta ? (
        <g className="bz-surge">
          <circle cx={x + w / 2} cy={y + 6.2} r="2.3" fill="none" stroke={R} strokeWidth="0.35" />
          <text x={x + w / 2} y={y + 7.25} textAnchor="middle" fontSize="3" fontWeight="700" fill={R}>
            !
          </text>
          <rect x={x + 1.8} y={y + 10} width={w - 3.6} height="0.5" fill="rgb(255 255 255 / 0.6)" />
          <rect x={x + 2.6} y={y + 11.3} width={w - 5.2} height="0.5" fill="rgb(255 255 255 / 0.35)" />
        </g>
      ) : ok ? (
        <path className="bz-surge" d={`M${x + 2.8} ${y + 7.4}l1.6 1.6 3.4-3.6`} fill="none" stroke={G} strokeWidth="0.55" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <g fill="rgb(255 255 255 / 0.18)">
          <rect x={x + 1.8} y={y + 4} width={w - 3.6} height="0.5" />
          <rect x={x + 1.8} y={y + 5.6} width={w - 5} height="0.5" />
          <rect x={x + 1.8} y={y + 7.2} width={w - 4.2} height="0.5" />
        </g>
      )}
      <text x={x + w / 2} y={y + h + 2.2} textAnchor="middle" fontSize="1.55" letterSpacing="0.18" fill={alerta ? R : "rgb(255 255 255 / 0.55)"} fontFamily="var(--bz-mono)">
        FISCAL
      </text>
    </g>
  );
}

export function Cena({ sit, t, modo, id }: { sit: Situacao; t: number; modo: Modo; id: string }) {
  const e = estado(sit, t, modo);
  const op = modo === "operador";
  const alerta = e.fase === "aviso" || e.fase === "escala";
  const certo = e.fase === "certo" || e.fase === "resolvido" || e.fase === "registro";
  const xCliente = useCliente(e, t, !op);

  const [opx, opy] = LUGAR.operador;
  const [clx, cly] = op ? LUGAR.cliente.operador : [xCliente, LUGAR.cliente.auto[1]];
  // quem segura o produto: no caixa com operador, só dentro do alcance de cada um
  const erguidos = e.itens.filter(erguido);
  const alcanca = (x: number, y: number) => erguidos.find((i) => distancia(ombro(x, y), [i.pos[0], i.pos[1], i.pos[2] + 1.2]) <= ALCANCE);
  const maoOp = op ? (alcanca(opx, opy)?.pos ?? null) : null;
  const maoCli = op ? (alcanca(clx, cly)?.pos ?? null) : (erguidos[0]?.pos ?? null);

  const naSacola = e.itens.filter((i) => i.pos[0] > SAC.x0 - 0.5 && i.pos[2] < 11.5 && !i.segurando);
  const noCarrinho = e.itens.filter((i) => i.pos[0] < -5 && i.pos[2] < 9 && !i.segurando);
  const outros = e.itens.filter((i) => !naSacola.includes(i) && !noCarrinho.includes(i));
  const [ax, ay] = p(...CAMERA);

  const telaFundo = alerta ? "#3a1316" : e.pagar && !certo ? "#13222b" : "#0f1a22";
  const { x0, x1, y0, y1, z: zs, h: hs } = SAC;

  return (
    <svg viewBox={VIEWBOX} className="block h-auto w-full" role="img" aria-label={`Simulação: ${sit.nome}`}>
      <defs>
        <radialGradient id={`${id}-luz`} cx="50%" cy="45%" r="60%">
          <stop offset="0" stopColor="#1c2129" />
          <stop offset="1" stopColor="#0c0e11" />
        </radialGradient>
      </defs>
      <rect x="-40" y="-29" width="82" height="59" fill={`url(#${id}-luz)`} />
      {/* piso */}
      <g stroke="rgb(255 255 255 / 0.045)" strokeWidth="0.08">
        {Array.from({ length: 17 }, (_, i) => {
          const x = -22 + i * 4.4;
          const [a, b] = p(x, -8);
          const [c, d] = p(x, 34);
          return <line key={`x${i}`} x1={a} y1={b} x2={c} y2={d} />;
        })}
        {Array.from({ length: 11 }, (_, i) => {
          const y = -8 + i * 4.2;
          const [a, b] = p(-22, y);
          const [c, d] = p(50, y);
          return <line key={`y${i}`} x1={a} y1={b} x2={c} y2={d} />;
        })}
      </g>
      {/* campo de visão da câmera no chão */}
      <polygon points={BASE_VISAO.map(([x, y]) => p(x, y).join(",")).join(" ")} fill={C} fillOpacity="0.035" stroke={C} strokeOpacity="0.35" strokeWidth="0.14" strokeDasharray="1 0.8" />

      {op && <Pessoa x={opx} y={opy} mao={maoOp} cor="#33506a" />}

      {/* balcão do caixa */}
      <Prisma x={0} y={0} w={46} d={12} h={9} tons={["#2b3038", "#1e2228", "#171a1f"]} />
      <polygon points={pts([[0, 11.6, 8.99], [46, 11.6, 8.99], [46, 12, 8.99], [0, 12, 8.99]])} fill={C} opacity="0.25" />
      {op ? (
        /* esteira: as faixas andam em direção ao operador */
        <g>
          <Prisma x={0.6} y={2} z={9} w={13.4} d={8.6} h={0.28} tons={["#15181c", "#101215", "#0d0f12"]} />
          <g stroke="rgb(255 255 255 / 0.09)" strokeWidth="0.12">
            {Array.from({ length: 9 }, (_, k) => {
              const x = 0.8 + ((k * 1.6 + t * 2.2) % 13.2);
              const [a, b] = p(x, 2.2, 9.29);
              const [c, d] = p(x, 10.4, 9.29);
              return <line key={k} x1={a} y1={b} x2={c} y2={d} />;
            })}
          </g>
          <Prisma x={14} y={2} z={9} w={0.5} d={8.6} h={0.6} tons={["#3a414b", "#2a2f36", "#22262c"]} />
        </g>
      ) : (
        /* cesto de apoio */
        <Prisma x={2} y={4.4} w={11} d={7.2} h={0.25} z={9} tons={["#232830", "#1a1e24", "#15181c"]} />
      )}
      {/* leitor: base de vidro e torre */}
      <polygon points={pts([[15, 2, 9.05], [27, 2, 9.05], [27, 10, 9.05], [15, 10, 9.05]])} fill={e.bip ? G : "#0b1520"} fillOpacity={e.bip ? 0.45 : 1} stroke={e.bip ? G : C} strokeOpacity="0.7" strokeWidth="0.16" />
      <line x1={p(16, 6, 9.06)[0]} y1={p(16, 6, 9.06)[1]} x2={p(26, 6, 9.06)[0]} y2={p(26, 6, 9.06)[1]} stroke={e.bip ? G : C} strokeWidth="0.22" opacity="0.9" />
      <Prisma x={15} y={0.2} z={9} w={12} d={1.6} h={4.2} tons={["#262b32", "#11161c", "#14171b"]} />
      <polygon points={pts([[16, 1.81, 10], [26, 1.81, 10], [26, 1.81, 12.6], [16, 1.81, 12.6]])} fill={e.bip ? G : C} opacity={e.bip ? 0.55 : 0.14} />
      {/* tela do autoatendimento (no caixa com operador, só o monitor do PDV) */}
      {!op ? (
        <g>
          <Prisma x={20.4} y={-1.4} z={13.2} w={1.2} d={0.8} h={1.6} tons={["#30363e", "#22262c", "#1a1d22"]} />
          <Prisma x={14.5} y={-1.2} z={14.6} w={13} d={0.6} h={8.4} tons={["#2b3038", "#14171b", "#1a1d22"]} />
          <polygon points={pts([[15.1, -0.59, 15.2], [26.9, -0.59, 15.2], [26.9, -0.59, 22.4], [15.1, -0.59, 22.4]])} fill={certo && e.fase !== "certo" && sit.div !== undefined ? "#0f2a1d" : telaFundo} stroke={alerta ? R : certo && sit.div !== undefined ? G : C} strokeOpacity="0.75" strokeWidth="0.16" />
          {alerta ? (
            <g>
              <circle cx={p(21, -0.59, 19.2)[0]} cy={p(21, -0.59, 19.2)[1]} r="1.6" fill="none" stroke={R} strokeWidth="0.3" />
              <text x={p(21, -0.59, 19.2)[0]} y={p(21, -0.59, 19.2)[1] + 0.75} textAnchor="middle" fontSize="2.2" fontWeight="700" fill={R}>
                !
              </text>
            </g>
          ) : (
            <g stroke="rgb(255 255 255 / 0.35)" strokeWidth="0.3">
              {[21, 19.6, 18.2].map((z, k) => (
                <line key={z} x1={p(16.2, -0.59, z)[0]} y1={p(16.2, -0.59, z)[1]} x2={p(16.2 + 6 - k * 1.2, -0.59, z)[0]} y2={p(16.2 + 6 - k * 1.2, -0.59, z)[1]} />
              ))}
              <polygon points={pts([[21.6, -0.58, 15.9], [26.2, -0.58, 15.9], [26.2, -0.58, 17.3], [21.6, -0.58, 17.3]])} fill={e.pagar ? C : "rgb(95 211 255 / 0.25)"} stroke="none" />
            </g>
          )}
        </g>
      ) : (
        <g>
          <Prisma x={30} y={-1.6} z={9} w={0.8} d={0.8} h={2.6} tons={["#30363e", "#22262c", "#1a1d22"]} />
          <Prisma x={28} y={-2.2} z={11.6} w={5} d={0.6} h={3.6} tons={["#2b3038", "#1d2127", "#1a1d22"]} />
        </g>
      )}

      {/* sacola: fundo, produtos dentro (separados) e frente */}
      <polygon points={pts([[x0, y0, zs], [x1, y0, zs], [x1, y0, zs + hs], [x0, y0, zs + hs]])} fill="#bfc5cc" opacity="0.6" />
      <polygon points={pts([[x0, y0, zs], [x0, y1, zs], [x0, y1, zs + hs], [x0, y0, zs + hs]])} fill="#a9b0b8" opacity="0.6" />
      {naSacola.map((i) => (
        <Produto key={i.it.id} tipo={i.it.tipo} pos={i.pos} n={i.it.n} />
      ))}
      <polygon points={pts([[x0, y1, zs], [x1, y1, zs], [x1, y1, zs + hs], [x0, y1, zs + hs]])} fill="#e7eaee" opacity="0.32" stroke="rgb(255 255 255 / 0.5)" strokeWidth="0.1" />
      <polygon points={pts([[x1, y0, zs], [x1, y1, zs], [x1, y1, zs + hs], [x1, y0, zs + hs]])} fill="#cfd4da" opacity="0.32" stroke="rgb(255 255 255 / 0.5)" strokeWidth="0.1" />
      <path d={`M${p(36, y1, zs + hs).join(" ")}Q${p(38.5, y1, zs + hs + 2.6).join(" ")} ${p(41, y1, zs + hs).join(" ")}`} fill="none" stroke="#d5d9de" strokeWidth="0.28" />

      {/* carrinho com os produtos (só no caixa com operador) */}
      {op && <Carrinho fase="fundo" />}
      {op &&
        noCarrinho.map((i) => (
          <Produto key={i.it.id} tipo={i.it.tipo} pos={i.pos} n={i.it.n} />
        ))}
      {op && <Carrinho fase="frente" />}

      {outros.map((i) => (
        <Produto key={i.it.id} tipo={i.it.tipo} pos={i.pos} n={i.it.n} />
      ))}

      <Pessoa x={clx} y={cly} mao={maoCli} />

      {/* câmera no teto e linhas do campo de visão */}
      <g stroke={C} strokeOpacity="0.22" strokeWidth="0.1">
        {BASE_VISAO.map(([x, y], k) => {
          const [bx, by] = p(x, y);
          return <line key={k} x1={ax} y1={ay} x2={bx} y2={by} />;
        })}
      </g>
      <line x1={ax} y1={ay - 1} x2={ax} y2="-29" stroke="rgb(255 255 255 / 0.3)" strokeWidth="0.25" />
      <Prisma x={CAMERA[0] - 1.2} y={CAMERA[1] - 0.8} z={CAMERA[2]} w={2.4} d={1.6} h={1.3} tons={["#e6e9ed", "#c3c8cf", "#a7adb5"]} />
      <circle cx={ax} cy={ay + 0.55} r="0.55" fill="#0b0d10" stroke={C} strokeWidth="0.15" />
      <circle cx={ax} cy={ay + 0.55} r="0.18" fill={C} className="bz-pisca" />

      {/* alerta indo da câmera para o celular do fiscal */}
      {op && alerta && <line x1={ax + 1.4} y1={ay} x2={29.3} y2={-18.5} stroke={R} strokeWidth="0.2" strokeDasharray="0.8 0.6" className="bz-surge" />}
      {op && <CelularFiscal fase={e.fase} />}

      {/* leitura da IA: colchetes nos produtos */}
      {e.itens
        .filter((i) => i.visto || i.segurando)
        .map((i) => {
          const b = contorno(i.it.tipo, i.pos, i.it.n);
          const cor = i.divergente ? R : i.registrado ? G : C;
          const nomeDiv = sit.id === "dois-um" ? "2 itens, 1 registro" : sit.id === "codigo" ? "Café ≠ cupom" : sit.id === "quantidade" ? "" : "Não registrado";
          const rot = i.divergente && nomeDiv && (sit.id !== "quantidade" || i.it.id === "e") ? nomeDiv : undefined;
          return <Colchete key={i.it.id} {...b} cor={cor} rotulo={rot ?? (i.divergente && sit.id === "quantidade" && i.it.id === "e" ? "5 vistos, 2 no cupom" : undefined)} />;
        })}

      <Rotulo x={CAMERA[0] + 5} y={CAMERA[1] - 4} z={CAMERA[2] + 0.4} texto="CÂMERA" ancora="start" />
      <Rotulo x={21} y={12} z={4.6} texto="LEITOR" />
      <Rotulo x={38.5} y={12} z={4.6} texto="SACOLA" />
      {op ? (
        <>
          <Rotulo x={7} y={12} z={4.6} texto="ESTEIRA" />
          <Rotulo x={-11.3} y={27.5} z={0} texto="CARRINHO" />
          <Rotulo x={clx} y={cly} z={-2.6} texto="CLIENTE" />
        </>
      ) : (
        <>
          <Rotulo x={clx} y={cly} z={-2.6} texto="CLIENTE" />
        </>
      )}
    </svg>
  );
}

/* ------------------------------ relógio ------------------------------ */

/** true quando o aparelho pede pouca animação ou parece fraco. */
export function useLeve() {
  const [leve, setLeve] = useState(false);
  useEffect(() => {
    const nav = navigator as Navigator & { deviceMemory?: number };
    const reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fraco = (nav.hardwareConcurrency ?? 8) <= 2 || (nav.deviceMemory ?? 8) <= 2;
    setLeve(reduz || fraco);
  }, []);
  return leve;
}

function useVisivel<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [vis, setVis] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = new IntersectionObserver(([en]) => setVis(en.isIntersecting), { threshold: 0.25 });
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return [ref, vis] as const;
}

/** Tempo da animação (s), parado quando fora da tela. */
function useTempo(rodando: boolean, chave: string) {
  const [t, setT] = useState(0);
  useEffect(() => setT(0), [chave]);
  useEffect(() => {
    if (!rodando) return;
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
  }, [rodando, chave]);
  return t;
}

/* ------------------------------ ícones ------------------------------ */

const LINHA = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** Código de barras simples. */
const barras = (x: number, y: number, h: number) => [0, 1.6, 2.6, 4.2, 5.2, 6.6].map((dx, k) => <line key={k} x1={x + dx} y1={y} x2={x + dx} y2={y + h} strokeWidth={k % 2 ? 0.9 : 1.4} />);

export function IconeSituacao({ id, className = "" }: { id: string; className?: string }) {
  return (
    <svg viewBox="0 0 40 28" className={className} aria-hidden {...LINHA}>
      {id === "sem-registro" && (
        <>
          <rect x="2" y="7" width="11" height="13" rx="1" />
          {barras(4, 11, 6)}
          <line x1="2.5" y1="20" x2="12.5" y2="8" stroke="#F0444B" strokeWidth="1.8" />
          <path d="M15.5 13.5h6m-2.4-2.6 2.6 2.6-2.6 2.6" />
          <path d="M25 11h12l-1.6 13h-8.8z" />
          <path d="M28.5 11c0-3.4 5-3.4 5 0" />
        </>
      )}
      {id === "dois-um" && (
        <>
          <rect x="4" y="3" width="13" height="11" rx="1" />
          <rect x="21" y="3" width="13" height="11" rx="1" />
          <g>{barras(15.6, 18.5, 7)}</g>
        </>
      )}
      {id === "codigo" && (
        <>
          <rect x="3" y="5" width="15" height="18" rx="1" />
          <path d="M23 7h9.5l4.5 5.5-4.5 5.5H23z" />
          <circle cx="26" cy="12.5" r="1" />
          <path d="M20 21.5c3 2.5 8 2.5 11-1.5m0 0v3m0-3h-3" />
        </>
      )}
      {id === "quantidade" && (
        <>
          {[1, 5.6, 10.2, 14.8, 19.4].map((x) => (
            <rect key={x} x={x} y="10" width="3.4" height="13" rx="0.6" />
          ))}
          <text x="33" y="22.5" textAnchor="middle" fontSize="15" fontWeight="700" fill="currentColor" stroke="none">
            2
          </text>
        </>
      )}
      {id === "carrinho" && (
        <>
          <path d="M3 5h4l3.4 13h18l3.2-10H8.4" />
          <circle cx="12.5" cy="22.5" r="1.8" />
          <circle cx="26" cy="22.5" r="1.8" />
          <rect x="16" y="9" width="6.5" height="6" rx="0.6" fill="currentColor" />
        </>
      )}
    </svg>
  );
}

/** Ícones dos dois tipos de caixa. */
export function IconeCaixa({ modo, className = "" }: { modo: Modo; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden {...LINHA}>
      {modo === "auto" ? (
        <>
          <rect x="5" y="2.5" width="14" height="10" rx="1" />
          <path d="M8.5 9.5h4M8.5 6.5h7" />
          <path d="M3 16h18v5H3zM9 16v-3.5h6V16" />
        </>
      ) : (
        <>
          <circle cx="12" cy="5.5" r="2.6" />
          <path d="M6.5 14c0-3 2.5-5 5.5-5s5.5 2 5.5 5" />
          <path d="M2.5 14.5h19v6h-19z" />
          <path d="M6 17.5h5" />
        </>
      )}
    </svg>
  );
}

/* ------------------------------ tela: situações em dois blocos ------------------------------ */

const PORID = Object.fromEntries(SITUACOES.map((s) => [s.id, s])) as Record<string, Situacao>;
/** Segundos (tempo real) de cada situação, e a pausa no fim antes da próxima. */
const DURACAO = 7;
const PAUSA = 0.6;

type Bloco = { modo: Modo; titulo: string; frase: string; ids: string[] };
const BLOCOS: Bloco[] = [
  { modo: "auto", titulo: "No autoatendimento", frase: "O cliente corrige na tela. Se não corrigir, o fiscal é chamado.", ids: ["sem-registro", "dois-um", "codigo"] },
  { modo: "operador", titulo: "No caixa com operador", frase: "O alerta vai para o celular do fiscal, que ajuda a corrigir.", ids: ["sem-registro", "quantidade", "carrinho"] },
];

const MOMENTOS = ["O que aconteceu", "O sistema avisa", "Resolvido"];
const momento = (f: Estado["fase"]) => (f === "aviso" || f === "escala" ? 1 : f === "resolvido" || f === "registro" ? 2 : 0);

function fraseDoMomento(sit: Situacao, f: Estado["fase"], modo: Modo) {
  const m = momento(f);
  if (m === 0) return sit.frase;
  if (m === 1) return modo === "auto" && f !== "escala" ? "A tela avisa o cliente." : "O celular do fiscal recebe o alerta.";
  return sit.id === "quantidade" ? "Corrigido: 5 leites no cupom." : "Corrigido: o item entra no cupom.";
}

function Quadro({ titulo, valor, cor }: { titulo: string; valor: string; cor: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 border px-[clamp(0.55rem,1vw,0.8rem)] py-[clamp(0.3rem,0.8vh,0.5rem)] transition-colors duration-300" style={{ borderColor: cor === "#fff" ? "rgb(255 255 255 / 0.14)" : cor }}>
      <span className="bz-mono text-[clamp(0.58rem,min(0.8vw,1.3vh),0.72rem)] uppercase leading-tight tracking-[0.1em] text-white/60">{titulo}</span>
      <span className="bz-num text-[clamp(1.25rem,min(2vw,3.2vh),1.9rem)] font-semibold leading-none transition-colors duration-300" style={{ color: cor }}>
        {valor}
      </span>
    </div>
  );
}

function BlocoSituacoes({ bloco, leve, n }: { bloco: Bloco; leve: boolean; n: number }) {
  const [ref, vis] = useVisivel<HTMLDivElement>();
  const [atual, setAtual] = useState(0);
  const [volta, setVolta] = useState(0);
  const sit = PORID[bloco.ids[atual]];
  const t = useTempo(vis && !leve, `${atual}-${volta}`);

  useEffect(() => {
    if (t > DURACAO + PAUSA) setAtual((a) => (a + 1) % bloco.ids.length);
  }, [t, bloco.ids.length]);

  // em aparelho fraco: quadro parado no momento do aviso
  const tt = leve ? (sit.aviso ?? sit.div ?? 0) + 0.4 : Math.min(t * (sit.dur / DURACAO), sit.dur);
  const e = estado(sit, tt, bloco.modo);
  const m = momento(e.fase);
  const diferente = e.fase === "diferenca" || m === 1;
  const igual = m === 2;
  const cor = diferente ? R : igual ? G : "#fff";
  const corMomento = [e.fase === "diferenca" ? R : C, R, G];

  return (
    <div ref={ref} className="grid content-start gap-[clamp(0.5rem,1.1vh,0.8rem)] border border-white/10 bg-white/[0.015] p-[clamp(0.7rem,1.4vh,1.1rem)]">
      <div>
        <h3 className="flex items-center gap-2.5 text-[clamp(1.25rem,min(1.9vw,3.2vh),1.9rem)] font-semibold leading-tight text-white">
          <IconeCaixa modo={bloco.modo} className="h-[1.3em] w-[1.3em] shrink-0 text-[#5FD3FF]" />
          {bloco.titulo}
        </h3>
        <p className="mt-1 text-[clamp(0.88rem,min(1.1vw,1.85vh),1.1rem)] leading-snug text-white/70">{bloco.frase}</p>
      </div>

      <div className="grid grid-cols-3 gap-[clamp(0.35rem,0.8vw,0.6rem)]" role="tablist" aria-label={`Situações ${bloco.titulo.toLowerCase()}`}>
        {bloco.ids.map((id, i) => {
          const ativo = i === atual;
          const largura = ativo ? (leve ? 100 : Math.min(100, (t / DURACAO) * 100)) : 0;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={ativo}
              onClick={() => {
                setAtual(i);
                setVolta((v) => v + 1);
              }}
              className={`group min-w-0 text-left transition-colors duration-300 ${ativo ? "text-[#5FD3FF]" : "text-white/35 hover:text-white/65"}`}
            >
              <span className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-2">
                <IconeSituacao id={id} className="h-[clamp(1.45rem,3vh,2.1rem)] w-auto shrink-0" />
                <span className="text-[clamp(0.72rem,min(0.85vw,1.5vh),0.92rem)] font-medium leading-tight">{PORID[id].nome}</span>
              </span>
              <span className="mt-1.5 block h-[3px] bg-white/10">
                <span className="block h-full bg-[#5FD3FF]" style={{ width: `${largura}%` }} />
              </span>
            </button>
          );
        })}
      </div>

      <p className="min-h-[1.4em] text-[clamp(0.98rem,min(1.25vw,2.15vh),1.25rem)] leading-snug text-white" aria-live="polite">
        <span key={`${sit.id}-${m}-${e.fase === "escala"}`} className="bz-surge block">
          {fraseDoMomento(sit, e.fase, bloco.modo)}
        </span>
      </p>

      <div className={`bz-sit-cena relative mx-auto w-full border border-white/10`}>
        <Cena sit={sit} t={tt} modo={bloco.modo} id={`sit${n}`} />
        <ol className="bz-mono pointer-events-none absolute inset-x-0 bottom-0 grid grid-cols-3 gap-1 bg-gradient-to-t from-[#0c0e11] via-[#0c0e11]/85 to-transparent px-2 pb-1.5 pt-4 text-[clamp(0.55rem,min(0.75vw,1.2vh),0.7rem)] uppercase leading-tight tracking-[0.08em]">
          {MOMENTOS.map((nome, k) => (
            <li key={nome} className="flex items-start gap-1 border-t-2 pt-1 transition-colors duration-300" style={{ borderColor: k === m ? corMomento[k] : "rgb(255 255 255 / 0.14)", color: k === m ? corMomento[k] : "rgb(255 255 255 / 0.4)" }}>
              <span className="bz-num">{k + 1}</span>
              {nome}
            </li>
          ))}
        </ol>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <Quadro titulo="A câmera viu" valor={sit.porNome ? e.viuNome : String(e.viu)} cor={cor} />
        <Quadro titulo="O cupom registrou" valor={sit.porNome ? e.cupomNome : String(e.cupom)} cor={cor} />
      </div>
    </div>
  );
}

export function Situacoes() {
  const leve = useLeve();
  return (
    <div className="grid gap-[clamp(0.8rem,1.6vw,1.4rem)] lg:grid-cols-2">
      {BLOCOS.map((b, i) => (
        <BlocoSituacoes key={b.modo} bloco={b} leve={leve} n={i} />
      ))}
    </div>
  );
}
