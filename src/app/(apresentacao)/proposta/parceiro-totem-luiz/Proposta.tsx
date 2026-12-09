"use client";

import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import { LogoAIPNome } from "../../_compartilhado/Logos";
import { Marca, Moldura, Rotulo, dois, useNavegacao } from "../../_compartilhado/Moldura";
import { d, Slide } from "../../_compartilhado/slide";

// Proposta exclusiva (página oculta: sem link no site, fora do sitemap, noindex,
// fora da regra de idiomas). Modelo de locação de equipamentos: o investidor
// adquire os totens e a AIP os aluga e opera por 60 meses; ao final, recompra por
// R$ 500 cada ou reinvestimento em totens novos. Os números das projeções são os
// combinados com a AIP (tabelas abaixo) e não são recalculados na página.

const TOTAL = 10;
const RECOMPRA = 500; // por totem, ao fim dos 60 meses

type Cenario = "privados" | "municipios";
type Linha = { investimento: number; totens: number; mes: number; recupera: string; recuperaMeses: number; m36: number; total: number; mais: string };

const TABELAS: Record<Cenario, Linha[]> = {
  privados: [
    { investimento: 25000, totens: 5, mes: 1350, recupera: "~18,5 meses", recuperaMeses: 18.5, m36: 48600, total: 83500, mais: "+234%" },
    { investimento: 40000, totens: 8, mes: 2160, recupera: "~18,5 meses", recuperaMeses: 18.5, m36: 77760, total: 133600, mais: "+234%" },
    { investimento: 50000, totens: 10, mes: 2900, recupera: "~17 meses", recuperaMeses: 17, m36: 104400, total: 179000, mais: "+258%" },
    { investimento: 75000, totens: 15, mes: 4350, recupera: "~17 meses", recuperaMeses: 17, m36: 156600, total: 268500, mais: "+258%" },
    { investimento: 80000, totens: 16, mes: 4640, recupera: "~17 meses", recuperaMeses: 17, m36: 167040, total: 286400, mais: "+258%" },
    { investimento: 100000, totens: 20, mes: 5800, recupera: "~17 meses", recuperaMeses: 17, m36: 208800, total: 358000, mais: "+258%" },
  ],
  municipios: [
    { investimento: 25000, totens: 5, mes: 1850, recupera: "~13,5 meses", recuperaMeses: 13.5, m36: 66600, total: 113500, mais: "+354%" },
    { investimento: 40000, totens: 8, mes: 2960, recupera: "~13,5 meses", recuperaMeses: 13.5, m36: 106560, total: 181600, mais: "+354%" },
    { investimento: 50000, totens: 10, mes: 3900, recupera: "~13 meses", recuperaMeses: 13, m36: 140400, total: 239000, mais: "+378%" },
    { investimento: 75000, totens: 15, mes: 5850, recupera: "~13 meses", recuperaMeses: 13, m36: 210600, total: 358500, mais: "+378%" },
    { investimento: 80000, totens: 16, mes: 6240, recupera: "~13 meses", recuperaMeses: 13, m36: 224640, total: 382400, mais: "+378%" },
    { investimento: 100000, totens: 20, mes: 7800, recupera: "~13 meses", recuperaMeses: 13, m36: 280800, total: 478000, mais: "+378%" },
  ],
};

const NOME_CENARIO: Record<Cenario, string> = { privados: "Clientes privados", municipios: "Municípios" };

const BRL = new Intl.NumberFormat("pt-BR");
const reais = (v: number) => `R$ ${BRL.format(v)}`;
const mil = (v: number) => `R$ ${BRL.format(v / 1000)} mil`;

const PASSOS: { titulo: string; texto: string }[] = [
  { titulo: "Você adquire os totens", texto: "Cada totem custa R$ 5.000 e é seu." },
  { titulo: "A AIP instala", texto: "Os totens vão para clientes com contratos mínimos de 36 meses." },
  { titulo: "A AIP cuida de tudo", texto: "Instalação, manutenção, operação, monitoramento e relacionamento com os clientes." },
  { titulo: "Você recebe a locação", texto: "Todo mês, por totem instalado, durante 60 meses (5 anos)." },
];

const CONDICOES = [
  "A locação de cada totem é paga a partir do mês em que ele é instalado em um cliente.",
  "Todos os totens são instalados em até 90 dias após o aporte.",
  "Se um contrato de cliente terminar, a AIP realoca o totem em outro cliente em até 60 dias.",
  "Em contratos com municípios, a locação de R$ 370/R$ 390 é paga conforme o pagamento do município à AIP.",
  "Instalação, manutenção, operação e monitoramento são responsabilidade da AIP.",
  "Em caso de furto ou vandalismo, a AIP providencia a reposição do totem.",
  "Contrato de locação de 60 meses. Ao final, você escolhe: a AIP recompra os totens por R$ 500 cada, ou você reinveste em totens novos, com prioridade e nas condições vigentes.",
];

const NOTA =
  "Valores são projeções considerando todos os totens instalados e em operação durante os 60 meses do contrato, incluindo a recompra ao final. Os clientes listados estão em fase de negociação. Os valores de locação recebidos são tributáveis conforme a legislação do imposto de renda de pessoa física.";

/** Clientes em negociação. Logos fornecidos pela AIP em public/proposta/clientes (sem filtros).
 *  Sem arquivo (logo: null), aparece só o nome, sem recriar o logotipo. */
const CLIENTES: { nome: string; linha: string; logo: string | null; destaque?: boolean }[] = [
  { nome: "CONIAPE", linha: "Consórcio com 44 municípios", logo: "/proposta/clientes/coniape.png", destaque: true },
  { nome: "Fundac", linha: "Feira da Sulanca, Caruaru (início previsto para segunda-feira)", logo: "/proposta/clientes/fundac.png" },
  { nome: "Bonanza Supermercados", linha: "Proposta em negociação", logo: "/proposta/clientes/bonanza.png" },
  { nome: "Reserva Portugal", linha: "Proposta em negociação", logo: "/proposta/clientes/reserva-portugal.jpg" },
  { nome: "Golden Distribuidora", linha: "Proposta em negociação", logo: "/proposta/clientes/golden-distribuidora.jpg" },
  { nome: "Santa Joana", linha: "Proposta em negociação", logo: "/proposta/clientes/santa-joana.png" },
];

/** Quadrado ciano + texto (selo discreto, sem pílula). */
function Selo({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`flex items-center gap-3 ${className}`}>
      <span aria-hidden className="h-2 w-2 shrink-0 bg-[#5FD3FF]" />
      <span>{children}</span>
    </p>
  );
}

/** Botões retos, um ao lado do outro (seletor). */
function Seletor<T extends string | number>({ rotulo, opcoes, valor, aoMudar, nome }: { rotulo: string; opcoes: T[]; valor: T; aoMudar: (v: T) => void; nome: (v: T) => string }) {
  return (
    <div>
      <p className="ap-rotulo mb-3">{rotulo}</p>
      <div role="group" aria-label={rotulo} className="grid border-l border-t border-white/15" style={{ gridTemplateColumns: `repeat(${opcoes.length > 4 ? 3 : opcoes.length}, minmax(0, 1fr))` }}>
        {opcoes.map((o) => {
          const ativo = o === valor;
          return (
            <button
              key={String(o)}
              type="button"
              aria-pressed={ativo}
              onClick={() => aoMudar(o)}
              className={`-ml-px -mt-px border border-white/15 px-[clamp(0.75rem,1.2vw,1.25rem)] py-[clamp(0.6rem,1.4vh,0.9rem)] font-titulo text-[clamp(1rem,min(1.3vw,2.3vh),1.4rem)] font-semibold tracking-[0.02em] transition-colors ${
                ativo ? "relative z-[1] border-[#5FD3FF] bg-[#5FD3FF]/[0.08] text-[#5FD3FF]" : "text-white/70 hover:bg-white/[0.04] hover:text-white"
              }`}
            >
              {nome(o)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Número grande com rótulo pequeno. */
function Numero({ rotulo, valor, destaque = false }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className="border-t border-white/12 pt-[clamp(0.6rem,1.5vh,1rem)]">
      <p className="ap-pequeno text-white/55">{rotulo}</p>
      <p className={`ap-num mt-1 text-[clamp(1.6rem,min(2.6vw,4.6vh),3rem)] leading-none ${destaque ? "text-[#5FD3FF]" : "text-white"}`}>{valor}</p>
    </div>
  );
}

/** Valor acumulado recebido mês a mês (0 a 60), com a linha do valor investido e o mês de recuperação. */
/** Tela estreita (celular): o gráfico usa outra proporção para o texto continuar legível. */
function useEstreito() {
  const [estreito, setEstreito] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const ver = () => setEstreito(mq.matches);
    ver();
    mq.addEventListener("change", ver);
    return () => mq.removeEventListener("change", ver);
  }, []);
  return estreito;
}

function Grafico({ linha, cenario }: { linha: Linha; cenario: Cenario }) {
  const estreito = useEstreito();
  const W = estreito ? 360 : 640, H = estreito ? 300 : 330, E = estreito ? 52 : 62, Dir = 10, T = 44, B = 40;
  const recompra = RECOMPRA * linha.totens;
  const fim60 = linha.mes * 60;
  const maxY = Math.max(linha.total, linha.investimento) * 1.08;
  const x = (m: number) => E + (m / 60) * (W - E - Dir);
  const y = (v: number) => T + (1 - v / maxY) * (H - T - B);
  const passo = maxY > 300000 ? 100000 : maxY > 150000 ? 50000 : 25000;
  const marcas = Array.from({ length: Math.floor(maxY / passo) + 1 }, (_, i) => i * passo);
  const rec = linha.recuperaMeses;
  const pontos = Array.from({ length: 61 }, (_, m) => `${x(m).toFixed(1)},${y(linha.mes * m).toFixed(1)}`).join(" ");
  const rx = x(rec), ry = y(linha.investimento);
  return (
    <figure className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Valor acumulado recebido em 60 meses, ${NOME_CENARIO[cenario]}, investimento de ${mil(linha.investimento)}: chega a ${reais(fim60)} em 60 meses e, com a recompra dos totens (${reais(recompra)}), a ${reais(linha.total)}; o investimento é recuperado em ${linha.recupera}.`}>
        {marcas.map((v) => (
          <g key={v}>
            <line x1={E} x2={W - Dir} y1={y(v)} y2={y(v)} stroke="rgb(255 255 255 / 0.08)" strokeWidth="1" />
            <text x={E - 10} y={y(v) + 4} textAnchor="end" className="fill-white/45" style={{ font: "500 12px var(--font-barlow), sans-serif" }}>
              {v === 0 ? "0" : `${BRL.format(v / 1000)} mil`}
            </text>
          </g>
        ))}
        {(estreito ? [0, 12, 36, 60] : [0, 12, 24, 36, 48, 60]).map((m) => (
          <text key={m} x={x(m)} y={H - B + 22} textAnchor={m === 60 ? "end" : "middle"} className="fill-white/45" style={{ font: "500 12px var(--font-barlow), sans-serif" }}>
            {m === 0 ? "0" : `${m} m`}
          </text>
        ))}
        {/* investido */}
        <line x1={E} x2={W - Dir} y1={ry} y2={ry} stroke="rgb(255 255 255 / 0.55)" strokeWidth="1" strokeDasharray="5 5" />
        <text x={W - Dir} y={ry - 8} textAnchor="end" className="fill-white/70" style={{ font: "500 12px var(--font-barlow), sans-serif" }}>
          Investido: {reais(linha.investimento)}
        </text>
        {/* acumulado */}
        <polyline points={pontos} fill="none" stroke="#5FD3FF" strokeWidth="2" strokeLinejoin="round" />
        {/* recuperação */}
        <line x1={rx} x2={rx} y1={ry} y2={H - B} stroke="#5FD3FF" strokeWidth="1" strokeDasharray="2 4" opacity="0.7" />
        <rect x={rx - 4} y={ry - 4} width="8" height="8" fill="#000" stroke="#5FD3FF" strokeWidth="1.5" />
        <text x={rx + 10} y={ry + 20} className="fill-[#5FD3FF]" style={{ font: "600 13px var(--font-barlow), sans-serif" }}>
          Recupera em {linha.recupera}
        </text>
        {/* degrau da recompra no mês 60 */}
        <line x1={x(60)} x2={x(60)} y1={y(fim60)} y2={y(linha.total)} stroke="#fff" strokeWidth="2.5" />
        <line x1={x(60) - 7} x2={x(60)} y1={y(linha.total)} y2={y(linha.total)} stroke="#fff" strokeWidth="2.5" />
        <text x={x(60)} y={y(linha.total) - 28} textAnchor="end" className="fill-white" style={{ font: "600 13px var(--font-barlow), sans-serif" }}>
          {reais(linha.total)} no contrato
        </text>
        <text x={x(60)} y={y(linha.total) - 12} textAnchor="end" className="fill-white/70" style={{ font: "500 12px var(--font-barlow), sans-serif" }}>
          inclui recompra dos totens: {reais(recompra)}
        </text>
      </svg>
      <figcaption className="ap-pequeno mt-2 flex flex-wrap gap-x-6 gap-y-1 text-white/55">
        <span className="flex items-center gap-2"><span aria-hidden className="h-[2px] w-5 bg-[#5FD3FF]" /> Valor acumulado recebido</span>
        <span className="flex items-center gap-2"><span aria-hidden className="w-5 border-t border-dashed border-white/60" /> Valor investido</span>
        <span className="flex items-center gap-2"><span aria-hidden className="h-3 w-[2.5px] bg-white" /> Recompra dos totens</span>
      </figcaption>
    </figure>
  );
}

function Tabela({ cenario }: { cenario: Cenario }) {
  return (
    <div className="min-w-0">
      <p className="ap-rotulo mb-3 text-white/80">Cenário {NOME_CENARIO[cenario]}</p>
      <p className="ap-pequeno mb-2 text-white/45 sm:hidden">Deslize a tabela para o lado para ver todas as colunas.</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] border-collapse text-left text-[clamp(0.8rem,min(0.95vw,1.75vh),1.05rem)]">
          <thead>
            <tr className="border-b border-white/25 text-white/55">
              {["Investimento", "Totens", "Por mês", "Recupera em", "36 meses", "Total do contrato (60 meses + recompra)", "% a mais do que o investido"].map((h) => (
                <th key={h} scope="col" className="py-2 pr-3 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="ap-num font-medium">
            {TABELAS[cenario].map((l) => (
              <tr key={l.investimento} className="border-b border-white/10">
                <th scope="row" className="py-2 pr-3 font-semibold text-white">{reais(l.investimento)}</th>
                <td className="py-2 pr-3 text-white/80">{l.totens}</td>
                <td className="py-2 pr-3 text-white">{reais(l.mes)}</td>
                <td className="py-2 pr-3 text-white/80">{l.recupera}</td>
                <td className="py-2 pr-3 text-white/80">{reais(l.m36)}</td>
                <td className="py-2 pr-3 text-white">{reais(l.total)}</td>
                <td className="py-2 text-[#5FD3FF]">{l.mais}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function Proposta() {
  const atual = useNavegacao(TOTAL);
  const [investimento, setInvestimento] = useState(50000);
  const [cenario, setCenario] = useState<Cenario>("privados");
  const linha = TABELAS[cenario].find((l) => l.investimento === investimento)!;

  return (
    <>
      <noscript>
        <style>{`.ap-in,.ap-fade,.ap-acende,.ap-linha-x,.ap-linha-y{opacity:1!important;transform:none!important}`}</style>
      </noscript>
      <Moldura atual={atual} total={TOTAL} />

      <main>
        {/* 1 · Capa */}
        <Slide id="capa" rotulo="Capa">
          <div aria-hidden className="ap-grade" />
          <div aria-hidden className="ap-fade pointer-events-none absolute inset-[clamp(1.25rem,5vh,3.5rem)]" style={d(600)}>
            <span className="absolute left-0 top-0 h-6 w-6 border-l border-t border-white/25" />
            <span className="absolute right-0 top-0 h-6 w-6 border-r border-t border-white/25" />
            <span className="absolute bottom-0 left-0 h-6 w-6 border-b border-l border-white/25" />
            <span className="absolute bottom-0 right-0 h-6 w-6 border-b border-r border-white/25" />
          </div>
          <div className="ap-margem relative grid items-center gap-x-[5vw] gap-y-10 lg:grid-cols-[1.25fr_0.75fr]">
            <div>
              <span className="ap-in inline-block" style={d(0)}>
                <LogoAIPNome logo="h-[clamp(1.9rem,5.5vh,3.75rem)]" nome="text-[clamp(0.45rem,1vh,0.75rem)]" />
              </span>
              <h1 className="ap-in ap-titulo mt-[clamp(2rem,7vh,4.5rem)] max-w-[14ch]" style={d(150)}>
                Parceria em Totens AIP
              </h1>
              <p className="ap-in mt-4 font-titulo text-[clamp(1.35rem,min(2.2vw,3.8vh),2.5rem)] font-semibold text-[#5FD3FF]" style={d(260)}>
                Proposta exclusiva para Luiz
              </p>
              <p className="ap-in ap-texto mt-[clamp(1rem,3vh,2rem)] max-w-[40ch]" style={d(360)}>
                Você adquire os totens. A AIP instala, opera e paga a locação todo mês.
              </p>
              <div className="ap-in ap-pequeno mt-[clamp(1.5rem,5vh,3rem)] inline-block border-t border-white/15 pt-4 text-white/80" style={d(480)}>
                <Selo>Condição especial válida até sexta-feira, 11/12/2026.</Selo>
              </div>
            </div>
            <div className="ap-fade relative mx-auto hidden w-full max-w-[22rem] lg:block" style={d(300)}>
              <Image src="/site/media/totem-tres-quartos.jpg" alt="Totem de segurança AIP" width={1408} height={1760} priority className="h-auto w-full" sizes="22rem" />
            </div>
          </div>
        </Slide>

        {/* 2 · Como funciona */}
        <Slide id="como-funciona" rotulo="Como funciona">
          <div className="ap-margem">
            <Rotulo>Como funciona</Rotulo>
            <h2 className="ap-in ap-titulo-m max-w-[22ch]" style={d(80)}>
              Os totens são seus. A operação é da AIP.
            </h2>
            <ol className="mt-[clamp(2rem,7vh,4.5rem)] grid gap-px border border-white/10 bg-white/10 sm:grid-cols-2 lg:grid-cols-4">
              {PASSOS.map((p, i) => (
                <li key={p.titulo} className="ap-in bg-black p-[clamp(1.1rem,2.6vh,2rem)]" style={d(220 + i * 110)}>
                  <p className="ap-num text-[clamp(2rem,min(3.4vw,6vh),4rem)] leading-none text-[#5FD3FF]">{dois(i + 1)}</p>
                  <p className="mt-[clamp(1rem,3vh,2rem)] font-titulo text-[clamp(1.35rem,min(1.9vw,3.3vh),2.1rem)] font-semibold leading-[1.1]">{p.titulo}</p>
                  <p className="ap-pequeno mt-2 text-white/70">{p.texto}</p>
                </li>
              ))}
            </ol>
          </div>
        </Slide>

        {/* 3 · O totem */}
        <Slide id="o-totem" rotulo="O totem">
          <div className="ap-margem grid items-center gap-x-[5vw] gap-y-10 lg:grid-cols-[0.8fr_1.2fr]">
            <div className="ap-fade mx-auto w-full max-w-[18rem] lg:max-w-[24rem]" style={d(150)}>
              <Image src="/site/media/totem-tres-quartos.jpg" alt="Totem de segurança AIP com câmeras e sirene" width={1408} height={1760} className="h-auto w-full" sizes="(min-width: 1024px) 24rem, 18rem" />
            </div>
            <div>
              <Rotulo>O totem</Rotulo>
              <h2 className="ap-in ap-titulo-m max-w-[18ch]" style={d(80)}>
                Câmeras, inteligência artificial e sirene em um só equipamento.
              </h2>
              <p className="ap-in ap-texto mt-[clamp(1rem,3vh,2rem)] max-w-[40ch]" style={d(200)}>
                Totem de segurança com câmeras, inteligência artificial e sirene, instalado em feiras, comércios e espaços públicos.
              </p>
              <ul className="mt-[clamp(1.25rem,4vh,2.5rem)] border-b border-white/10">
                {["Valor por totem: R$ 5.000", "O totem é seu: a AIP aluga e opera"].map((t, i) => (
                  <li key={t} className="ap-in ap-item flex gap-4 border-t border-white/10 py-[clamp(0.6rem,1.6vh,1rem)] text-white/85" style={d(320 + i * 90)}>
                    <Marca />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Slide>

        {/* 4 · Valores da locação */}
        <Slide id="valores" rotulo="Valores da locação">
          <div className="ap-margem">
            <Rotulo>Valores da locação</Rotulo>
            <h2 className="ap-in ap-titulo-m max-w-[24ch]" style={d(80)}>
              Valor mensal por totem instalado.
            </h2>
            <div className="mt-[clamp(2rem,6vh,4rem)] grid gap-[clamp(1rem,2vw,2rem)] md:grid-cols-2">
              {(
                [
                  { cenario: "Clientes privados", abaixo: 270, acima: 290 },
                  { cenario: "Municípios (prefeituras)", abaixo: 370, acima: 390 },
                ] as const
              ).map((c, i) => (
                <div key={c.cenario} className="ap-in border border-white/15 p-[clamp(1.25rem,3vh,2.25rem)]" style={d(220 + i * 140)}>
                  <p className="ap-rotulo text-white/80">{c.cenario}</p>
                  <div className="mt-[clamp(1rem,3vh,1.75rem)] grid grid-cols-2 gap-[clamp(1rem,2vw,2rem)]">
                    <div className="border-t border-white/12 pt-3">
                      <p className="ap-num text-[clamp(2.25rem,min(3.8vw,6.6vh),4.25rem)] leading-none">{reais(c.abaixo)}</p>
                      <p className="ap-pequeno mt-2 text-white/60">por totem/mês · investimentos de R$ 25 mil a R$ 49 mil</p>
                    </div>
                    <div className="border-t border-[#5FD3FF]/60 pt-3">
                      <p className="ap-num text-[clamp(2.25rem,min(3.8vw,6.6vh),4.25rem)] leading-none text-[#5FD3FF]">{reais(c.acima)}</p>
                      <p className="ap-pequeno mt-2 text-white/60">por totem/mês · a partir de R$ 50 mil</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <p className="ap-in ap-pequeno mt-[clamp(1.25rem,3.5vh,2.25rem)] max-w-[70ch] text-white/65" style={d(560)}>
              Os totens instalados em contratos com municípios passam automaticamente para o valor de município, enquanto estiverem nesse contrato.
            </p>
          </div>
        </Slide>

        {/* 5 · Clientes em negociação */}
        <Slide id="clientes" rotulo="Clientes em negociação">
          <div className="ap-margem">
            <Rotulo>Clientes em negociação</Rotulo>
            <div className="grid items-end gap-x-[5vw] gap-y-4 lg:grid-cols-[0.8fr_1.2fr]">
              <h2 className="ap-in ap-titulo-m max-w-[16ch]" style={d(80)}>
                Clientes em negociação
              </h2>
              <p className="ap-in ap-pequeno max-w-[62ch] text-white/70" style={d(180)}>
                Estes são os clientes para os quais a AIP está montando propostas de implantação dos totens e do sistema de inteligência. As negociações estão em andamento, com previsão de fechamento nas próximas semanas.
              </p>
            </div>
            <ul className="mt-[clamp(1.5rem,4.5vh,3rem)] grid grid-cols-2 gap-px border border-white/10 bg-white/10 md:grid-cols-3">
              {CLIENTES.map((c, i) => (
                <li key={c.nome} className="ap-in flex flex-col bg-black p-[clamp(0.9rem,2.2vh,1.5rem)]" style={d(260 + i * 80)}>
                  <div className="flex h-[clamp(3.5rem,8vh,5.25rem)] items-center">
                    {c.logo ? (
                      // eslint-disable-next-line @next/next/no-img-element -- logos de clientes, arquivos prontos, sem otimização
                      <img src={c.logo} alt={c.nome} className="h-full w-full max-w-[12rem] object-contain object-left" draggable={false} />
                    ) : (
                      <span className="font-titulo text-[clamp(1.6rem,min(2.6vw,4.4vh),2.6rem)] font-bold tracking-[0.06em] text-white">{c.nome}</span>
                    )}
                  </div>
                  <p className="mt-[clamp(0.7rem,1.8vh,1.1rem)] border-t border-white/10 pt-[clamp(0.6rem,1.4vh,0.9rem)] font-titulo text-[clamp(1.05rem,min(1.4vw,2.5vh),1.5rem)] font-semibold leading-tight">{c.nome}</p>
                  <p className="ap-pequeno mt-1 text-white/60">{c.linha}</p>
                  {c.destaque && (
                    <div className="ap-pequeno mt-[clamp(0.6rem,1.5vh,1rem)] text-white/85">
                      <Selo>Potencial de 44 municípios</Selo>
                      <p className="mt-1 pl-5 text-white/55">Contratos no valor de locação de município: R$ 370/R$ 390 por totem/mês.</p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </Slide>

        {/* 6 · Simulador */}
        <Slide id="simulador" rotulo="Simulador de projeção">
          <div className="ap-margem">
            <Rotulo>Simulador de projeção</Rotulo>
            <div className="grid gap-x-[4vw] gap-y-8 lg:grid-cols-[0.95fr_1.05fr]">
              <div className="ap-in space-y-[clamp(1rem,2.6vh,1.75rem)]" style={d(80)}>
                <Seletor rotulo="Valor investido" opcoes={TABELAS.privados.map((l) => l.investimento)} valor={investimento} aoMudar={setInvestimento} nome={mil} />
                <Seletor rotulo="Cenário" opcoes={["privados", "municipios"] as Cenario[]} valor={cenario} aoMudar={setCenario} nome={(c) => NOME_CENARIO[c]} />
                <div className="grid grid-cols-2 gap-x-[clamp(1rem,2vw,2rem)] gap-y-[clamp(0.9rem,2.2vh,1.5rem)] sm:grid-cols-3" aria-live="polite">
                  <Numero rotulo="Totens" valor={String(linha.totens)} />
                  <Numero rotulo="Valor recebido por mês" valor={reais(linha.mes)} destaque />
                  <Numero rotulo="Recupera o investimento em" valor={linha.recupera} />
                  <Numero rotulo="Total recebido em 36 meses" valor={reais(linha.m36)} />
                  <Numero rotulo="Total do contrato (60 meses + recompra)" valor={reais(linha.total)} />
                  <Numero rotulo="% a mais do que o investido" valor={linha.mais} destaque />
                </div>
              </div>
              <div className="ap-in self-end" style={d(220)}>
                <p className="ap-pequeno mb-2 text-white/55">Valor acumulado recebido, mês a mês</p>
                <Grafico linha={linha} cenario={cenario} />
              </div>
            </div>
          </div>
        </Slide>

        {/* 6 · Tabelas */}
        <Slide id="tabelas" rotulo="Tabelas de projeção">
          <div className="ap-margem">
            <Rotulo>Projeções para consulta</Rotulo>
            <h2 className="ap-in ap-titulo-p max-w-[28ch]" style={d(80)}>
              Retorno estimado por valor investido. Totem: R$ 5.000.
            </h2>
            <div className="ap-in mt-[clamp(1.5rem,4.5vh,3rem)] grid gap-[clamp(1.75rem,4vh,3rem)] xl:grid-cols-2 xl:gap-x-[3vw]" style={d(220)}>
              <Tabela cenario="privados" />
              <Tabela cenario="municipios" />
            </div>
            <p className="ap-in mt-[clamp(1.25rem,3.5vh,2.25rem)] max-w-[90ch] text-[clamp(0.8rem,min(0.9vw,1.6vh),0.95rem)] leading-relaxed text-white/50" style={d(360)}>
              {NOTA}
            </p>
          </div>
        </Slide>

        {/* 7 · Condições */}
        <Slide id="condicoes" rotulo="Condições">
          <div className="ap-margem grid gap-x-[5vw] gap-y-8 lg:grid-cols-[0.7fr_1.3fr]">
            <div>
              <Rotulo>Condições</Rotulo>
              <h2 className="ap-in ap-titulo-m max-w-[14ch]" style={d(80)}>
                Como a locação funciona no dia a dia.
              </h2>
            </div>
            <ol className="border-b border-white/10">
              {CONDICOES.map((t, i) => (
                <li key={t} className="ap-in ap-pequeno flex gap-[clamp(0.9rem,1.5vw,1.5rem)] border-t border-white/10 py-[clamp(0.6rem,1.6vh,1rem)] text-white/85" style={d(160 + i * 70)}>
                  <span className="ap-num w-7 shrink-0 text-[#5FD3FF]">{dois(i + 1)}</span>
                  <span>{t}</span>
                </li>
              ))}
            </ol>
          </div>
        </Slide>

        {/* 8 · Benefícios exclusivos */}
        <Slide id="beneficios" rotulo="Benefícios exclusivos">
          <div className="ap-margem">
            <Rotulo>Benefícios exclusivos</Rotulo>
            <h2 className="ap-in ap-titulo-m max-w-[22ch]" style={d(80)}>
              Acompanhamento próximo e prioridade nos próximos lotes.
            </h2>
            <div className="mt-[clamp(2rem,6vh,4rem)] grid gap-px border border-white/10 bg-white/10 md:grid-cols-2">
              {[
                { titulo: "Painel do investidor", texto: "Acompanhe seus totens no mapa, o status de cada um e os valores recebidos." },
                { titulo: "Preferência nos próximos lotes", texto: "Prioridade para adquirir novos totens nas mesmas condições." },
              ].map((b, i) => (
                <div key={b.titulo} className="ap-in bg-black p-[clamp(1.25rem,3vh,2.25rem)]" style={d(220 + i * 140)}>
                  <span aria-hidden className="block h-2 w-2 bg-[#5FD3FF]" />
                  <p className="mt-[clamp(1rem,3vh,1.75rem)] font-titulo text-[clamp(1.5rem,min(2.2vw,3.8vh),2.4rem)] font-semibold leading-[1.1]">{b.titulo}</p>
                  <p className="ap-texto mt-2 max-w-[36ch]">{b.texto}</p>
                </div>
              ))}
            </div>
          </div>
        </Slide>

        {/* 9 · Fechamento (apresentação pessoal: sem botão, link ou formulário) */}
        <Slide id="fechamento" rotulo="Fechamento" className="text-center">
          <div aria-hidden className="ap-grade" />
          <div className="ap-margem relative">
            <p className="ap-in ap-titulo-m mx-auto max-w-[24ch]" style={d(100)}>
              Na segunda-feira iniciamos a operação com a Fundac (Feira da Sulanca).
            </p>
            <div className="ap-in ap-texto mt-[clamp(1.25rem,4vh,2.5rem)] flex justify-center" style={d(260)}>
              <Selo>Condição especial válida até sexta-feira, 11/12/2026.</Selo>
            </div>
            <div className="ap-in mt-[clamp(2.5rem,8vh,5rem)] flex justify-center" style={d(420)}>
              <LogoAIPNome logo="h-[clamp(1.6rem,4.4vh,3rem)]" nome="text-[clamp(0.45rem,0.85vh,0.62rem)]" />
            </div>
            <p className="ap-fade mx-auto mt-[clamp(2.5rem,8vh,5rem)] max-w-[80ch] text-[clamp(0.75rem,min(0.85vw,1.5vh),0.9rem)] leading-relaxed text-white/45" style={d(600)}>
              {NOTA}
            </p>
          </div>
        </Slide>
      </main>
    </>
  );
}
