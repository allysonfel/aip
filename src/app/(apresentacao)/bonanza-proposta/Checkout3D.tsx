"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { estado, p, passoBase, PRODUTO, pts, SITUACOES, type Estado, type Modo, type Situacao, type Tipo, type V3 } from "./cena";

/*
 * Cena isométrica de um checkout (SVG leve, sem bibliotecas): caixa de
 * autoatendimento, câmera no teto, leitor, sacola, carrinho e uma pessoa sem
 * rosto. Ao lado, os contadores "A câmera viu" e "O cupom registrou" e o cupom.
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

/** Pessoa estilizada, sem rosto. */
function Pessoa({ x, y, mao, cor = "#3b4452" }: { x: number; y: number; mao: V3 | null; cor?: string }) {
  const [cx, cy] = p(x, y, 0);
  const [, topo] = p(x, y, 15.2);
  const [, quadril] = p(x, y, 8.6);
  const [, cabeca] = p(x, y, 17.1);
  const ombroD = p(x + 1.4, y - 0.5, 14.4);
  const ombroE = p(x - 1.4, y + 0.5, 14.4);
  const repouso = p(x + 1.8, y - 0.4, 9.2);
  const repousoE = p(x - 1.9, y + 0.5, 9.2);
  const alvo = mao ? p(mao[0], mao[1], mao[2] + 1.2) : repouso;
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

export function Cena({ sit, t, modo, id }: { sit: Situacao; t: number; modo: Modo; id: string }) {
  const e = estado(sit, t);
  const op = modo === "operador";
  const alerta = e.fase === "diferenca" || e.fase === "aviso" || e.fase === "escala";
  const certo = e.fase === "certo" || e.fase === "resolvido" || e.fase === "registro";

  const naSacola = e.itens.filter((i) => i.pos[0] > 32 && i.pos[2] < 11.5 && !i.segurando);
  const noCarrinho = e.itens.filter((i) => i.pos[0] < -5 && i.pos[2] < 9 && !i.segurando);
  const outros = e.itens.filter((i) => !naSacola.includes(i) && !noCarrinho.includes(i));
  const [ax, ay] = p(...CAMERA);

  const telaFundo = !op && alerta && (e.fase === "aviso" || e.fase === "escala") ? "#3a1316" : e.pagar && !certo ? "#13222b" : "#0f1a22";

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

      {op && <Pessoa x={21} y={-6.5} mao={e.mao} cor="#33506a" />}

      {/* balcão do caixa */}
      <Prisma x={0} y={0} w={44} d={12} h={9} tons={["#2b3038", "#1e2228", "#171a1f"]} />
      <polygon points={pts([[0, 11.6, 8.99], [44, 11.6, 8.99], [44, 12, 8.99], [0, 12, 8.99]])} fill={C} opacity="0.25" />
      {/* cesto de apoio */}
      <Prisma x={2} y={2.5} w={9} d={7} h={0.25} z={9} tons={["#232830", "#1a1e24", "#15181c"]} />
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
          <polygon points={pts([[15.1, -0.59, 15.2], [26.9, -0.59, 15.2], [26.9, -0.59, 22.4], [15.1, -0.59, 22.4]])} fill={telaFundo} stroke={!op && (e.fase === "aviso" || e.fase === "escala") ? R : C} strokeOpacity="0.65" strokeWidth="0.14" />
          {e.fase === "aviso" || e.fase === "escala" ? (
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

      {/* sacola: fundo, produtos dentro e frente */}
      <polygon points={pts([[34, 3.6, 9], [40, 3.6, 9], [40, 3.6, 13.4], [34, 3.6, 13.4]])} fill="#bfc5cc" opacity="0.7" />
      <polygon points={pts([[34, 3.6, 9], [34, 8.6, 9], [34, 8.6, 13.4], [34, 3.6, 13.4]])} fill="#a9b0b8" opacity="0.7" />
      {naSacola.map((i) => (
        <Produto key={i.it.id} tipo={i.it.tipo} pos={i.pos} n={i.it.n} />
      ))}
      <polygon points={pts([[34, 8.6, 9], [40, 8.6, 9], [40, 8.6, 13.4], [34, 8.6, 13.4]])} fill="#e7eaee" opacity="0.5" stroke="rgb(255 255 255 / 0.5)" strokeWidth="0.1" />
      <polygon points={pts([[40, 3.6, 9], [40, 8.6, 9], [40, 8.6, 13.4], [40, 3.6, 13.4]])} fill="#cfd4da" opacity="0.5" stroke="rgb(255 255 255 / 0.5)" strokeWidth="0.1" />
      <path d={`M${p(35.6, 8.6, 13.4).join(" ")}Q${p(37, 8.6, 15.8).join(" ")} ${p(38.4, 8.6, 13.4).join(" ")}`} fill="none" stroke="#d5d9de" strokeWidth="0.28" />

      {/* carrinho com os produtos */}
      <Carrinho fase="fundo" />
      {noCarrinho.map((i) => (
        <Produto key={i.it.id} tipo={i.it.tipo} pos={i.pos} n={i.it.n} />
      ))}
      <Carrinho fase="frente" />

      {outros.map((i) => (
        <Produto key={i.it.id} tipo={i.it.tipo} pos={i.pos} n={i.it.n} />
      ))}

      {!op && <Pessoa x={20.5} y={20.5} mao={e.mao} />}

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
      <Rotulo x={37} y={12} z={4.6} texto="SACOLA" />
      <Rotulo x={-11.3} y={27.5} z={0} texto="CARRINHO" />
      {op ? <Rotulo x={25} y={-8} z={15} texto="OPERADOR(A)" ancora="start" /> : <Rotulo x={20.5} y={20.5} z={-2.6} texto="CLIENTE" />}
    </svg>
  );
}

/* ------------------------------ painel lateral ------------------------------ */

function Contador({ titulo, valor, cor }: { titulo: string; valor: string; cor: string }) {
  return (
    <div className="border p-[clamp(0.6rem,1.4vh,1rem)] transition-colors duration-300" style={{ borderColor: cor === "#fff" ? "rgb(255 255 255 / 0.14)" : cor }}>
      <p className="bz-mono text-[clamp(0.62rem,1.15vh,0.75rem)] uppercase tracking-[0.14em] text-white/55">{titulo}</p>
      <p className="bz-num mt-1 text-[clamp(2rem,5.4vh,3.4rem)] font-semibold leading-none transition-colors duration-300" style={{ color: cor }}>
        {valor}
      </p>
    </div>
  );
}

function Celular({ sit, escala }: { sit: Situacao; escala: boolean }) {
  const cor = sit.produtoAlerta.startsWith("Leite") ? "#dde2e8" : sit.produtoAlerta.startsWith("Café") ? "#61412b" : "#653a96";
  return (
    <div className="bz-surge rounded-[0.7rem] border border-white/20 bg-[#0b0d10] p-1.5">
      <div className="flex gap-3 rounded-[0.45rem] bg-[#15181d] p-2.5">
        <div className="w-[5.2rem] shrink-0">
          <svg viewBox="0 0 64 44" className="block w-full border border-white/10 bg-[#0e1116]" aria-hidden>
            <rect x="6" y="28" width="52" height="12" fill="#1e2228" />
            <rect x="22" y="26" width="18" height="3" fill="#0b1520" stroke={C} strokeWidth="0.5" />
            <rect x="26" y="12" width="10" height="11" fill={cor} />
            <path d="M23 15V9h6M33 9h6v6M39 20v6h-6M29 26h-6v-6" fill="none" stroke={R} strokeWidth="1" />
          </svg>
          <p className="bz-mono mt-1 text-[0.5rem] uppercase leading-tight tracking-[0.1em] text-white/40">Imagem do momento</p>
        </div>
        <div className="min-w-0">
          <p className="bz-mono flex items-center gap-1.5 text-[0.58rem] uppercase tracking-[0.14em] text-white/55">
            <span className="h-1.5 w-1.5 animate-pulse bg-[#F0444B]" /> Celular do fiscal
          </p>
          <p className="mt-1 text-[0.92rem] font-semibold leading-tight text-white">Caixa 3 · {sit.produtoAlerta}</p>
          <p className="mt-0.5 text-[0.78rem] leading-snug text-white/65">{escala ? "O cliente não conferiu. Vá até o caixa." : sit.diferenca}</p>
        </div>
      </div>
    </div>
  );
}

function Evento({ sit, e, modo }: { sit: Situacao; e: Estado; modo: Modo }) {
  const op = modo === "operador";
  const peloFiscal = op || sit.escala !== undefined;
  const resultado = sit.div === undefined ? "Compra conferida" : peloFiscal ? "Corrigido com o fiscal" : "Corrigido pelo cliente";
  let corpo: ReactNode;
  if (e.fase === "conferindo")
    corpo = (
      <Linha cor={C} titulo="Conferindo cada produto">
        {e.pagar ? "O cliente tocou em Pagar." : "A câmera acompanha o que passa pelo caixa."}
      </Linha>
    );
  else if (e.fase === "certo")
    corpo = (
      <Linha cor={G} titulo="Tudo certo">
        Ninguém foi interrompido.
      </Linha>
    );
  else if (e.fase === "diferenca")
    corpo = (
      <Linha cor={R} titulo="Diferença encontrada">
        {sit.diferenca}
      </Linha>
    );
  else if ((e.fase === "aviso" && op) || e.fase === "escala") corpo = <Celular sit={sit} escala={e.fase === "escala" && !op} />;
  else if (e.fase === "aviso")
    corpo = (
      <div className="bz-surge border border-[#F0444B]/60 bg-[#F0444B]/[0.07] p-3">
        <p className="bz-mono text-[0.62rem] uppercase tracking-[0.14em] text-[#F0444B]">Na tela do caixa</p>
        <p className="mt-1 text-[clamp(0.9rem,1.7vh,1.05rem)] leading-snug text-white">{sit.telaCaixa}</p>
      </div>
    );
  else if (e.fase === "resolvido")
    corpo = (
      <Linha cor={G} titulo={resultado}>
        A compra segue normalmente.
      </Linha>
    );
  else
    corpo = (
      <div className="bz-surge border border-white/14 bg-white/[0.03] p-3">
        <p className="bz-mono text-[0.62rem] uppercase tracking-[0.14em] text-white/50">Registrado no painel</p>
        <p className="mt-1 text-[clamp(0.85rem,1.6vh,1rem)] text-white">
          {HORA} · Caixa 3 · <span style={{ color: G }}>{resultado}</span>
        </p>
      </div>
    );
  return <div className="min-h-[7rem]">{corpo}</div>;
}

function Linha({ cor, titulo, children }: { cor: string; titulo: string; children: ReactNode }) {
  return (
    <div className="bz-surge border-l-2 py-1 pl-3" style={{ borderColor: cor }}>
      <p className="text-[clamp(0.95rem,1.8vh,1.1rem)] font-semibold" style={{ color: cor }}>
        {titulo}
      </p>
      <p className="mt-0.5 text-[clamp(0.85rem,1.6vh,1rem)] leading-snug text-white/75">{children}</p>
    </div>
  );
}

const real = (n: number) => `R$ ${Math.round(n)}`;

function Cupom({ e }: { e: Estado }) {
  const total = e.linhas.reduce((s, l) => s + l.qtd * l.preco, 0);
  return (
    <div className="border border-white/12 bg-[#0e1014]">
      <p className="bz-mono flex justify-between border-b border-white/10 px-3 py-1.5 text-[0.62rem] uppercase tracking-[0.14em] text-white/50">
        <span>Cupom · Caixa 3</span>
        <span>{HORA}</span>
      </p>
      <ul className="min-h-[4.6rem] px-3 py-1.5 text-[clamp(0.8rem,1.5vh,0.95rem)]">
        {e.linhas.length === 0 && <li className="py-0.5 text-white/35">Aguardando o primeiro produto</li>}
        {e.linhas.map((l, k) => (
          <li key={k} className="bz-surge flex justify-between gap-3 py-0.5" style={{ color: l.estado === "errado" ? R : l.estado === "corrigido" ? G : "rgb(255 255 255 / 0.85)" }}>
            <span>
              {l.qtd > 1 ? `${l.qtd}× ` : ""}
              {l.nome}
            </span>
            <span className="bz-num">{real(l.qtd * l.preco)}</span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between border-t border-white/10 px-3 py-1.5 text-[clamp(0.8rem,1.5vh,0.95rem)] font-semibold text-white">
        <span>Total</span>
        <span className="bz-num">{real(total)}</span>
      </p>
    </div>
  );
}

export function Painel({ sit, t, modo }: { sit: Situacao; t: number; modo: Modo }) {
  const e = estado(sit, t);
  const diferente = e.fase === "diferenca" || e.fase === "aviso" || e.fase === "escala";
  const igual = e.fase === "certo" || e.fase === "resolvido" || e.fase === "registro";
  const corCupom = diferente ? R : igual ? G : "#fff";
  const corViu = igual ? G : diferente ? C : "#fff";
  return (
    <div className="grid gap-[clamp(0.6rem,1.4vh,1rem)]">
      <div className="grid grid-cols-2 gap-2">
        <Contador titulo="A câmera viu" valor={sit.porNome ? e.viuNome : String(e.viu)} cor={corViu} />
        <Contador titulo="O cupom registrou" valor={sit.porNome ? e.cupomNome : String(e.cupom)} cor={corCupom} />
      </div>
      <Cupom e={e} />
      <Evento sit={sit} e={e} modo={modo} />
    </div>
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
    const o = new IntersectionObserver(([en]) => setVis(en.isIntersecting), { threshold: 0.2 });
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return [ref, vis] as const;
}

/** Tempo da animação (s), parado quando fora da tela ou pausado. */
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
  return [t, setT] as const;
}

/* ------------------------------ tela 4: animação base ------------------------------ */

export const PASSOS = ["A câmera acompanha cada produto.", "A IA compara o que viu com o que entrou no cupom.", "Se algo não bate, o sistema avisa na hora.", "A equipe resolve e tudo fica registrado no painel."];
const BASE = SITUACOES[1];
const QUADROS_BASE = [3.2, 5.4, 6.2, 8.6];

export function AnimacaoBase() {
  const leve = useLeve();
  const [ref, vis] = useVisivel<HTMLDivElement>();
  const [volta, setVolta] = useState(0);
  const [t] = useTempo(vis && !leve, `base-${volta}`);
  useEffect(() => {
    if (t > BASE.dur + 1.2) setVolta((v) => v + 1);
  }, [t]);
  const tt = Math.min(t, BASE.dur);
  const passo = passoBase(tt);

  if (leve)
    return (
      <div ref={ref} className="grid gap-4 sm:grid-cols-2">
        {QUADROS_BASE.map((q, i) => (
          <figure key={i} className="border border-white/10 bg-[#0e1014]">
            <Cena sit={BASE} t={q} modo="auto" id={`bq${i}`} />
            <figcaption className="flex gap-3 border-t border-white/10 p-3 text-[clamp(0.9rem,1.7vh,1.05rem)] text-white/85">
              <span className="bz-num text-[#5FD3FF]">{i + 1}</span>
              {PASSOS[i]}
            </figcaption>
          </figure>
        ))}
      </div>
    );

  return (
    <div ref={ref} className="grid items-start gap-[clamp(0.9rem,2vw,1.75rem)] lg:grid-cols-[minmax(0,1fr)_clamp(17rem,25vw,24rem)]">
      <div className="w-full border border-white/10 lg:ml-auto lg:max-w-[calc((100svh-17rem)*1.39)]">
        <Cena sit={BASE} t={tt} modo="auto" id="base" />
      </div>
      <div className="grid gap-[clamp(0.7rem,1.6vh,1.1rem)]">
        <ol className="grid grid-cols-4 gap-1.5" aria-label="Passos">
          {PASSOS.map((x, i) => (
            <li key={i} className="min-w-0">
              <div className="h-[3px] bg-white/10">
                <div className="h-full bg-[#5FD3FF] transition-[width] duration-300" style={{ width: i < passo ? "100%" : i === passo ? "60%" : "0%" }} />
              </div>
              <p className={`bz-mono mt-1.5 text-[0.62rem] uppercase tracking-[0.12em] transition-colors ${i === passo ? "text-[#5FD3FF]" : "text-white/35"}`}>Passo {i + 1}</p>
            </li>
          ))}
        </ol>
        <p key={passo} className="bz-surge min-h-[2.5em] text-[clamp(1.1rem,2.5vh,1.5rem)] font-medium leading-tight text-white" aria-live="polite">
          {PASSOS[passo]}
        </p>
        <Painel sit={BASE} t={tt} modo="auto" />
      </div>
    </div>
  );
}

/* ------------------------------ tela 5: situações ------------------------------ */

export function Situacoes({ rodape, nota }: { rodape?: ReactNode; nota?: ReactNode }) {
  const leve = useLeve();
  const [ref, vis] = useVisivel<HTMLDivElement>();
  const [atual, setAtual] = useState(0);
  const [modo, setModo] = useState<Modo>("auto");
  const [pausado, setPausado] = useState(false);
  const [volta, setVolta] = useState(0);
  const sit = SITUACOES[atual];
  const [t, setT] = useTempo(vis && !pausado && !leve, `${atual}-${modo}-${volta}`);

  useEffect(() => {
    if (t > sit.dur + 1.0) {
      setAtual((a) => (a + 1) % SITUACOES.length);
    }
  }, [t, sit.dur]);

  const tt = Math.min(t, sit.dur);

  if (leve)
    return (
      <div>
        <SituacoesParadas modo={modo} setModo={setModo} />
        {rodape}
        {nota}
      </div>
    );

  return (
    <div ref={ref} className="grid gap-[clamp(0.7rem,1.6vh,1.1rem)]">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="grid flex-1 grid-cols-2 gap-1.5 sm:grid-cols-3 xl:flex xl:flex-wrap" role="tablist" aria-label="Situações">
          {SITUACOES.map((s, i) => (
            <button key={s.id} type="button" role="tab" aria-selected={i === atual} onClick={() => { setAtual(i); setVolta((v) => v + 1); setPausado(false); }} className={`bz-botao-sit ${i === atual ? "ativo" : ""}`}>
              <span className="bz-num text-[0.7rem] opacity-60">{i + 1}</span> {s.nome}
            </button>
          ))}
        </div>
        <div className="flex gap-1.5">
          <button type="button" className="bz-botao-ctl" onClick={() => setPausado((v) => !v)}>
            {pausado ? "▶ Continuar" : "❚❚ Pausar"}
          </button>
          <button type="button" className="bz-botao-ctl" onClick={() => { setT(0); setVolta((v) => v + 1); setPausado(false); }}>
            ↺ Repetir
          </button>
        </div>
      </div>
      <div className="grid items-start gap-[clamp(0.9rem,2vw,1.75rem)] lg:grid-cols-[minmax(0,1fr)_clamp(17rem,25vw,24rem)]">
        <div className="w-full lg:ml-auto lg:max-w-[calc((100svh-24rem)*1.39)] 2xl:max-w-[calc((100svh-29rem)*1.39)]">
          <div className="relative border border-white/10">
            <Cena sit={sit} t={tt} modo={modo} id="sit" />
            <p className="bz-mono absolute left-3 top-3 max-w-[62%] text-[clamp(0.6rem,1.15vh,0.75rem)] uppercase leading-snug tracking-[0.12em] text-white/60">{sit.frase}</p>
            <div className="absolute inset-x-0 bottom-0 h-[2px] bg-white/10">
              <div className="h-full bg-[#5FD3FF]" style={{ width: `${(tt / sit.dur) * 100}%` }} />
            </div>
          </div>
          {rodape}
          {nota}
        </div>
        <div className="grid gap-[clamp(0.6rem,1.4vh,1rem)]">
          <SeletorModo modo={modo} setModo={setModo} />
          <Painel sit={sit} t={tt} modo={modo} />
        </div>
      </div>
    </div>
  );
}

function SeletorModo({ modo, setModo }: { modo: Modo; setModo: (m: Modo) => void }) {
  return (
    <div className="inline-flex border border-white/15 p-0.5" role="radiogroup" aria-label="Tipo de caixa">
      {(["auto", "operador"] as Modo[]).map((m) => (
        <button key={m} type="button" role="radio" aria-checked={modo === m} onClick={() => setModo(m)} className={`px-2.5 py-1.5 text-[clamp(0.75rem,1.35vh,0.88rem)] transition-colors ${modo === m ? "bg-[#5FD3FF] font-semibold text-[#0b0d10]" : "text-white/70 hover:text-white"}`}>
          {m === "auto" ? "Autoatendimento" : "Caixa com operador"}
        </button>
      ))}
    </div>
  );
}

/** Versão parada: as mesmas situações em imagens da cena, com os mesmos textos. */
function SituacoesParadas({ modo, setModo }: { modo: Modo; setModo: (m: Modo) => void }) {
  return (
    <div className="grid gap-4">
      <SeletorModo modo={modo} setModo={setModo} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {SITUACOES.map((s, i) => {
          const tq = s.div === undefined ? s.dur - 0.5 : (s.aviso ?? s.div) + 0.3;
          const e = estado(s, tq);
          const peloFiscal = modo === "operador" || s.escala !== undefined;
          return (
            <figure key={s.id} className="border border-white/10 bg-[#0e1014]">
              <Cena sit={s} t={tq} modo={modo} id={`sp${i}`} />
              <figcaption className="grid gap-1.5 border-t border-white/10 p-3 text-[0.92rem] leading-snug">
                <p className="font-semibold text-white">
                  {i + 1}. {s.nome}
                </p>
                <p className="text-white/70">{s.frase}</p>
                <p className="bz-mono text-[0.72rem] uppercase tracking-[0.12em]">
                  <span className="text-white/50">Câmera viu </span>
                  <span style={{ color: s.div === undefined ? G : C }}>{s.porNome ? e.viuNome : e.viu}</span>
                  <span className="text-white/50"> · Cupom </span>
                  <span style={{ color: s.div === undefined ? G : R }}>{s.porNome ? e.cupomNome : e.cupom}</span>
                </p>
                {s.div !== undefined && (
                  <p className="text-white/70">
                    {modo === "auto" ? `Tela do caixa: “${s.telaCaixa}”` : "O alerta vai direto para o celular do fiscal."} {modo === "operador" ? "O fiscal vai até o caixa e ajuda a corrigir." : peloFiscal ? "O cliente não corrigiu: o fiscal recebe o alerta no celular e ajuda a corrigir." : "O cliente corrige e a compra segue."}
                  </p>
                )}
              </figcaption>
            </figure>
          );
        })}
      </div>
    </div>
  );
}


