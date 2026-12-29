"use client";

import { useEffect, useRef, useState } from "react";
import CenaLote, { PONTO_PORTAO, PONTO_PESSOA_IA } from "./iso/CenaLote";
import { LOTE, veem } from "./iso/dados";
import { A, C, Defs, p, pts } from "./iso/motor";

/*
 * "Tudo em um só lugar": uma cena única que se monta com a rolagem. A cada
 * etapa, uma camada nova aparece sobre o local e o texto correspondente fica
 * em destaque ao lado. No fim, tudo junto. Ninguém precisa clicar.
 * No celular, as etapas ficam uma abaixo da outra, cada uma com sua imagem.
 * Painel, celular e gráfico são ilustrações simples, não capturas de sistema.
 */

type Parte = { nome: string; texto: string };

const VIEWBOX = "-53 -15 114 70";
const [VX, VY, VW, VH] = VIEWBOX.split(" ").map(Number);

/** Pontos vulneráveis apontados no projeto (mesmos da camada de mapa). */
const PONTOS: [number, number][] = [[11, 32], [1.5, 1.5], [25, 18.6], [37, 27], [42.5, 2]];
const ATIVOS_IA = veem(LOTE.cameras, PONTO_PESSOA_IA[0], PONTO_PESSOA_IA[1]).map((c) => c.id);

const surge = (v: boolean, atraso = 0) => ({ opacity: v ? 1 : 0, transform: v ? "none" : "translateY(1.5px)", transition: `opacity 0.6s ease ${atraso}ms, transform 0.6s ease ${atraso}ms` });

/** Celular com o aviso chegando. */
function Celular({ visivel }: { visivel: boolean }) {
  return (
    <g transform="translate(43 -7)"><g className="f3-transicao" style={surge(visivel)}>
      <rect width="15" height="29" rx="2.2" fill="#0b0c0e" stroke="rgb(255 255 255 / 0.4)" strokeWidth="0.25" />
      <rect x="1" y="2.4" width="13" height="24.6" rx="0.6" fill="#101215" />
      <rect x="5.5" y="0.9" width="4" height="0.6" rx="0.3" fill="rgb(255 255 255 / 0.25)" />
      <g className="f3-transicao" style={surge(visivel, 500)}>
        <rect x="1.8" y="4" width="11.4" height="8.6" rx="0.5" fill="#16181c" stroke={A} strokeOpacity="0.6" strokeWidth="0.15" />
        <circle cx="3.1" cy="5.4" r="0.45" fill={A} className="f3-pisca" />
        <rect x="4.1" y="5" width="6" height="0.8" fill="rgb(255 255 255 / 0.7)" />
        {/* miniatura da foto real (etapa 1) com a marcação da IA em volta da pessoa */}
        <image href="/site/media/fortaleza-360-etapa-1-p.webp" x="2.6" y="7.4" width="4.4" height="3.3" preserveAspectRatio="none" />
        <rect x="2.6" y="7.4" width="4.4" height="3.3" fill="none" stroke="rgb(255 255 255 / 0.15)" strokeWidth="0.1" />
        <path d="M4.15 8.85v-.3h.3M4.32 8.55h.3v.3M4.62 9.52v.3h-.3M4.45 9.82h-.3v-.3" fill="none" stroke={C} strokeWidth="0.09" />
        <rect x="7.6" y="7.4" width="4.8" height="0.6" fill="rgb(255 255 255 / 0.35)" />
        <rect x="7.6" y="8.8" width="3.6" height="0.6" fill="rgb(255 255 255 / 0.25)" />
        <rect x="7.6" y="10.2" width="4.2" height="0.6" fill="rgb(255 255 255 / 0.25)" />
      </g>
      {[15, 18.4, 21.8].map((y, i) => (
        <rect key={y} x="1.8" y={y} width="11.4" height="2.6" rx="0.4" fill="#14161a" opacity={0.8 - i * 0.2} />
      ))}
    </g></g>
  );
}

/** Painel: mapa, câmeras e histórico numa tela (ilustração). */
function Painel({ visivel }: { visivel: boolean }) {
  return (
    <g transform="translate(-51 -13)"><g className="f3-transicao" style={surge(visivel)}>
      <rect width="32" height="20.5" rx="0.8" fill="#0b0c0e" stroke="rgb(255 255 255 / 0.4)" strokeWidth="0.25" />
      <rect x="1" y="1" width="30" height="18.5" fill="#101215" />
      <path d="M14 20.5l-1.2 3.4h6.4L18 20.5" fill="#15181c" stroke="rgb(255 255 255 / 0.25)" strokeWidth="0.15" />
      {/* mapa */}
      <rect x="2" y="2" width="11" height="11.5" fill="#0b0d10" stroke="rgb(255 255 255 / 0.12)" strokeWidth="0.1" />
      <polygon points="7.5,3.6 11.8,6.4 7.5,9.2 3.2,6.4" fill={C} fillOpacity="0.08" stroke={C} strokeWidth="0.15" />
      {[[7.5, 3.6], [11.8, 6.4], [7.5, 9.2], [3.2, 6.4], [6.2, 7.6]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="0.35" fill={i === 4 ? A : C} />
      ))}
      {/* câmeras */}
      {[0, 1].map((l) =>
        [0, 1].map((c) => (
          <g key={`${l}${c}`} transform={`translate(${14 + c * 8.4} ${2 + l * 6})`}>
            <rect width="8" height="5.5" fill="#15181d" />
            <path d="M0 5.5L3 2.5h2l3 3" fill="#1b1f25" />
            {l === 0 && c === 0 && <rect x="3.3" y="1.6" width="1.6" height="2.8" fill="none" stroke={C} strokeWidth="0.12" />}
          </g>
        )),
      )}
      {/* histórico */}
      {[14.6, 16.2, 17.8].map((y, i) => (
        <g key={y}>
          <circle cx="2.6" cy={y} r="0.35" fill={i === 0 ? A : "rgb(255 255 255 / 0.4)"} />
          <rect x="3.6" y={y - 0.3} width={18 - i * 3} height="0.6" fill="rgb(255 255 255 / 0.25)" />
        </g>
      ))}
    </g></g>
  );
}

/** Gráfico simples dos relatórios. */
function Grafico({ visivel }: { visivel: boolean }) {
  const barras = [5, 8, 6, 11, 7, 4];
  return (
    <g transform="translate(32 35)"><g className="f3-transicao" style={surge(visivel)}>
      <rect width="27" height="18" rx="0.6" fill="#0b0c0e" stroke="rgb(255 255 255 / 0.3)" strokeWidth="0.2" />
      <rect x="2" y="2" width="9" height="0.8" fill="rgb(255 255 255 / 0.5)" />
      <path d="M2 15.5h23" stroke="rgb(255 255 255 / 0.25)" strokeWidth="0.15" />
      {barras.map((h, i) => (
        <rect key={i} x={3 + i * 3.7} y={15.5 - h} width="2.2" height={h} fill={i === 3 ? C : "rgb(255 255 255 / 0.28)"} style={{ transformBox: "fill-box", transformOrigin: "bottom", transform: visivel ? "scaleY(1)" : "scaleY(0.2)", transition: `transform 0.7s ease ${200 + i * 70}ms` }} />
      ))}
    </g></g>
  );
}

function Cena({ id, etapa }: { id: string; etapa: number }) {
  const e = (n: number) => etapa >= n;
  const [px, py] = PONTO_PORTAO;
  return (
    <svg viewBox={VIEWBOX} className="block h-auto w-full" aria-hidden>
      <Defs id={id} />
      <rect x={VX} y={VY} width={VW} height={VH} fill="#050607" />
      <g className="f3-transicao" style={{ opacity: etapa === 0 ? 0.4 : 1, transition: "opacity 0.6s ease" }}>
      <CenaLote
        id={id}
        camadas={{ mapa: e(0), cameras: e(1), rede: e(1), cones: e(2), cerca: e(2), rotulos: false }}
        pessoa={e(2) ? PONTO_PESSOA_IA : null}
        ativos={e(2) ? ATIVOS_IA : []}
      />
      </g>
      {/* etapa 1: a planta em destaque, com os pontos vulneráveis marcados */}
      <g className="f3-transicao" style={{ opacity: etapa === 0 ? 1 : 0, transition: "opacity 0.6s ease" }}>
        <polygon points={pts([[0, 0], [44, 0], [44, 32], [0, 32]])} fill={C} fillOpacity="0.05" stroke={C} strokeWidth="0.3" strokeDasharray="1.4 0.9" />
        {PONTOS.map(([x, y], i) => {
          const [a, b] = p(x, y);
          return (
            <g key={i}>
              <ellipse cx={a} cy={b} rx="2.2" ry="1.15" fill="none" stroke={A} strokeWidth="0.2" className="f3-pisca" />
              <line x1={a} y1={b} x2={a} y2={b - 7} stroke={A} strokeWidth="0.18" />
              <path d={`M${a} ${b - 9.4}l1.2 1.2l-1.2 1.2l-1.2-1.2z`} fill={A} />
            </g>
          );
        })}
      </g>
      {/* o aviso sai do local e vai ao celular */}
      <g className="f3-transicao" style={surge(e(3))}>
        <path d={`M${px} ${py - 2}C${px + 8} -14 30 -14 42 1`} fill="none" stroke={A} strokeOpacity="0.35" strokeWidth="0.2" strokeDasharray="0.8 1" />
        {e(3) && <path d={`M${px} ${py - 2}C${px + 8} -14 30 -14 42 1`} fill="none" stroke={A} strokeWidth="0.5" strokeLinecap="round" className="f3-envio" />}
        <circle cx={px} cy={py - 2} r="1" fill={A} className="f3-pisca" />
      </g>
      <Celular visivel={e(3)} />
      <Painel visivel={e(4)} />
      <Grafico visivel={e(5)} />
    </svg>
  );
}

export default function SistemaMontagem({ partes, final, etapaRotulo }: { partes: Parte[]; final: string; etapaRotulo: string }) {
  const n = partes.length;
  const [ativa, setAtiva] = useState(n);
  const lista = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const el = lista.current;
    if (!el) return;
    const itens = Array.from(el.querySelectorAll<HTMLElement>("[data-etapa]"));
    const obs = new IntersectionObserver(
      (entradas) => {
        entradas.forEach((en) => {
          if (en.isIntersecting) setAtiva(Number((en.target as HTMLElement).dataset.etapa));
        });
      },
      { rootMargin: "-46% 0px -46% 0px" },
    );
    itens.forEach((i) => obs.observe(i));
    // Acima da primeira etapa, a cena começa pelo projeto.
    const r = el.getBoundingClientRect();
    if (r.top > window.innerHeight * 0.5) setAtiva(0);
    return () => obs.disconnect();
  }, []);

  const numero = (i: number) => `${etapaRotulo} ${String(i + 1).padStart(2, "0")}`;

  return (
    <>
      {/* Computador: texto à esquerda, cena fixa à direita */}
      <div className="hidden gap-14 lg:grid lg:grid-cols-[0.75fr_1.25fr]">
        <ol ref={lista}>
          {partes.map((p, i) => (
            <li key={p.nome} data-etapa={i} className="flex min-h-[52vh] items-center">
              <div className={`f3-transicao transition-opacity duration-500 ${ativa === i || ativa === n ? "opacity-100" : "opacity-30"}`}>
                <p className="font-[family-name:var(--sh-mono)] text-[0.75rem] uppercase tracking-[0.16em] text-[#5fd3ff]">{numero(i)}</p>
                <h3 className="mt-3 text-3xl leading-tight tracking-[-0.03em] text-white xl:text-4xl">{p.nome}</h3>
                <p className="mt-3 max-w-[26rem] text-lg leading-snug text-white/70">{p.texto}</p>
              </div>
            </li>
          ))}
          <li data-etapa={n} className="flex min-h-[60vh] items-center">
            <p className={`f3-transicao text-4xl font-light leading-tight tracking-[-0.035em] text-white transition-opacity duration-500 xl:text-5xl ${ativa === n ? "opacity-100" : "opacity-30"}`}>{final}</p>
          </li>
        </ol>
        <div>
          <div className="sticky top-[max(6.5rem,calc(50vh-17rem))] border border-white/10">
            <Cena id="sis-d" etapa={ativa} />
          </div>
        </div>
      </div>

      {/* Celular e tablet: etapas abertas, uma abaixo da outra */}
      <ol className="grid gap-12 lg:hidden">
        {partes.map((p, i) => (
          <li key={p.nome}>
            <p className="font-[family-name:var(--sh-mono)] text-[0.75rem] uppercase tracking-[0.16em] text-[#5fd3ff]">{numero(i)}</p>
            <h3 className="mt-2 text-2xl leading-tight tracking-[-0.03em] text-white">{p.nome}</h3>
            <p className="mt-2 leading-snug text-white/70">{p.texto}</p>
            <div className="mt-5 border border-white/10">
              <Cena id={`sis-m${i}`} etapa={i} />
            </div>
          </li>
        ))}
        <li>
          <p className="text-3xl font-light leading-tight tracking-[-0.035em] text-white">{final}</p>
          <div className="mt-5 border border-white/10">
            <Cena id="sis-mf" etapa={n} />
          </div>
        </li>
      </ol>
    </>
  );
}
