"use client";

import { useEffect, useRef, useState } from "react";
import { Deteccao, Foto, Hud, TelaInclinada, noRecorte, useVisivel, type Caixa } from "./FotoIA";

/*
 * Linha do tempo de uma ocorrência fictícia, com imagens reais.
 * A IA detecta a pessoa assim que ela entra (etapa 1), outra câmera continua
 * acompanhando (etapa 2), o alerta chega no celular (3), o responsável confirma (4)
 * e tudo fica registrado (5). No computador o quadro fica fixo ao lado e troca de
 * imagem com a rolagem; no celular cada etapa tem a sua imagem logo abaixo do texto.
 */

type Passo = { hora: string; texto: string };
export type CenaComo = {
  cam1: string;
  cam2: string;
  alerta: string;
  roupa: string;
  movimento: string;
  app: string;
  agora: string;
  local: string;
  confirmado: string;
  acionado: string;
  ficha: string;
  locais: string[];
  enviado: string;
  confirmadoAs: string;
};

const M = "/site/media/fortaleza-360-";
const Q = 4 / 3; // proporção do quadro

// posições da pessoa, em % da imagem inteira
export const PESSOA_1: Caixa = [36.5, 32.9, 7.8, 27.9];
export const PESSOA_2: Caixa = [35.1, 15.3, 10.8, 32];
export const PESSOA_OCORRENCIA: Caixa = [41, 40.3, 29.3, 53.5];
const TELA: [[number, number], [number, number], [number, number], [number, number]] = [
  [25.4, 8.2],
  [56.8, 5.6],
  [64.5, 90.4],
  [32.4, 96],
];

function Aviso({ texto }: { texto: string }) {
  return (
    <div className="f3-rotulo-ia pointer-events-none absolute bottom-[4%] left-[2.2%] flex items-center gap-[0.55em] border border-[#f5b544]/60 bg-black/70 px-[0.8em] py-[0.5em] text-[max(11px,1.7cqw)] leading-none text-[#f5b544] backdrop-blur-[2px]" aria-hidden>
      <span className="f3-pisca h-[0.55em] w-[0.55em] rounded-full bg-[#f5b544]" />
      {texto}
    </div>
  );
}

/** Miniatura com a marcação da IA (recorte 4:3 acompanhado). */
function Mini({ src, asp, caixa, rotulo, embaixo }: { src: string; asp: number; caixa: Caixa; rotulo: string; embaixo?: boolean }) {
  return (
    <div className="relative w-full overflow-hidden" style={{ aspectRatio: "4 / 3" }}>
      <img src={`${src}-p.webp`} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      <Deteccao caixa={noRecorte(caixa, asp, 4 / 3)} rotulo={rotulo} mini embaixo={embaixo} />
    </div>
  );
}

function Quadro({ etapa, ativo, passos, pessoa, cena }: { etapa: number; ativo: boolean; passos: Passo[]; pessoa: string; cena: CenaComo }) {
  // a chave muda a cada ativação para a marcação fechar de novo
  const k = ativo ? "a" : "i";
  if (etapa === 0)
    return (
      <Foto src={`${M}etapa-1`} aspImagem={1548 / 1161} aspQuadro={Q} camada={<Deteccao key={k} caixa={PESSOA_1} rotulo={pessoa} ativo={ativo} />}>
        <Hud camera={cena.cam1} hora={passos[0].hora} />
        {ativo && <Aviso key={k} texto={cena.alerta} />}
      </Foto>
    );
  if (etapa === 1)
    return (
      <Foto src={`${M}etapa-2`} aspImagem={1552 / 1164} aspQuadro={Q} camada={<Deteccao key={k} caixa={PESSOA_2} rotulo={pessoa} ativo={ativo} lado={[cena.roupa, cena.movimento]} embaixo />}>
        <Hud camera={cena.cam2} hora={passos[1].hora} />
      </Foto>
    );
  if (etapa === 2)
    return (
      <Foto
        src={`${M}etapa-3`}
        aspImagem={4 / 3}
        aspQuadro={Q}
        camada={
          <TelaInclinada cantos={TELA} largura={390} altura={818}>
            <div className="absolute inset-0 overflow-hidden rounded-[46px]">
              <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/30" />
              <p className="absolute inset-x-0 top-[120px] text-center text-[84px] font-light leading-none tracking-[-0.03em] text-white/85">02:14</p>
              {ativo && (
                <div key={k} className="f3-notifica absolute inset-x-[16px] top-[250px] rounded-[26px] bg-[#1c1f26]/90 p-[16px] text-white shadow-[0_12px_40px_rgb(0_0_0/0.5)] backdrop-blur">
                  <div className="flex items-center gap-[10px]">
                    <img src="/site/aip-icone-192.png" alt="" className="h-[30px] w-[30px] rounded-[8px]" />
                    <span className="flex-1 text-[15px] uppercase tracking-[0.04em] text-white/60">{cena.app}</span>
                    <span className="text-[15px] text-white/50">{cena.agora}</span>
                  </div>
                  <p className="mt-[12px] text-[21px] font-semibold leading-tight">{cena.alerta}</p>
                  <p className="mt-[4px] text-[17px] text-white/70">
                    {cena.local} · {passos[2].hora}
                  </p>
                  <div className="mt-[12px] overflow-hidden rounded-[14px] [container-type:inline-size]">
                    <div className="relative w-full" style={{ aspectRatio: "4 / 3" }}>
                      <img src={`${M}etapa-1-p.webp`} alt="" className="absolute inset-0 h-full w-full object-cover" />
                      <Deteccao caixa={noRecorte(PESSOA_1, 1548 / 1161, 4 / 3)} rotulo={pessoa} mini />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </TelaInclinada>
        }
      >
        <Hud hora={passos[2].hora} />
      </Foto>
    );
  if (etapa === 3)
    return (
      <Foto src={`${M}etapa-4`} aspImagem={4 / 3} aspQuadro={Q}>
        <Hud hora={passos[3].hora} />
        {ativo && (
          <div key={k} className="f3-rotulo-ia pointer-events-none absolute bottom-[5%] left-[3%] flex items-center gap-[0.8em] border border-white/25 bg-black/75 px-[1em] py-[0.8em] text-[max(11px,1.7cqw)] backdrop-blur-[2px]" aria-hidden>
            <span className="flex h-[2.2em] w-[2.2em] shrink-0 items-center justify-center rounded-full bg-[#5fd3ff]">
              <svg viewBox="0 0 16 16" className="h-[1.1em] w-[1.1em]" fill="none" stroke="#000" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 8.5l3.2 3.2L13 5" />
              </svg>
            </span>
            <span className="leading-tight">
              <span className="block font-semibold text-white">{cena.confirmado}.</span>
              <span className="block text-white/75">{cena.acionado}</span>
            </span>
          </div>
        )}
      </Foto>
    );
  // 5. ficha da ocorrência, feita em código
  const fotos: { src: string; asp: number; caixa: Caixa; hora: string }[] = [
    { src: `${M}etapa-1`, asp: 1548 / 1161, caixa: PESSOA_1, hora: "02:14:03" },
    { src: `${M}etapa-2`, asp: 1552 / 1164, caixa: PESSOA_2, hora: "02:14:04" },
    { src: `${M}ocorrencia-foto`, asp: 16 / 9, caixa: PESSOA_OCORRENCIA, hora: "02:15:10" },
  ];
  return (
    <div className="relative w-full overflow-hidden bg-[#0a0b0d] [container-type:inline-size]" style={{ aspectRatio: String(Q) }}>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_0%,rgb(95_211_255/0.10),transparent_60%)]" />
      <div key={k} className={`absolute inset-0 flex flex-col p-[5.5%] ${ativo ? "f3-rotulo-ia" : ""}`}>
        <div className="flex items-center justify-between font-[family-name:var(--sh-mono)] text-[max(9px,1.5cqw)] uppercase tracking-[0.16em] text-white/50">
          <span className="flex items-center gap-[0.6em]">
            <span className="h-[0.6em] w-[0.6em] border border-[#5fd3ff]" />
            {cena.ficha}
          </span>
          <span>CAM 04 · 05 · 07</span>
        </div>
        <p className="mt-[3.5%] text-[max(16px,3.6cqw)] font-light leading-tight tracking-[-0.02em] text-white">{cena.alerta}</p>
        <div className="mt-[5%] grid grid-cols-3 gap-[2.5%]">
          {fotos.map((f, i) => (
            <div key={f.src}>
              <div className="border border-white/12">
                <Mini src={f.src} asp={f.asp} caixa={f.caixa} rotulo={pessoa} embaixo={i === 1} />
              </div>
              <p className="mt-[0.6em] font-[family-name:var(--sh-mono)] text-[max(9px,1.45cqw)] tracking-[0.1em] text-[#5fd3ff]">{f.hora}</p>
              <p className="text-[max(10px,1.6cqw)] leading-tight text-white/80">{cena.locais[i]}</p>
            </div>
          ))}
        </div>
        <div className="mt-auto grid gap-[0.7em] border-t border-white/10 pt-[4%] text-[max(10px,1.75cqw)] text-white/85">
          <p className="flex items-center gap-[0.7em]">
            <span className="h-[0.55em] w-[0.55em] rounded-full bg-[#f5b544]" />
            {cena.enviado} <span className="font-[family-name:var(--sh-mono)] text-white">02:14:06</span>
          </p>
          <p className="flex items-center gap-[0.7em]">
            <span className="h-[0.55em] w-[0.55em] rounded-full bg-[#5fd3ff]" />
            {cena.confirmadoAs} <span className="font-[family-name:var(--sh-mono)] text-white">02:14:30</span>
          </p>
        </div>
      </div>
    </div>
  );
}

/** Versão do celular: a imagem da etapa aparece logo abaixo do texto e a marcação fecha quando ela entra na tela. */
function QuadroCelular(props: { etapa: number; passos: Passo[]; pessoa: string; cena: CenaComo; simulacao: string }) {
  const [ref, visivel] = useVisivel<HTMLDivElement>(0.45);
  return (
    <div ref={ref} className="mt-6 lg:hidden">
      <div className="border border-white/10">
        <Quadro etapa={props.etapa} ativo={visivel} passos={props.passos} pessoa={props.pessoa} cena={props.cena} />
      </div>
      <p className="mt-2.5 font-[family-name:var(--sh-mono)] text-[0.625rem] uppercase tracking-[0.16em] text-white/40">{props.simulacao}</p>
    </div>
  );
}

export default function LinhaDoTempo({ passos, registroRotulo, registro, simulacao, pessoa, cena }: { passos: Passo[]; registroRotulo: string; registro: string; simulacao: string; pessoa: string; cena: CenaComo }) {
  const lista = useRef<HTMLOListElement>(null);
  const [progresso, setProgresso] = useState(1);
  const [ativos, setAtivos] = useState(1);

  useEffect(() => {
    const el = lista.current;
    if (!el) return;
    let quadro = 0;
    const medir = () => {
      quadro = 0;
      const r = el.getBoundingClientRect();
      const alvo = window.innerHeight * 0.58; // linha de leitura
      const v = (alvo - r.top) / r.height;
      setProgresso(Math.min(Math.max(v, 0), 1));
      const itens = Array.from(el.querySelectorAll<HTMLElement>("[data-passo]"));
      setAtivos(itens.filter((i) => i.getBoundingClientRect().top + 12 < alvo).length);
    };
    const pedir = () => {
      if (!quadro) quadro = requestAnimationFrame(medir);
    };
    medir();
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", pedir);
    return () => {
      window.removeEventListener("scroll", pedir);
      window.removeEventListener("resize", pedir);
      if (quadro) cancelAnimationFrame(quadro);
    };
  }, []);

  const total = passos.length + 1;
  const etapa = Math.max(0, Math.min(ativos - 1, total - 1));
  const itens = [...passos.map((p) => ({ rotulo: p.hora, texto: p.texto, mono: true })), { rotulo: registroRotulo, texto: registro, mono: false }];

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
      {/* computador: quadro fixo ao lado, troca de imagem com a etapa */}
      <div className="order-2 hidden lg:block">
        <div className="lg:sticky lg:top-[calc(50vh-15rem)]">
          <div className="relative border border-white/10 bg-[#08090a]">
            {itens.map((_, i) => (
              <div key={i} className={`transition-opacity duration-700 ease-out ${i === 0 ? "relative" : "absolute inset-0"} ${i === etapa ? "opacity-100" : "pointer-events-none opacity-0"}`} aria-hidden={i !== etapa}>
                <Quadro etapa={i} ativo={i === etapa} passos={passos} pessoa={pessoa} cena={cena} />
              </div>
            ))}
          </div>
          <p className="mt-3 font-[family-name:var(--sh-mono)] text-[0.6875rem] uppercase tracking-[0.16em] text-white/45">{simulacao}</p>
        </div>
      </div>

      <ol ref={lista} className="relative order-1 lg:py-[12vh]">
        {/* trilho e preenchimento */}
        <span aria-hidden className="absolute bottom-0 left-[0.4375rem] top-0 w-px bg-white/12" />
        <span aria-hidden className="absolute left-[0.4375rem] top-0 w-px bg-[#5fd3ff]" style={{ height: `${progresso * 100}%` }} />
        {itens.map((p, i) => {
          const passou = i < ativos;
          const atual = i === etapa;
          const ultimo = i === itens.length - 1;
          return (
            <li key={p.rotulo} data-passo className={`relative pl-10 ${ultimo ? "" : "pb-14 sm:pb-20 lg:pb-[22vh]"}`}>
              <span aria-hidden className={`f3-transicao absolute left-0 top-1.5 h-[0.9375rem] w-[0.9375rem] border transition-colors duration-300 ${ultimo ? "" : "rounded-full"} ${passou ? "border-[#5fd3ff] bg-[#5fd3ff]" : "border-white/30 bg-black"}`} />
              <p className={`f3-transicao font-[family-name:var(--sh-mono)] text-sm tracking-[0.14em] transition-colors duration-300 ${p.mono ? "" : "uppercase"} ${atual ? "text-[#5fd3ff]" : "text-white/40"}`}>{p.rotulo}</p>
              <p className={`f3-transicao mt-3 max-w-[30rem] text-2xl font-light leading-snug transition-colors duration-300 sm:text-[1.75rem] ${atual ? "text-white" : "text-white/35 max-lg:text-white/80"}`}>{p.texto}</p>
              <QuadroCelular etapa={i} passos={passos} pessoa={pessoa} cena={cena} simulacao={simulacao} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
