"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { d, reduzido, useAtivo } from "../_compartilhado/slide";
import { p, pts, type V3 } from "./cena";
import { C, Colchete, contorno, G, Prisma, Produto, R, type Tons } from "./Checkout3D";
import { Milhoes, Valor } from "./numeros";

/*
 * Telas da meta (o coração da proposta): de onde vem o R$ 1 milhão, como
 * chegar lá, a previsão mês a mês e o que isso significa no dia a dia.
 * Todos os números saem das mesmas contas das outras telas:
 * 12,5 − 7,7 − 3,1 = 1,7 milhão no checkout; 60% = R$ 1 milhão; 75% = R$ 1,25 milhão.
 */

/* ------------------------------ A · cascata ------------------------------ */

const TOPO = 12.5;
const CASCATA = [
  { de: 0, ate: 12.5, sinal: "", valor: "R$ 12,5 milhões", texto: "perda total estimada por ano (1,86% do faturamento de R$ 673 milhões)", tipo: "total" },
  { de: 4.8, ate: 12.5, sinal: "−", valor: "R$ 7,7 milhões", texto: "vencidos e avariados, que este sistema não ataca", tipo: "menos" },
  { de: 1.7, ate: 4.8, sinal: "−", valor: "R$ 3,1 milhões", texto: "outras perdas, fora do checkout", tipo: "menos" },
  { de: 0, ate: 1.7, sinal: "=", valor: "R$ 1,7 milhão", texto: "perda estimada no checkout", tipo: "checkout" },
] as const;

/** Onde a linha tracejada liga uma barra à de baixo (em R$ milhões). */
const LIGA = [12.5, 4.8, 1.7];

export function Cascata() {
  return (
    <div className="bz-cascata">
      <ol>
        {CASCATA.map((c, i) => {
          const esq = (c.de / TOPO) * 100;
          const larg = ((c.ate - c.de) / TOPO) * 100;
          const checkout = c.tipo === "checkout";
          const menos = c.tipo === "menos";
          return (
            <li key={c.valor} className="bz-cascata-linha">
              <div className="ap-in min-w-0" style={d(250 + i * 450)}>
                <p className={`bz-num font-semibold leading-none ${checkout ? "text-[clamp(1.15rem,min(2.2vw,3.9vh),2.4rem)] text-[#ff8a8f]" : "text-[clamp(1.05rem,min(1.75vw,3.1vh),1.9rem)] text-white"}`}>
                  {c.sinal && <span className="mr-[0.3em] text-white/45">{c.sinal}</span>}
                  {c.valor}
                </p>
                <p className={`mt-1 leading-snug ${checkout ? "text-white" : "text-white/60"} text-[clamp(0.72rem,min(1vw,1.85vh),1.02rem)]`}>{c.texto}</p>
              </div>
              <div className="relative self-stretch">
                {i > 0 && <span aria-hidden className="ap-in bz-cascata-liga" style={d(250 + i * 450, { left: `${(LIGA[i - 1] / TOPO) * 100}%` })} />}
                <div
                  className={`bz-barra-x absolute top-1/2 h-[var(--bh)] -translate-y-1/2 ${menos ? "border border-dashed border-white/30 bg-white/[0.04]" : checkout ? "bg-[#F0444B]" : "bg-white/25"}`}
                  style={d(300 + i * 450, { left: `${esq}%`, width: `${larg}%`, transformOrigin: menos ? "right center" : "left center" })}
                >
                  {checkout && (
                    <span className="bz-barra-x absolute inset-y-0 left-0 w-[60%] bg-[#5FD3FF]" style={d(1950)}>
                      <span className="bz-mono absolute left-0 top-full mt-1 whitespace-nowrap text-[clamp(0.62rem,1.2vh,0.78rem)] font-semibold text-[#5FD3FF]">60%</span>
                    </span>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function ResultadoMeta() {
  return (
    <div className="grid items-end gap-x-[clamp(1.5rem,4vw,4rem)] gap-y-5 lg:grid-cols-[auto_1fr]">
      <div className="ap-in" style={d(2100)}>
        <p className="bz-mono text-[clamp(0.7rem,1.35vh,0.9rem)] uppercase tracking-[0.16em] text-[#5FD3FF]">60% disso =</p>
        <p className="bz-num bz-gigante mt-1 text-[#5FD3FF] sm:whitespace-nowrap">
          <Milhoes ate={1} atraso={2200} />
        </p>
        <p className="mt-2 text-[clamp(1rem,min(1.5vw,2.6vh),1.5rem)] text-white">que deixa de ser perdido</p>
      </div>
      <p className="ap-in border-l-2 border-[#5FD3FF] bg-[#5FD3FF]/[0.05] p-[clamp(0.9rem,2.4vh,1.5rem)] text-[clamp(1.05rem,min(1.6vw,2.8vh),1.65rem)] font-medium leading-snug text-white lg:mb-2 lg:max-w-[30ch] lg:justify-self-end" style={d(2500)}>
        Vamos atuar na perda do checkout, com a meta de eliminar pelo menos 60% dela: R$ 1 milhão por ano que deixa de ser perdido.
      </p>
    </div>
  );
}

/* ------------------------------ B · três passos ------------------------------ */

const GRAFITE: Tons = ["#2a3038", "#20252c", "#191d22"];
const BALCAO: Tons = ["#343b45", "#262c34", "#1e232a"];

function IconeVer() {
  const alvo = contorno("leite", [8, 4, 1]);
  const cam = p(1, -1, 13);
  return (
    <svg viewBox="-9 -15.5 25 27.5" className="h-full w-full" aria-hidden>
      <Prisma x={0} y={0} w={15} d={8} h={1} tons={BALCAO} />
      <g stroke={C} strokeWidth="0.12" strokeDasharray="0.5 0.5" opacity="0.6">
        <line x1={cam[0]} y1={cam[1]} x2={alvo.x0} y2={alvo.y1} />
        <line x1={cam[0]} y1={cam[1]} x2={alvo.x1} y2={alvo.y0} />
      </g>
      <Prisma x={-0.6} y={-2} z={12.4} w={2.4} d={1.4} h={1.2} tons={GRAFITE} traco="rgb(95 211 255 / 0.5)" />
      <Produto tipo="leite" pos={[8, 4, 1]} />
      <g className="bz-ic-varre">
        <Colchete {...alvo} cor={C} />
      </g>
      <g className="bz-ic-alerta">
        <Colchete {...alvo} cor={R} />
        <circle cx={alvo.x1 + 0.4} cy={alvo.y0 - 0.4} r="1.5" fill={R} />
        <text x={alvo.x1 + 0.4} y={alvo.y0 + 0.15} textAnchor="middle" fontSize="2" fontWeight="700" fill="#fff">
          !
        </text>
      </g>
    </svg>
  );
}

function IconeCorrigir() {
  const alvo = contorno("leite", [7, 4, 1]);
  const leitor = pts([[5, 1, 1], [9, 1, 1], [9, 7, 1], [5, 7, 1]] as V3[]);
  return (
    <svg viewBox="-9 -12 29 24" className="h-full w-full" aria-hidden>
      <Prisma x={0} y={0} w={15} d={8} h={1} tons={BALCAO} />
      <polygon points={leitor} fill="rgb(95 211 255 / 0.12)" stroke={C} strokeWidth="0.12" />
      <g className="bz-ic-volta">
        <Produto tipo="leite" pos={[7, 4, 1]} />
      </g>
      <g className="bz-ic-ok">
        <Colchete {...alvo} cor={G} />
      </g>
      {/* cupom */}
      <g transform="translate(12.5 -9.5)">
        <rect width="6.6" height="9" fill="#e9edf1" />
        <rect x="1" y="1.4" width="4.6" height="0.6" fill="#9aa3ad" />
        <rect x="1" y="3" width="3.6" height="0.6" fill="#9aa3ad" />
        <g className="bz-ic-ok">
          <rect x="0.6" y="4.5" width="5.4" height="1.6" fill="rgb(61 214 140 / 0.25)" />
          <rect x="1" y="5" width="4" height="0.6" fill={G} />
        </g>
      </g>
    </svg>
  );
}

function IconePrevenir() {
  const barras = [
    { x: 0, h: 3.2 },
    { x: 3.4, h: 5 },
    { x: 6.8, h: 9.5, alerta: true },
    { x: 10.2, h: 4.2 },
    { x: 13.6, h: 2.4 },
  ];
  return (
    <svg viewBox="-9 -12.5 26 23" className="h-full w-full" aria-hidden>
      <polygon points={pts([[-1, -1, 0], [17, -1, 0], [17, 4, 0], [-1, 4, 0]] as V3[])} fill="#1b1f25" stroke="rgb(255 255 255 / 0.1)" strokeWidth="0.1" />
      {barras.map((b, i) => (
        <g key={i} className="bz-ic-sobe" style={{ "--i": i } as CSSProperties}>
          <g className={b.alerta ? "bz-pisca-lento" : undefined}>
          <Prisma x={b.x} y={0.5} w={2.2} d={2.2} h={b.h} tons={b.alerta ? ["#ff7a80", "#F0444B", "#c7353b"] : ["#4f6b7a", "#3a5260", "#2d414c"]} />
          </g>
        </g>
      ))}
    </svg>
  );
}

const PASSOS_META = [
  { titulo: "Ver", texto: "A IA encontra o item que não entrou no cupom.", Icone: IconeVer },
  { titulo: "Corrigir", texto: "O cliente ou o fiscal resolve antes de o produto sair.", Icone: IconeCorrigir },
  { titulo: "Prevenir", texto: "O painel mostra os caixas, horários e produtos com mais falhas, para a equipe agir na causa.", Icone: IconePrevenir },
];

export function TresPassos() {
  return (
    <ol className="bz-passos relative grid gap-[clamp(1rem,2.4vw,2rem)] md:grid-cols-3">
      {/* linha que liga os passos */}
      <span aria-hidden className="bz-barra-x absolute left-[16.6%] right-[16.6%] top-[calc(var(--ic)/2)] hidden h-px bg-[#5FD3FF]/50 md:block" style={d(500)} />
      <span aria-hidden className="absolute bottom-6 left-[calc(var(--ic-m)/2)] top-6 w-px bg-[#5FD3FF]/40 md:hidden" />
      {PASSOS_META.map(({ titulo, texto, Icone }, i) => (
        <li key={titulo} className="ap-in relative grid grid-cols-[var(--ic-m)_1fr] items-center gap-4 md:block md:text-center" style={d(300 + i * 300)}>
          <div className="relative mx-auto h-[var(--ic-m)] w-[var(--ic-m)] border border-white/12 bg-[#15181c] md:h-[var(--ic)] md:w-[calc(var(--ic)*1.25)]">
            <div className="absolute inset-[8%]">
              <Icone />
            </div>
          </div>
          <div className="md:mt-[clamp(1rem,2.6vh,1.6rem)]">
            <p className="bz-num text-[clamp(0.8rem,1.4vh,0.95rem)] text-[#5FD3FF]">0{i + 1}</p>
            <p className="mt-0.5 text-[clamp(1.4rem,min(2.4vw,4.2vh),2.6rem)] font-semibold leading-tight tracking-[-0.02em] text-white">{titulo}</p>
            <p className="mt-1.5 text-[clamp(0.95rem,min(1.3vw,2.3vh),1.3rem)] leading-snug text-white/75 md:mx-auto md:max-w-[28ch]">{texto}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/* ------------------------------ C · previsão mês a mês ------------------------------ */

const SEM = 1700; // R$ mil de perda no checkout em 12 meses, sem o sistema
const CENARIOS = {
  meta: { nome: "Meta inicial (60%)", evita: 1000 },
  ajustado: { nome: "Potencial com o sistema ajustado (75%)", evita: 1250 },
} as const;
type Cenario = keyof typeof CENARIOS;

const dez = (n: number) => Math.round(n / 10) * 10;

/** Valores de um mês, arredondados a R$ 10 mil (os mesmos do gráfico e dos marcadores). */
function valoresDoMes(m: number, evitaAno: number) {
  const sem = dez((SEM * m) / 12);
  const evita = dez((evitaAno * m) / 12);
  return { sem, evita, com: sem - evita };
}

export function reais(mil: number) {
  if (mil >= 995) {
    const mi = Math.round(mil / 10) / 100;
    return `R$ ${mi.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} ${mi < 2 ? "milhão" : "milhões"}`;
  }
  return `R$ ${mil.toLocaleString("pt-BR")} mil`;
}

/** Valor que deixa de ser perdido, que anima ao trocar de cenário. */
function useEvita(alvo: number) {
  const [v, setV] = useState(alvo);
  const atual = useRef(alvo);
  useEffect(() => {
    if (reduzido()) {
      atual.current = alvo;
      setV(alvo);
      return;
    }
    const de = atual.current;
    const ini = performance.now();
    let raf = 0;
    const passo = (n: number) => {
      const k = Math.min(1, (n - ini) / 650);
      const x = de + (alvo - de) * (1 - Math.pow(1 - k, 3));
      atual.current = x;
      setV(x);
      if (k < 1) raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [alvo]);
  return v;
}

function useTamanho<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [t, setT] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setT({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, t] as const;
}

const CARTOES: { id: Cenario; nome: string; valor: string; pct: string }[] = [
  { id: "meta", nome: "Meta inicial", valor: "R$ 1 milhão por ano", pct: "60% da perda no checkout" },
  { id: "ajustado", nome: "Potencial com o sistema ajustado", valor: "R$ 1,25 milhão por ano", pct: "75% da perda no checkout" },
];

const DURACAO_PERCURSO = 3000;

export function Previsao() {
  const ativo = useAtivo();
  const [cenario, setCenario] = useState<Cenario>("meta");
  const mes = 12;
  const [prog, setProg] = useState(12); // até onde as linhas estão desenhadas (0 a 12)
  const parado = useRef(false);
  const raf = useRef(0);
  const evitaAno = CENARIOS[cenario].evita;
  const evitaAnim = useEvita(evitaAno);
  const [caixa, { w, h }] = useTamanho<HTMLDivElement>();

  // Antes de aparecer, o gráfico fica vazio (com animação). Sem animação: mês 12.
  useEffect(() => {
    if (!reduzido()) setProg(0);
  }, []);

  // Percurso automático dos meses 1 a 12, uma vez só, quando a tela aparece.
  useEffect(() => {
    if (!ativo || reduzido() || parado.current) return;
    const ini = performance.now() + 400;
    const passo = (n: number) => {
      if (parado.current) return;
      const k = Math.min(1, Math.max(0, (n - ini) / DURACAO_PERCURSO));
      const p = k * 12;
      setProg(p);
      if (k < 1) raf.current = requestAnimationFrame(passo);
      else parado.current = true;
    };
    raf.current = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf.current);
  }, [ativo]);

  /** A pessoa tocou: o percurso para e as linhas aparecem inteiras. */
  const interrompe = () => {
    if (!parado.current) {
      parado.current = true;
      cancelAnimationFrame(raf.current);
    }
    setProg(12);
  };
  const estreito = w < 560;
  const fonte = estreito ? 11 : w < 900 ? 12 : w < 1150 ? 14 : 16;
  const m = { e: estreito ? 62 : fonte > 14 ? 112 : 96, d: estreito ? 12 : 18, t: 12, b: 26 };
  const lw = Math.max(0, w - m.e - m.d);
  const lh = Math.max(0, h - m.t - m.b);
  const MAX = 1800;
  const x = (k: number) => m.e + (k / 12) * lw;
  const y = (mil: number) => m.t + lh - (mil / MAX) * lh;
  const semY = (k: number) => y((SEM * k) / 12);
  const comY = (k: number) => y(((SEM - evitaAnim) * k) / 12);

  const v = valoresDoMes(mes, evitaAno);
  const marcadores = [3, 6, 9, 12];

  const pronto = w > 0 && h > 0;
  const p = Math.min(12, prog);

  return (
    <div>
      {/* os dois cenários, já com o resultado */}
      <div className="grid grid-cols-2 gap-[clamp(0.5rem,1vw,0.9rem)]" role="group" aria-label="Cenário do gráfico">
        {CARTOES.map((c) => {
          const sel = cenario === c.id;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={sel}
              onClick={() => {
                interrompe();
                setCenario(c.id);
              }}
              className={`flex flex-col items-start border p-[clamp(0.6rem,1.6vh,1rem)] text-left transition-colors ${sel ? "border-[#5FD3FF] bg-[#5FD3FF]/[0.1]" : "border-white/15 bg-white/[0.02] hover:border-[#5FD3FF]/60"}`}
            >
              <span className={`text-[clamp(0.72rem,min(0.95vw,1.6vh),0.95rem)] leading-tight ${sel ? "text-white" : "text-white/70"}`}>{c.nome}</span>
              <span className={`bz-num mt-1 text-[clamp(1.05rem,min(2vw,3.5vh),2.1rem)] font-bold leading-[1.05] tracking-[-0.02em] ${sel ? "text-[#5FD3FF]" : "text-white/85"}`}>{c.valor}</span>
              <span className="mt-0.5 text-[clamp(0.7rem,min(0.85vw,1.5vh),0.88rem)] text-white/55">{c.pct}</span>
              <span className={`bz-mono mt-2 inline-flex items-center gap-1.5 text-[clamp(0.62rem,1.2vh,0.75rem)] uppercase tracking-[0.12em] ${sel ? "text-[#5FD3FF]" : "text-white/70"}`}>
                {sel ? (
                  <>
                    <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden>
                      <path d="m5 12 5 5 9-10" />
                    </svg>
                    No gráfico
                  </>
                ) : (
                  <>
                    Ver no gráfico
                    <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-[clamp(0.6rem,1.6vh,1rem)] grid gap-x-[clamp(0.75rem,1.6vw,1.5rem)] gap-y-3 lg:grid-cols-[1fr_minmax(15rem,0.3fr)]">
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-x-6 gap-y-1">
            <Legenda cor={R} texto="Sem o sistema" />
            <Legenda cor={C} texto="Com o sistema" />
          </div>
          <div ref={caixa} className="bz-grafico relative">
            {pronto && (
              <svg width={w} height={h} className="block" role="img" aria-label={`Perda acumulada no checkout em 12 meses. Sem o sistema: R$ 1,7 milhão. Com o sistema: ${reais(SEM - valoresDoMes(12, evitaAno).evita)}. Deixa de ser perdido: ${reais(valoresDoMes(12, evitaAno).evita)}.`}>
                {[0, 500, 1000, 1500].map((g) => (
                  <g key={g}>
                    <line x1={m.e} x2={w - m.d} y1={y(g)} y2={y(g)} stroke="rgb(255 255 255 / 0.08)" />
                    <text x={m.e - 8} y={y(g) + fonte * 0.35} textAnchor="end" fontSize={fonte} fill="rgb(255 255 255 / 0.45)" fontFamily="var(--bz-mono)">
                      {g === 0 ? "0" : estreito ? (g >= 1000 ? `${(g / 1000).toLocaleString("pt-BR")} mi` : `${g} mil`) : g >= 1000 ? `R$ ${(g / 1000).toLocaleString("pt-BR")} mi` : `R$ ${g} mil`}
                    </text>
                  </g>
                ))}
                {Array.from({ length: 12 }, (_, i) => i + 1).map((k) => (
                  <text key={k} x={x(k)} y={h - 7} textAnchor="middle" fontSize={fonte} fill="rgb(255 255 255 / 0.45)" fontFamily="var(--bz-mono)">
                    {k}
                  </text>
                ))}
                <text x={m.e} y={h - 7} textAnchor="end" dx={-8} fontSize={fonte} fill="rgb(255 255 255 / 0.35)" fontFamily="var(--bz-mono)">
                  mês
                </text>

                {/* área entre as linhas e as linhas, desenhadas até onde o percurso chegou */}
                {p > 0 && (
                  <>
                    <polygon points={`${x(0)},${y(0)} ${x(p)},${semY(p)} ${x(p)},${comY(p)}`} fill="rgb(95 211 255 / 0.13)" />
                    <line x1={x(0)} y1={y(0)} x2={x(p)} y2={semY(p)} stroke={R} strokeWidth={estreito ? 2.5 : 3} strokeLinecap="round" />
                    <line x1={x(0)} y1={y(0)} x2={x(p)} y2={comY(p)} stroke={C} strokeWidth={estreito ? 2.5 : 3} strokeLinecap="round" />
                  </>
                )}

                {/* marcadores: o que deixa de ser perdido, dentro da área ciano */}
                {marcadores.map((k) => {
                  const vk = valoresDoMes(k, evitaAno);
                  const fim = k === 12;
                  const fm = estreito ? 10 : fonte;
                  const rotulo = estreito ? (vk.evita >= 995 ? reais(vk.evita).replace("R$ ", "").replace(" milhão", " mi") : `${vk.evita} mil`) : reais(vk.evita);
                  // centro vertical no meio da área, medido no centro do texto (não encosta nas linhas)
                  const desloc = ((estreito ? 5 : 7) + rotulo.length * fm * 0.28) / (lw / 12 || 1);
                  // no celular, o mês 3 tem a área estreita: o rótulo vai um pouco à direita, onde ela abre
                  const kk = fim ? k - desloc : estreito && k === 3 ? k + Math.max(desloc, 1.55) : k + desloc;
                  const meio = (semY(kk) + comY(kk)) / 2;
                  return (
                    <g key={k} style={{ opacity: p >= k - 0.01 ? 1 : 0, transition: "opacity 0.35s ease" }}>
                      <line x1={x(k)} x2={x(k)} y1={semY(k)} y2={comY(k)} stroke={C} strokeWidth="1.5" strokeDasharray="3 3" />
                      <circle cx={x(k)} cy={semY(k)} r="3.5" fill={R} />
                      <circle cx={x(k)} cy={comY(k)} r="3.5" fill={C} />
                      <text x={fim ? x(k) - (estreito ? 5 : 7) : estreito && k === 3 ? x(kk) : x(k) + (estreito ? 5 : 7)} y={meio + fm * 0.35} textAnchor={fim ? "end" : estreito && k === 3 ? "middle" : "start"} fontSize={fm} fontWeight="700" fill={C} className="bz-num">
                        {rotulo}
                      </text>
                    </g>
                  );
                })}

              </svg>
            )}
          </div>

        </div>

        <div className="grid content-start grid-cols-2 gap-2 lg:grid-cols-1" aria-live="polite">
          <p className="bz-mono col-span-2 text-[clamp(0.72rem,1.35vh,0.9rem)] uppercase tracking-[0.14em] text-white/70 lg:col-span-1">Em 12 meses</p>
          <div className="col-span-2 border-l-4 border-[#5FD3FF] bg-[#5FD3FF]/[0.1] px-3 py-[clamp(0.5rem,1.5vh,1rem)] lg:col-span-1">
            <p className="text-[clamp(0.8rem,min(1.05vw,1.8vh),1.05rem)] font-medium text-white">Deixa de ser perdido</p>
            <p className="bz-num mt-0.5 text-[clamp(1.8rem,min(3vw,5.4vh),3.3rem)] font-bold leading-[1.02] tracking-[-0.03em] text-[#5FD3FF]">{reais(v.evita)}</p>
          </div>
          <Leitura cor="#ff8a8f" titulo="Sem o sistema" valor={reais(v.sem)} />
          <Leitura cor={C} titulo="Com o sistema" valor={reais(v.com)} />
        </div>
      </div>

      <p className="bz-nota mt-[clamp(0.4rem,1vh,0.7rem)]">Projeção com as 28 lojas já em operação. Durante a implantação, o resultado cresce conforme as lojas entram.</p>
    </div>
  );
}

function Leitura({ cor, titulo, valor }: { cor: string; titulo: string; valor: string }) {
  return (
    <div className="border-l-2 bg-white/[0.03] px-2 py-[clamp(0.35rem,1vh,0.65rem)] sm:px-3" style={{ borderColor: cor }}>
      <p className="text-[clamp(0.68rem,min(0.9vw,1.55vh),0.9rem)] leading-tight text-white/60">{titulo}</p>
      <p className="bz-num mt-0.5 text-[clamp(0.85rem,min(1.3vw,2.3vh),1.35rem)] font-semibold leading-tight" style={{ color: cor }}>
        {valor}
      </p>
    </div>
  );
}

function Legenda({ cor, texto }: { cor: string; texto: string }) {
  return (
    <span className="flex items-center gap-2 text-[clamp(0.8rem,min(1vw,1.7vh),1rem)] text-white/80">
      <span aria-hidden className="h-[3px] w-6" style={{ background: cor }} />
      {texto}
    </span>
  );
}

/* ------------------------------ C2 · o resultado no aplicativo ------------------------------ */

const SEMANAS = [19.2, 20.6, 21.3, 22.3]; // R$ mil por semana: somam R$ 83,4 mil (≈ R$ 1 milhão / 12)

export function AppResultado() {
  return (
    <div className="mx-auto w-[min(100%,19rem)] md:w-[clamp(15rem,min(24vw,46vh),21rem)]">
      <div className="relative border-[6px] border-[#2a3038] bg-[#0b0d10] p-3 [border-radius:2.2rem] sm:p-4">
        <div aria-hidden className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-white/15" />
        <div className="flex items-center justify-between">
          <p className="text-[0.78rem] font-semibold text-white">Bonanza · Rede</p>
          <span className="bz-mono border border-white/25 px-1.5 py-0.5 text-[0.55rem] uppercase tracking-[0.12em] text-white/60">Exemplo ilustrativo</span>
        </div>
        <p className="bz-mono mt-1 text-[0.6rem] uppercase tracking-[0.14em] text-white/45">Este mês · 28 lojas</p>

        <div className="mt-3 border border-[#5FD3FF]/50 bg-[#5FD3FF]/[0.08] p-3">
          <p className="text-[0.72rem] text-white/75">Recuperado este mês</p>
          <p className="bz-num text-[clamp(1.6rem,min(2.6vw,4.6vh),2.2rem)] font-bold leading-tight tracking-[-0.02em] text-[#5FD3FF]">
            R$ <Valor ate={83400} atraso={300} />
          </p>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <div className="bz-cartao p-2.5">
            <p className="text-[0.66rem] text-white/65">Avisos enviados</p>
            <p className="bz-num text-[1.15rem] font-semibold text-white">
              <Valor ate={2940} atraso={450} />
            </p>
          </div>
          <div className="bz-cartao p-2.5">
            <p className="text-[0.66rem] text-white/65">Itens corrigidos</p>
            <p className="bz-num text-[1.15rem] font-semibold text-[#3DD68C]">
              <Valor ate={2310} atraso={600} />
            </p>
          </div>
        </div>

        <div className="mt-2 bz-cartao p-2.5">
          <p className="text-[0.66rem] text-white/65">Recuperado por semana</p>
          <div className="mt-2 flex h-[4.5rem] items-end gap-2">
            {SEMANAS.map((s, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <span className="bz-num text-[0.58rem] text-white/60">{s.toLocaleString("pt-BR")} mil</span>
                <div className="bz-barra-y w-full bg-[#5FD3FF]/80" style={d(500 + i * 150, { height: `${(s / 23) * 2.9}rem` })} />
                <span className="bz-mono text-[0.55rem] text-white/45">S{i + 1}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ C3 · só de saber que existe, já inibe ------------------------------ */

function IconePresenca() {
  return (
    <svg viewBox="-8 -14 24 25" className="h-full w-full" aria-hidden>
      <Prisma x={0} y={0} w={15} d={8} h={1} tons={BALCAO} />
      {/* placa no caixa */}
      <g className="bz-pisca-lento">
        <polygon points={pts([[8, 1.5, 1], [14.5, 1.5, 1], [14.5, 1.5, 9.5], [8, 1.5, 9.5]] as V3[])} fill="#e9edf1" stroke={C} strokeWidth="0.2" />
        <polygon points={pts([[9, 1.5, 7.6], [13.5, 1.5, 7.6], [13.5, 1.5, 8.5], [9, 1.5, 8.5]] as V3[])} fill={C} />
        <polygon points={pts([[9, 1.5, 5.6], [13.5, 1.5, 5.6], [13.5, 1.5, 6.3], [9, 1.5, 6.3]] as V3[])} fill="#9aa3ad" />
        <polygon points={pts([[9, 1.5, 4], [12.4, 1.5, 4], [12.4, 1.5, 4.7], [9, 1.5, 4.7]] as V3[])} fill="#9aa3ad" />
      </g>
      <g className="bz-ic-desiste">
        <Produto tipo="leite" pos={[4, 5, 1]} />
      </g>
    </svg>
  );
}

const CAMINHOS = [
  { titulo: "Corrigido pelo aviso", texto: "O sistema percebe, avisa e o item entra no cupom.", onde: "Aparece no aplicativo, item por item.", Icone: IconeCorrigir },
  { titulo: "Evitado pela presença", texto: "A pessoa vê o aviso no caixa e desiste, ou presta mais atenção.", onde: "Aparece na queda da perda da loja, comparando antes e depois.", Icone: IconePresenca },
];

export function DoisCaminhos() {
  return (
    <ol className="grid gap-[clamp(0.6rem,1.2vw,1.1rem)] md:grid-cols-2">
      {CAMINHOS.map(({ titulo, texto, onde, Icone }, i) => (
        <li key={titulo} className="ap-in bz-cartao grid grid-cols-[clamp(6.5rem,min(14vw,24vh),12rem)_1fr] items-start gap-[clamp(0.75rem,1.4vw,1.25rem)] p-[clamp(0.85rem,2.2vh,1.4rem)]" style={d(300 + i * 200)}>
          <div className="aspect-[5/4] border border-white/10 bg-[#111316] p-1.5">
            <Icone />
          </div>
          <div>
            <p className="bz-num text-[0.8rem] text-[#5FD3FF]">0{i + 1}</p>
            <p className="text-[clamp(1.15rem,min(1.8vw,3.1vh),1.9rem)] font-semibold leading-tight text-white">{titulo}</p>
            <p className="mt-1.5 text-[clamp(0.92rem,min(1.2vw,2.1vh),1.2rem)] leading-snug text-white/80">{texto}</p>
            <p className="mt-2 border-t border-white/10 pt-2 text-[clamp(0.8rem,min(1vw,1.75vh),1rem)] leading-snug text-[#5FD3FF]">{onde}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Placa discreta no caixa. */
export function Placa() {
  return (
    <div className="inline-flex items-center gap-3 border border-white/80 bg-[#eef1f4] px-4 py-2.5 text-[#111316] shadow-[0_0_0_4px_rgb(255_255_255/0.06)]">
      <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0 text-[#0a7fb0]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
        <rect x="3" y="7" width="13" height="10" rx="1" />
        <path d="m16 10 5-3v10l-5-3" />
        <circle cx="9.5" cy="12" r="2" />
      </svg>
      <span className="text-[clamp(0.85rem,min(1.15vw,2vh),1.15rem)] font-semibold leading-tight">Compra conferida por inteligência artificial</span>
    </div>
  );
}

/* ------------------------------ D · no dia a dia ------------------------------ */

const DIA_A_DIA = [
  { numero: "R$ 1 milhão", texto: "por ano na rede" },
  { numero: "cerca de R$ 3 mil", texto: "por mês em cada loja" },
  { numero: "de R$ 10 a R$ 16", texto: "por dia em cada caixa" },
];

export function DiaADia() {
  return (
    <ol className="grid items-stretch gap-[clamp(0.5rem,1vw,0.9rem)] md:grid-cols-[1fr_auto_1fr_auto_1fr]">
      {DIA_A_DIA.map((n, i) => (
        <li key={n.numero} className="contents">
          {i > 0 && (
            <span aria-hidden className="ap-in flex items-center justify-center text-[#5FD3FF] max-md:rotate-90" style={d(250 + i * 300)}>
              <svg viewBox="0 0 48 24" className="h-5 w-10" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M2 12h42M36 4l8 8-8 8" />
              </svg>
            </span>
          )}
          <div className={`ap-in p-[clamp(1rem,2.6vh,1.75rem)] ${i === 0 ? "border border-[#5FD3FF]/60 bg-[#5FD3FF]/[0.06]" : "bz-cartao"}`} style={d(200 + i * 300)}>
            <p className="bz-num text-[clamp(1.6rem,min(3vw,5.4vh),3.4rem)] font-bold leading-[1.02] tracking-[-0.03em] text-[#5FD3FF]">{n.numero}</p>
            <p className="mt-1.5 text-[clamp(1rem,min(1.45vw,2.5vh),1.45rem)] text-white">{n.texto}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
