"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { d } from "../_compartilhado/slide";

/*
 * Outras redes: o valor em reais por R$ 100 mil de perda (calculado da
 * porcentagem que cada rede divulgou) e o print real de cada matéria.
 * Os prints são capturas das páginas originais (só recortadas), em
 * public/proposta/bonanza-checkout/noticias/. Nada de valor inventado.
 */

const PASTA = "/proposta/bonanza-checkout/noticias";

type Rede = {
  nome: string;
  local: string;
  numero: string;
  texto: string;
  menor?: string;
  destaque?: { texto: string; nota: string };
  print: string;
  site: string;
  traducao?: string;
  fonte: string;
};

const REDES: Rede[] = [
  {
    nome: "Nilo Supermercados",
    local: "MT e GO",
    numero: "Mais de R$ 70 mil",
    texto: "deixam de ser perdidos a cada R$ 100 mil de perda no caixa.",
    menor: "Redução de mais de 70%.",
    destaque: { texto: "No Bonanza, o mesmo resultado seria cerca de R$ 1,2 milhão por ano.", nota: "Estimativa da AIP." },
    print: "nilo.jpg",
    site: "SA+ · samais.com.br",
    fonte: "https://samais.com.br/publicacoes/nilo-supermercados-reduz-perdas-em-mais-de-70pct-com-tecnologia-de-monitoramento",
  },
  {
    nome: "Rede Koch",
    local: "SC",
    numero: "Até R$ 76 mil",
    texto: "deixam de ser perdidos a cada R$ 100 mil de perda de inventário, em itens como leite e cerveja.",
    menor: "Redução de até 76%.",
    print: "koch.jpg",
    site: "SA+ · samais.com.br",
    fonte: "https://samais.com.br/detalhe/reportagens/saiba-como-a-rede-koch-reduziu-perdas-na-frente-de-caixa",
  },
  {
    nome: "Azulão Supermercados",
    local: "SP",
    numero: "R$ 45 mil",
    texto: "deixam de ser perdidos a cada R$ 100 mil de perda interna, em teste na loja de Macatuba.",
    menor: "Redução de 45%.",
    print: "azulao.jpg",
    site: "SA+ · samais.com.br",
    fonte: "https://samais.com.br/detalhe/reportagens/azulao-reduz-perdas-internas-em-45",
  },
  {
    nome: "Kroger",
    local: "Estados Unidos",
    numero: "Mais de 75 em cada 100",
    texto: "erros no autoatendimento são corrigidos sem precisar de um funcionário.",
    print: "kroger.jpg",
    site: "Lenovo StoryHub · news.lenovo.com",
    traducao: "Moldando o autoatendimento do futuro da Kroger com IA e computação de borda",
    fonte: "https://news.lenovo.com/shaping-krogers-self-checkout-of-tomorrow-ai-edge-computing/",
  },
];

/** Print da matéria: recorte com borda fina; ao tocar, abre ampliado. */
function Print({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    if (!aberto) return;
    const fecha = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAberto(false);
    };
    window.addEventListener("keydown", fecha);
    return () => window.removeEventListener("keydown", fecha);
  }, [aberto]);
  return (
    <>
      <button type="button" onClick={() => setAberto(true)} className={`group relative block w-full overflow-hidden border border-white/25 bg-white text-left ${className}`} aria-label={`Ampliar o print: ${alt}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- print real da matéria, em JPG otimizado */}
        <img src={`${PASTA}/${src}`} alt={alt} loading="lazy" className="block h-auto w-full" />
        <span aria-hidden className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center bg-black/70 text-white/90 group-hover:bg-black">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.2">
            <circle cx="10.5" cy="10.5" r="6" />
            <path d="m15 15 5 5M10.5 8v5M8 10.5h5" />
          </svg>
        </span>
      </button>
      {aberto &&
        createPortal(
        <div role="dialog" aria-modal="true" aria-label={alt} className="bz fixed inset-0 z-[80] flex items-center justify-center bg-black/85 p-4" onClick={() => setAberto(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- print ampliado */}
          <img src={`${PASTA}/${src}`} alt={alt} className="max-h-[90svh] max-w-[min(94vw,46rem)] border border-white/30 bg-white object-contain" />
          <button type="button" onClick={() => setAberto(false)} className="bz-mono absolute right-4 top-4 border border-white/30 bg-black/70 px-3 py-1.5 text-[0.8rem] uppercase tracking-[0.12em] text-white">
            Fechar
          </button>
        </div>,
          document.body,
        )}
    </>
  );
}

function LerMateria({ href }: { href: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[clamp(0.8rem,min(0.95vw,1.7vh),0.95rem)] font-medium text-[#5FD3FF] underline decoration-[#5FD3FF]/40 underline-offset-4 hover:decoration-[#5FD3FF]">
      Ler a matéria completa
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M7 17 17 7M9 7h8v8" />
      </svg>
    </a>
  );
}

export function CartoesRedes() {
  return (
    <ul className="grid gap-[clamp(0.6rem,1.2vw,1.1rem)] md:grid-cols-2">
      {REDES.map((r, i) => (
        <li key={r.nome} className="ap-in bz-cartao grid gap-x-[clamp(0.8rem,1.4vw,1.4rem)] gap-y-3 p-[clamp(0.85rem,2vh,1.4rem)] md:grid-cols-[minmax(0,1fr)_var(--print)]" style={d(200 + i * 130, { "--print": "clamp(7rem, min(13vw, 19vh), 14rem)" } as React.CSSProperties)}>
          <div className="min-w-0">
            <p className="text-[clamp(0.85rem,min(1vw,1.8vh),1.05rem)] font-semibold text-white">
              {r.nome} <span className="font-normal text-white/50">· {r.local}</span>
            </p>
            <p className="bz-num mt-1.5 text-[clamp(1.5rem,min(2.4vw,4.3vh),2.8rem)] font-bold leading-[1.02] tracking-[-0.03em] text-[#5FD3FF]">{r.numero}</p>
            <p className="mt-1.5 text-[clamp(0.88rem,min(1.1vw,1.95vh),1.15rem)] leading-snug text-white/85">{r.texto}</p>
            {r.menor && <p className="mt-1 text-[clamp(0.76rem,min(0.9vw,1.6vh),0.92rem)] text-white/55">{r.menor}</p>}
            {r.destaque && (
              <p className="mt-2 border-l-2 border-[#5FD3FF] pl-2.5 text-[clamp(0.82rem,min(1vw,1.8vh),1.02rem)] leading-snug text-[#5FD3FF]">
                {r.destaque.texto} <span className="text-white/45">{r.destaque.nota}</span>
              </p>
            )}
            {r.traducao && <p className="mt-2 text-[clamp(0.72rem,min(0.85vw,1.5vh),0.85rem)] italic leading-snug text-white/55">Título da matéria, traduzido: “{r.traducao}”</p>}
            <div className="mt-2 max-md:hidden">
              <LerMateria href={r.fonte} />
            </div>
          </div>
          <div className="min-w-0 max-md:max-w-[22rem]">
            <Print src={r.print} alt={`Matéria sobre ${r.nome} em ${r.site}`} />
            <div className="mt-2 md:hidden">
              <LerMateria href={r.fonte} />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export const FORRESTER = {
  print: "forrester.jpg",
  traducao: "Solução de visão computacional da Everseen gerou 374% de retorno sobre o investimento para varejistas globais",
  fonte: "https://www.silicon.co.uk/press-release/everseens-vision-ai-solution-drove-374-roi-for-global-retailers",
  original: "https://www.businesswire.com/news/home/20240906734264/en",
};

export function FaixaForrester() {
  return (
    <div className="ap-in grid gap-x-[clamp(1rem,3vw,3rem)] gap-y-4 border-y border-[#5FD3FF]/30 bg-[#5FD3FF]/[0.04] px-[clamp(1rem,2.4vw,2.25rem)] py-[clamp(1rem,2.6vh,1.75rem)] md:grid-cols-[minmax(0,1fr)_clamp(9rem,min(18vw,30vh),17rem)] md:items-center" style={d(160)}>
      <div>
        <p className="bz-num text-[clamp(2rem,min(4vw,7vh),4.4rem)] font-bold leading-[1.02] tracking-[-0.03em] text-[#5FD3FF]">
          cerca de R$ 500 mil <span className="whitespace-nowrap">por loja, por ano</span>
        </p>
        <p className="mt-3 max-w-[44ch] text-[clamp(1rem,min(1.45vw,2.5vh),1.5rem)] leading-snug text-white">Valor médio recuperado com IA no checkout, em estudo da Forrester com varejistas globais.</p>
        <p className="bz-nota mt-2 max-w-[70ch]">Valor convertido para reais. Modelo da Forrester com varejistas globais, encomendado pela Everseen, fornecedora da tecnologia (2024).</p>
      </div>
      <div className="max-md:max-w-[22rem]">
        <Print src={FORRESTER.print} alt="Comunicado da Everseen sobre o estudo da Forrester, publicado pelo BusinessWire e reproduzido no Silicon UK" />
        <p className="mt-1.5 text-[clamp(0.72rem,min(0.85vw,1.5vh),0.85rem)] italic leading-snug text-white/60">Título da matéria, traduzido: “{FORRESTER.traducao}”</p>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <LerMateria href={FORRESTER.fonte} />
          <a href={FORRESTER.original} target="_blank" rel="noopener noreferrer" className="bz-mono text-[0.68rem] uppercase tracking-[0.1em] text-white/50 underline decoration-white/20 underline-offset-4 hover:text-[#5FD3FF]">
            Original · businesswire.com
          </a>
        </div>
      </div>
    </div>
  );
}
