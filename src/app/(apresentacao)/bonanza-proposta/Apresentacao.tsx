"use client";

import { type CSSProperties, type ReactNode } from "react";
import { LogoAIP } from "../_compartilhado/Logos";
import { dois, Rotulo, useNavegacao } from "../_compartilhado/Moldura";
import { d, Slide } from "../_compartilhado/slide";
import { SITUACOES } from "./cena";
import { AnimacaoBase, Cena, Situacoes } from "./Checkout3D";
import { Cascata, DiaADia, Previsao, ResultadoMeta, TresPassos } from "./Meta";
import { Milhoes, Valor } from "./numeros";
import "./bonanza.css";

/*
 * Proposta do checkout para o Bonanza Supermercados (página oculta: sem link
 * no site, fora do sitemap, noindex/nofollow). Sem preço da AIP em nenhuma
 * tela. Números do problema: dados públicos e médias do setor (estimativa).
 * A versão anterior desta página ficou só no repositório (tag bonanza-proposta-v1).
 */

const TOTAL = 16;
const PASTA = "/proposta/bonanza-checkout";

/* ------------------------------ peças ------------------------------ */

function LogoBonanza({ className = "" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- logotipo oficial do Bonanza (o mesmo do painel), PNG transparente.
  return <img src={`${PASTA}/logo-bonanza.png`} alt="Bonanza Supermercados" className={`w-auto select-none ${className}`} draggable={false} />;
}

/**
 * Logotipo da AIP com o nome por extenso exatamente da largura do símbolo:
 * o texto é um SVG com textLength, então começa e termina nas mesmas bordas
 * em qualquer tela e com qualquer fonte do sistema.
 */
function LogoAIPBloco() {
  return (
    <span role="img" aria-label="AIP · Agência de Inteligência Patrimonial" className="flex w-[var(--wl)] shrink-0 flex-col">
      <LogoAIP className="block w-full text-white" />
      <svg viewBox="0 0 2140 100" className="mt-[calc(var(--wl)*0.055)] block w-full overflow-visible" aria-hidden>
        <text x="0" y="96" fontSize="108" fontWeight="500" textLength="2140" lengthAdjust="spacing" fill="rgb(255 255 255 / 0.75)" fontFamily="var(--font-titulo)">
          AGÊNCIA DE INTELIGÊNCIA PATRIMONIAL
        </text>
      </svg>
    </span>
  );
}

/** AIP e Bonanza lado a lado, centralizados na vertical. --wl é a largura do logotipo da AIP. */
function Marcas({ tamanho = "m" }: { tamanho?: "m" | "g" }) {
  const wl = tamanho === "g" ? "clamp(9rem, min(47vw, 34vh), 17rem)" : "clamp(9rem, min(47vw, 27vh), 14rem)";
  return (
    <div className="flex items-center gap-[clamp(0.6rem,2.4vw,2.25rem)]" style={{ "--wl": wl } as CSSProperties}>
      <LogoAIPBloco />
      <span aria-hidden className="h-[calc(var(--wl)*0.3)] w-px shrink-0 bg-white/20" />
      <LogoBonanza className="h-[calc(var(--wl)*0.21)] shrink-0" />
    </div>
  );
}

/** Barra de progresso e número da tela (o número some no celular para não cobrir o conteúdo). */
function Moldura({ atual }: { atual: number }) {
  return (
    <>
      <div aria-hidden className="fixed inset-x-0 top-0 z-50 h-[2px] bg-white/[0.06]">
        <div className="h-full origin-left bg-[#5FD3FF] transition-transform duration-500 ease-out" style={{ transform: `scaleX(${(atual + 1) / TOTAL})` }} />
      </div>
      <div className="ap-num pointer-events-none fixed bottom-[clamp(0.9rem,2.6vh,1.75rem)] right-[clamp(1.25rem,3vw,3rem)] z-40 text-[clamp(0.8rem,1.6vh,1.1rem)] tracking-[0.18em] text-white/45 max-md:hidden" aria-live="polite">
        <span className="text-white/85">{dois(atual + 1)}</span> / {TOTAL}
      </div>
    </>
  );
}

function Titulo({ rotulo, children, tamanho = "m", className = "" }: { rotulo: string; children: ReactNode; tamanho?: "g" | "m" | "p"; className?: string }) {
  const classe = tamanho === "g" ? "ap-titulo" : tamanho === "m" ? "ap-titulo-m" : "ap-titulo-p";
  return (
    <>
      <Rotulo>{rotulo}</Rotulo>
      <h2 className={`ap-in ${classe} ${className}`} style={d(80)}>
        {children}
      </h2>
    </>
  );
}

function Video({ src, poster, legenda, rotulo }: { src: string; poster: string; legenda: string; rotulo: string }) {
  return (
    <figure className="ap-in" style={d(220)}>
      <div className="relative border border-white/12 bg-black">
        <video src={src} poster={poster} autoPlay muted loop playsInline preload="metadata" aria-label={rotulo} className="block h-auto w-full" />
        <span className="bz-mono absolute bottom-2 right-2 border border-white/20 bg-black/70 px-2 py-1 text-[clamp(0.55rem,1vh,0.68rem)] uppercase tracking-[0.14em] text-white/70">Demonstração</span>
      </div>
      <figcaption className="mt-[clamp(0.75rem,2vh,1.25rem)] flex gap-3 text-[clamp(1.05rem,min(1.6vw,2.8vh),1.6rem)] leading-snug text-white">
        <span aria-hidden className="mt-[0.6em] h-px w-6 shrink-0 bg-[#5FD3FF]" />
        {legenda}
      </figcaption>
    </figure>
  );
}

/* ------------------------------ telas ------------------------------ */

const FUNIL = [
  { valor: 673, casas: 0, unidade: "milhões", texto: "Faturamento de 2025 publicado no ranking ABRAS.", largura: 100, perda: false },
  { valor: 12.5, casas: 1, unidade: "milhões", texto: "Perda anual estimada, pela média de 1,86% do faturamento.", largura: 82, perda: true },
  { valor: 4.8, casas: 1, unidade: "milhões", texto: "Parte ligada a furto, erros e outras causas, sem os produtos vencidos e avariados.", largura: 64, perda: true },
  { valor: 1.7, casas: 1, unidade: "milhão", texto: "Parte estimada que passa pelo checkout.", largura: 46, perda: true },
];

const REDES = [
  { numero: "+70%", nome: "Nilo Supermercados", local: "MT e GO", texto: "mais de 70% de redução nas perdas do caixa", fonte: "https://www.superhiper.com.br/nilo-implanta-tecnologia-e-reduz-perdas-em-70-na-frente-de-caixa/", site: "superhiper.com.br" },
  { numero: "até 76%", nome: "Rede Koch", local: "SC", texto: "de redução nas perdas de inventário em itens como leite e cerveja", fonte: "https://samais.com.br/detalhe/reportagens/saiba-como-a-rede-koch-reduziu-perdas-na-frente-de-caixa", site: "samais.com.br" },
  { numero: "45%", nome: "Azulão Supermercados", local: "SP", texto: "45% de redução nas perdas internas, em teste na loja de Macatuba", fonte: "https://samais.com.br/detalhe/reportagens/azulao-reduz-perdas-internas-em-45", site: "samais.com.br" },
  { numero: "+75%", nome: "Kroger", local: "Estados Unidos", texto: "mais de 75% dos erros no autoatendimento corrigidos pelo próprio cliente", fonte: "https://news.lenovo.com/shaping-krogers-self-checkout-of-tomorrow-ai-edge-computing/", site: "news.lenovo.com" },
];

const PASSOS_FINAIS = [
  { titulo: "Reunião", texto: "Definir o que o Bonanza quer e em quais lojas." },
  { titulo: "Mapeamento", texto: "Lojas, PDVs, câmeras e sistemas." },
  { titulo: "Orçamento", texto: "Proposta final, sob medida." },
  { titulo: "Fechamento", texto: "" },
  { titulo: "Implementação", texto: "Nos PDVs definidos." },
  { titulo: "Melhoria contínua", texto: "Ajustes e evolução com os dados reais." },
];

export default function Apresentacao() {
  const atual = useNavegacao(TOTAL);
  const certa = SITUACOES[0];

  return (
    <div className="bz">
      <Moldura atual={atual} />
      <main>
        {/* 1 · A solução */}
        <Slide id="inicio" rotulo="A solução">
          <div aria-hidden className="ap-grade" />
          <div className="ap-margem relative grid items-center gap-x-[4vw] gap-y-10 lg:grid-cols-[1fr_0.9fr]">
            <div>
              <div className="ap-in" style={d(0)}>
                <Marcas tamanho="g" />
              </div>
              <h1 className="ap-in ap-titulo mt-[clamp(2rem,7vh,4.5rem)] max-w-[17ch]" style={d(150)}>
                Deixe de perder <span className="whitespace-nowrap text-[#5FD3FF]">R$ 1 milhão</span> por ano no checkout.
              </h1>
              <p className="ap-in ap-texto mt-[clamp(1rem,3vh,2rem)] max-w-[40ch]" style={d(300)}>
                Inteligência artificial que confere cada produto com o cupom e avisa a equipe na hora.
              </p>
              <p className="ap-in bz-mono mt-[clamp(0.75rem,2vh,1.25rem)] text-[clamp(0.7rem,1.35vh,0.88rem)] uppercase tracking-[0.14em] text-white/50" style={d(400)}>
                Meta estimada para as 28 lojas.
              </p>
            </div>
            <div className="ap-in hidden border border-white/10 lg:block" style={d(450)} aria-hidden>
              <Cena sit={certa} t={4.7} modo="auto" id="capa" />
            </div>
          </div>
        </Slide>

        {/* 2 · O que ela resolve */}
        <Slide id="resolve" rotulo="O que ela resolve">
          <div className="ap-margem">
            <Titulo rotulo="O que ela resolve" className="max-w-[20ch]">
              Todo produto que passa pelo caixa precisa estar no cupom.
            </Titulo>
            <div className="mt-[clamp(2rem,6vh,4rem)] grid items-stretch gap-3 md:grid-cols-[1fr_auto_1.3fr]">
              <div className="grid gap-3">
                {["Por furto", "Por erro humano"].map((x, i) => (
                  <p key={x} className="ap-in bz-cartao px-5 py-[clamp(0.9rem,2.4vh,1.4rem)] text-[clamp(1.1rem,min(1.8vw,3.2vh),1.9rem)] text-white/85" style={d(250 + i * 120)}>
                    {x}
                  </p>
                ))}
              </div>
              <div aria-hidden className="ap-in flex items-center justify-center text-[#5FD3FF] max-md:rotate-90" style={d(500)}>
                <svg viewBox="0 0 48 24" className="h-6 w-12" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M2 12h42M36 4l8 8-8 8" />
                </svg>
              </div>
              <div className="ap-in border border-[#F0444B]/50 bg-[#F0444B]/[0.06] p-[clamp(1.1rem,3vh,2rem)]" style={d(650)}>
                <p className="bz-mono text-[clamp(0.65rem,1.2vh,0.8rem)] uppercase tracking-[0.16em] text-[#F0444B]">O resultado é o mesmo</p>
                <p className="mt-2 text-[clamp(1.35rem,min(2.6vw,4.6vh),2.9rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-white">O produto sai e o dinheiro não entra.</p>
              </div>
            </div>
          </div>
        </Slide>

        {/* 3 · O tamanho do problema */}
        <Slide id="problema" rotulo="O tamanho do problema">
          <div className="ap-margem">
            <Titulo rotulo="O tamanho do problema" tamanho="p">
              Quanto pode estar se perdendo no checkout.
            </Titulo>
            <ol className="mt-[clamp(1.25rem,4vh,2.75rem)] grid gap-[clamp(0.4rem,1vh,0.7rem)]">
              {FUNIL.map((f, i) => {
                const ultimo = i === FUNIL.length - 1;
                return (
                  <li key={i} className="mx-auto w-full md:max-w-[var(--largura)]" style={{ "--largura": `${f.largura}%` } as React.CSSProperties}>
                    <div className="bz-barra-x relative border-l-2 px-[clamp(0.9rem,2vw,1.75rem)] py-[clamp(0.6rem,1.7vh,1.15rem)]" style={d(200 + i * 420, { borderColor: f.perda ? "#F0444B" : "rgb(255 255 255 / 0.4)", background: ultimo ? "rgb(240 68 75 / 0.12)" : f.perda ? "rgb(240 68 75 / 0.05)" : "rgb(255 255 255 / 0.05)" })}>
                      <div className="ap-in flex flex-wrap items-baseline gap-x-5 gap-y-1" style={d(500 + i * 420)}>
                        <p className={`bz-num shrink-0 font-semibold ${ultimo ? "bz-grande text-[#F0444B]" : "text-[clamp(1.5rem,min(2.8vw,5vh),3.1rem)] leading-none"} ${f.perda && !ultimo ? "text-[#ff8a8f]" : ""}`}>
                          {f.valor < 10 ? <Milhoes ate={f.valor} atraso={500 + i * 420} /> : <>R$ <Valor ate={f.valor} casas={f.casas} atraso={500 + i * 420} /> {f.unidade}</>}
                        </p>
                        <p className={`min-w-0 flex-1 basis-[16rem] leading-snug ${ultimo ? "text-[clamp(1.05rem,min(1.6vw,2.8vh),1.6rem)] text-white" : "text-[clamp(0.9rem,min(1.2vw,2.1vh),1.2rem)] text-white/70"}`}>{f.texto}</p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
            <p className="ap-in bz-nota mx-auto mt-[clamp(1rem,2.6vh,1.75rem)] max-w-[60ch] text-center" style={d(2200)}>
              Estimativa com dados públicos e médias do setor. O número real do Bonanza será medido no mapeamento.
            </p>
          </div>
        </Slide>

        {/* 4 · Como funciona */}
        <Slide id="como-funciona" rotulo="Como funciona" className="bz-compacto">
          <div className="ap-margem">
            <Titulo rotulo="Como funciona" tamanho="p">
              Veja o que acontece em cada compra.
            </Titulo>
            <div className="ap-in mt-[clamp(0.8rem,2vh,1.4rem)]" style={d(220)}>
              <AnimacaoBase />
            </div>
          </div>
        </Slide>

        {/* 5 · Situações que o sistema percebe */}
        <Slide id="situacoes" rotulo="Situações que o sistema percebe" className="bz-compacto">
          <div className="ap-margem">
            <Titulo rotulo="Situações que o sistema percebe" tamanho="p">
              E se acontecer isto?
            </Titulo>
            <div className="ap-in mt-[clamp(0.8rem,2vh,1.4rem)]" style={d(220)}>
              <Situacoes
                rodape={<p className="mt-[clamp(0.6rem,1.6vh,1rem)] text-[clamp(0.95rem,min(1.3vw,2.3vh),1.3rem)] leading-snug text-white">Pode ter sido furto ou só distração. O sistema não acusa ninguém: ele mostra a diferença e a equipe confere.</p>}
              />
            </div>
          </div>
        </Slide>

        {/* 6 · Na prática: autoatendimento */}
        <Slide id="autoatendimento" rotulo="Na prática: autoatendimento" className="bz-compacto">
          <div className="ap-margem">
            <Titulo rotulo="Na prática · Autoatendimento" tamanho="p">
              O painel, com a IA ligada.
            </Titulo>
            <div className="mt-[clamp(1rem,3vh,2rem)] mx-auto max-w-[min(100%,calc((100svh-22rem)*2))]">
              <Video src={`${PASTA}/auto.mp4`} poster={`${PASTA}/auto.jpg`} rotulo="Vídeo do painel no autoatendimento" legenda="A IA percebe o item que não entrou no cupom e avisa." />
            </div>
          </div>
        </Slide>

        {/* 7 · Na prática: caixa com operador */}
        <Slide id="operador" rotulo="Na prática: caixa com operador" className="bz-compacto">
          <div className="ap-margem">
            <Titulo rotulo="Na prática · Caixa com operador" tamanho="p">
              O fiscal é avisado na hora.
            </Titulo>
            <div className="mt-[clamp(1rem,3vh,2rem)] mx-auto max-w-[min(100%,calc((100svh-22rem)*2.18))]">
              <Video src={`${PASTA}/oper.mp4`} poster={`${PASTA}/oper.jpg`} rotulo="Vídeo do painel no caixa com operador" legenda="No caixa com operador, o fiscal recebe o alerta e ajuda a corrigir." />
            </div>
          </div>
        </Slide>

        {/* 8 · O painel */}
        <Slide id="painel" rotulo="O painel">
          <div className="ap-margem">
            <Titulo rotulo="O painel" tamanho="p">
              Tudo em um só painel. E no celular do fiscal.
            </Titulo>
            <div className="mt-[clamp(1.25rem,3.4vh,2.25rem)] grid items-start gap-[clamp(0.75rem,1.6vw,1.5rem)] md:grid-cols-[1.35fr_0.9fr_0.38fr]">
              {[
                { src: "visao.jpg", alt: "Visão geral do painel", texto: "Visão geral: o que foi evitado hoje e os últimos alertas." },
                { src: "aovivo.jpg", alt: "Checkout ao vivo no painel", texto: "Checkout ao vivo: a câmera, a tela do caixa e a conferência." },
                { src: "fiscal.jpg", alt: "Aplicativo do fiscal no celular", texto: "App do fiscal: o chamado chega na hora." },
              ].map((f, i) => (
                <figure key={f.src} className="ap-in" style={d(220 + i * 150)}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- capturas do painel em JPG otimizado */}
                  <img src={`${PASTA}/${f.src}`} alt={f.alt} loading="lazy" className={`block h-auto w-full border border-white/12 ${i === 2 ? "mx-auto max-w-[16rem] md:max-w-none" : ""}`} />
                  <figcaption className="mt-2.5 text-[clamp(0.9rem,min(1.15vw,2vh),1.15rem)] leading-snug text-white/80">{f.texto}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </Slide>

        {/* 9 · Quem já reduziu perdas assim */}
        <Slide id="resultados" rotulo="Quem já reduziu perdas assim">
          <div className="ap-margem">
            <Titulo rotulo="Quem já reduziu perdas assim" tamanho="p">
              Outras redes já mostraram que é possível.
            </Titulo>
            <div className="ap-in mt-[clamp(1rem,3vh,2rem)] grid items-center gap-x-[clamp(1rem,3vw,3rem)] gap-y-2 border-y border-[#5FD3FF]/30 bg-[#5FD3FF]/[0.04] px-[clamp(1rem,2.4vw,2.25rem)] py-[clamp(0.8rem,2.2vh,1.5rem)] lg:grid-cols-[auto_1fr]" style={d(160)}>
              <p className="bz-num text-[clamp(1.6rem,min(3.4vw,5.8vh),3.6rem)] font-bold leading-[1.02] tracking-[-0.03em] text-[#5FD3FF]">
                cerca de R$ 500 mil <span className="whitespace-nowrap">por loja, por ano</span>
              </p>
              <div>
                <p className="text-[clamp(1rem,min(1.4vw,2.4vh),1.4rem)] leading-snug text-white">Valor médio recuperado com IA no checkout, em estudo da Forrester com varejistas globais.</p>
                <p className="bz-nota mt-1.5">
                  US$ 88 mil, convertidos a cerca de R$ 5,65. Modelo da Forrester, encomendado pela Everseen, fornecedora da tecnologia (2024).{" "}
                  <a href="https://www.businesswire.com/news/home/20240906734264/en" target="_blank" rel="noopener noreferrer" className="bz-mono whitespace-nowrap uppercase tracking-[0.1em] text-white/60 underline decoration-white/25 underline-offset-4 hover:text-[#5FD3FF]">
                    Fonte · businesswire.com
                  </a>
                </p>
              </div>
            </div>
            <ul className="mt-[clamp(0.6rem,1.2vw,1.1rem)] grid gap-[clamp(0.6rem,1.2vw,1.1rem)] sm:grid-cols-2 xl:grid-cols-4">
              {REDES.map((r, i) => (
                <li key={r.nome} className="ap-in bz-cartao flex flex-col p-[clamp(0.9rem,2.2vh,1.5rem)]" style={d(320 + i * 130)}>
                  <p className="bz-num text-[clamp(2.2rem,min(3.8vw,6.6vh),4.2rem)] font-bold leading-none text-[#5FD3FF]">{r.numero}</p>
                  <p className="mt-3 text-[clamp(1rem,min(1.3vw,2.3vh),1.3rem)] leading-snug text-white/85">{r.texto}</p>
                  <p className="mt-auto pt-4 text-[clamp(0.9rem,min(1.1vw,2vh),1.1rem)] font-semibold text-white">
                    {r.nome} <span className="font-normal text-white/50">· {r.local}</span>
                  </p>
                  <a href={r.fonte} target="_blank" rel="noopener noreferrer" className="bz-mono mt-1 text-[0.7rem] uppercase tracking-[0.12em] text-white/45 underline decoration-white/20 underline-offset-4 hover:text-[#5FD3FF]">
                    Fonte · {r.site}
                  </a>
                </li>
              ))}
            </ul>
            <p className="ap-in bz-nota mt-[clamp(0.5rem,1.4vh,0.9rem)]" style={d(900)}>
              Resultados divulgados por essas redes e seus fornecedores, com outras soluções de monitoramento do checkout.
            </p>
            <p className="ap-in mt-[clamp(0.9rem,2.4vh,1.6rem)] border-l-2 border-[#5FD3FF] pl-4 text-[clamp(1.05rem,min(1.6vw,2.8vh),1.65rem)] font-medium leading-snug text-white" style={d(1050)}>
              Nossa meta para o Bonanza é bem mais cautelosa: <span className="whitespace-nowrap text-[#5FD3FF]">cerca de R$ 36 mil</span> por loja, por ano.
            </p>
          </div>
        </Slide>

        {/* 10 · Nossa meta · A: de onde vem o R$ 1 milhão */}
        <Slide id="meta" rotulo="Nossa meta: de onde vem o R$ 1 milhão" className="bz-compacto">
          <div className="ap-margem">
            <Titulo rotulo="Nossa meta · 1 de 4" tamanho="p">
              De onde vem o R$ 1 milhão
            </Titulo>
            <div className="mt-[clamp(1rem,2.8vh,2rem)]">
              <Cascata />
            </div>
            <div className="mt-[clamp(1rem,3vh,2.25rem)]">
              <ResultadoMeta />
            </div>
          </div>
        </Slide>

        {/* 11 · Nossa meta · B: como vamos chegar lá */}
        <Slide id="meta-caminho" rotulo="Nossa meta: como vamos chegar lá">
          <div className="ap-margem">
            <Titulo rotulo="Nossa meta · 2 de 4" tamanho="p">
              Como vamos chegar lá
            </Titulo>
            <div className="mt-[clamp(1.5rem,5vh,3.5rem)]">
              <TresPassos />
            </div>
          </div>
        </Slide>

        {/* 12 · Nossa meta · C: a previsão, mês a mês */}
        <Slide id="meta-previsao" rotulo="Nossa meta: a previsão, mês a mês" className="bz-compacto">
          <div className="ap-margem">
            <Titulo rotulo="Nossa meta · 3 de 4" tamanho="p">
              A previsão, mês a mês
            </Titulo>
            <div className="ap-in mt-[clamp(0.8rem,2.2vh,1.5rem)]" style={d(200)}>
              <Previsao />
            </div>
          </div>
        </Slide>

        {/* 13 · Nossa meta · D: o que isso significa no dia a dia */}
        <Slide id="meta-dia-a-dia" rotulo="Nossa meta: o que isso significa no dia a dia">
          <div className="ap-margem">
            <Titulo rotulo="Nossa meta · 4 de 4" tamanho="p">
              O que isso significa no dia a dia
            </Titulo>
            <div className="mt-[clamp(1.25rem,3.6vh,2.5rem)]">
              <DiaADia />
            </div>
            <p className="ap-in bz-nota mt-2" style={d(1100)}>
              Considerando de 6 a 10 caixas por loja.
            </p>
            <div className="mt-[clamp(1.5rem,4.4vh,3rem)] grid items-end gap-[clamp(1rem,2.4vw,2.5rem)] lg:grid-cols-[1.15fr_1fr]">
              <p className="ap-in ap-titulo-m max-w-[22ch]" style={d(1200)}>
                Não é vender mais. É parar de perder o que já é seu.
              </p>
              <p className="ap-in border-l-2 border-[#5FD3FF] bg-[#5FD3FF]/[0.05] p-[clamp(1rem,2.6vh,1.6rem)] text-[clamp(1.05rem,min(1.5vw,2.7vh),1.6rem)] font-medium leading-snug text-white" style={d(1400)}>
                O projeto é dimensionado para que a maior parte do valor recuperado fique com o Bonanza.
              </p>
            </div>
            <p className="ap-in bz-nota mt-[clamp(1rem,2.6vh,1.75rem)]" style={d(1500)}>
              Metas estimadas, não garantia de resultado. Valores antes do investimento no sistema. Os números reais serão medidos no mapeamento.
            </p>
          </div>
        </Slide>

        {/* 14 · Como funciona o investimento */}
        <Slide id="investimento" rotulo="Como funciona o investimento">
          <div className="ap-margem">
            <Titulo rotulo="Investimento" tamanho="p">
              Um investimento do tamanho da sua operação.
            </Titulo>
            <p className="ap-in ap-texto mt-[clamp(0.75rem,2vh,1.25rem)] max-w-[58ch]" style={d(160)}>
              Cada loja tem uma quantidade diferente de caixas. Por isso, o orçamento é feito depois do mapeamento, com os números reais do Bonanza.
            </p>
            <div className="mt-[clamp(1.25rem,3.6vh,2.5rem)] grid gap-[clamp(0.6rem,1.2vw,1.1rem)] md:grid-cols-3">
              {[
                { t: "Investimento único", x: "Desenvolvimento, implementação e integração do sistema." },
                { t: "Mensalidade por PDV", x: "Análise da câmera do caixa pela inteligência artificial, integração com o PDV, painel e aplicativo do fiscal." },
                { t: "Câmeras", x: "Se for preciso instalar ou reposicionar, a AIP também faz, com orçamento à parte." },
              ].map((b, i) => (
                <div key={b.t} className="ap-in bz-cartao p-[clamp(1rem,2.8vh,1.9rem)]" style={d(300 + i * 140)}>
                  <p className="bz-num text-[0.8rem] text-[#5FD3FF]">0{i + 1}</p>
                  <p className="mt-2 text-[clamp(1.2rem,min(1.8vw,3.2vh),1.9rem)] font-semibold leading-tight text-white">{b.t}</p>
                  <p className="mt-2 text-[clamp(0.95rem,min(1.2vw,2.1vh),1.2rem)] leading-snug text-white/70">{b.x}</p>
                </div>
              ))}
            </div>
          </div>
        </Slide>

        {/* 15 · Solução complementar: EPI */}
        <Slide id="epi" rotulo="Solução complementar: EPI" className="bz-curta bg-[#0d1012]">
          <div aria-hidden className="absolute inset-x-0 top-0 border-t border-dashed border-white/15" />
          <div className="ap-margem grid items-center gap-x-[4vw] gap-y-8 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <p className="ap-in bz-mono mb-4 inline-block border border-white/25 px-2.5 py-1 text-[0.7rem] uppercase tracking-[0.16em] text-white/65" style={d(0)}>
                Solução complementar · fora das contas do checkout
              </p>
              <h2 className="ap-in ap-titulo-p" style={d(80)}>
                A mesma inteligência, cuidando da higiene e da segurança.
              </h2>
              <p className="ap-in ap-texto mt-[clamp(0.75rem,2vh,1.25rem)] max-w-[40ch]" style={d(160)}>
                Identifica a falta de touca, luva ou avental no açougue, na rotisseria, nos frios e na sala de cortes, e avisa o responsável.
              </p>
              <p className="ap-in bz-nota mt-[clamp(0.9rem,2.4vh,1.5rem)] text-[clamp(0.85rem,1.5vh,1rem)]" style={d(260)}>
                Contratação opcional, com orçamento à parte.
              </p>
            </div>
            <Video src={`${PASTA}/epi.mp4`} poster={`${PASTA}/epi.jpg`} rotulo="Vídeo do painel de EPI" legenda="A IA aponta quem está sem touca e avisa o responsável." />
          </div>
        </Slide>

        {/* 16 · Próximos passos */}
        <Slide id="proximos-passos" rotulo="Próximos passos">
          <div aria-hidden className="ap-grade" />
          <div className="ap-margem relative">
            <Titulo rotulo="Próximos passos" tamanho="p">
              Do primeiro encontro ao checkout conferido.
            </Titulo>
            <ol className="mt-[clamp(1.5rem,4.4vh,3rem)] grid gap-[clamp(0.5rem,1vw,0.9rem)] sm:grid-cols-2 lg:grid-cols-6">
              {PASSOS_FINAIS.map((s, i) => (
                <li key={s.titulo} className="ap-in border-t-2 border-[#5FD3FF]/70 pt-3" style={d(220 + i * 120)}>
                  <p className="bz-num text-[0.85rem] text-[#5FD3FF]">{String(i + 1).padStart(2, "0")}</p>
                  <p className="mt-1 text-[clamp(1.05rem,min(1.4vw,2.5vh),1.4rem)] font-semibold leading-tight text-white">{s.titulo}</p>
                  {s.texto && <p className="mt-1 text-[clamp(0.88rem,min(1.05vw,1.9vh),1.05rem)] leading-snug text-white/65">{s.texto}</p>}
                </li>
              ))}
            </ol>
            <div className="ap-in mt-[clamp(2rem,6vh,4.5rem)]" style={d(1000)}>
              <Marcas />
            </div>
          </div>
        </Slide>
      </main>
    </div>
  );
}
