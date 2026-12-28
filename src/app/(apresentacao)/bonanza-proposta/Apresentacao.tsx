"use client";

import { useEffect, useState, type ReactNode } from "react";
import { LogoAIPNome } from "../_compartilhado/Logos";
import { Moldura, Rotulo, useNavegacao } from "../_compartilhado/Moldura";
import { d, reduzido, Slide, useAtivo } from "../_compartilhado/slide";
import { SITUACOES } from "./cena";
import { AnimacaoBase, Cena, Situacoes } from "./Checkout3D";
import "./bonanza.css";

/*
 * Proposta do checkout para o Bonanza Supermercados (página oculta: sem link
 * no site, fora do sitemap, noindex/nofollow). Sem preço da AIP em nenhuma
 * tela. Números do problema: dados públicos e médias do setor (estimativa).
 * A versão anterior desta página ficou só no repositório (tag bonanza-proposta-v1).
 */

const TOTAL = 14;
const PASTA = "/proposta/bonanza-checkout";
const WHATSAPP = "5581998027146";
const MENSAGEM = "Olá! Quero agendar a reunião sobre a proposta da AIP para o checkout do Bonanza.";

/* ------------------------------ peças ------------------------------ */

function LogoBonanza({ className = "" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- logotipo oficial do Bonanza (o mesmo do painel), PNG transparente.
  return <img src={`${PASTA}/logo-bonanza.png`} alt="Bonanza Supermercados" className={`w-auto select-none ${className}`} draggable={false} />;
}

function Marcas({ tamanho = "m" }: { tamanho?: "m" | "g" }) {
  const g = tamanho === "g";
  return (
    <div className="flex items-center gap-[clamp(0.75rem,2.4vw,2.25rem)]">
      <LogoAIPNome logo={g ? "h-[clamp(1rem,min(4vh,5.6vw),2.6rem)]" : "h-[clamp(1rem,min(3vh,5vw),2rem)]"} nome="text-[clamp(0.36rem,0.8vh,0.58rem)]" />
      <span aria-hidden className="h-[clamp(2rem,6vh,4rem)] w-px shrink-0 bg-white/20" />
      <LogoBonanza className={`shrink-0 ${g ? "h-[clamp(1.6rem,min(6.6vh,9vw),4.4rem)]" : "h-[clamp(1.6rem,min(5.4vh,8.5vw),3.5rem)]"}`} />
    </div>
  );
}

/** Número que conta até o valor final quando a tela aparece. */
function Valor({ ate, casas = 0, atraso = 0, duracao = 1500 }: { ate: number; casas?: number; atraso?: number; duracao?: number }) {
  const ativo = useAtivo();
  const [v, setV] = useState(ate);
  useEffect(() => {
    if (!reduzido()) setV(0);
  }, []);
  useEffect(() => {
    if (!ativo) return;
    if (reduzido()) {
      setV(ate);
      return;
    }
    let raf = 0;
    const ini = performance.now() + atraso;
    const passo = (n: number) => {
      const k = Math.min(1, Math.max(0, (n - ini) / duracao));
      setV(ate * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [ativo, ate, atraso, duracao]);
  return <>{v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })}</>;
}

/** Valor em milhões que conta até o final; abaixo de 1 milhão aparece em "mil". */
function Milhoes({ ate, atraso = 0 }: { ate: number; atraso?: number }) {
  const ativo = useAtivo();
  const [v, setV] = useState(ate);
  useEffect(() => {
    if (!reduzido()) setV(0);
  }, []);
  useEffect(() => {
    if (!ativo) return;
    if (reduzido()) {
      setV(ate);
      return;
    }
    let raf = 0;
    const ini = performance.now() + atraso;
    const passo = (n: number) => {
      const k = Math.min(1, Math.max(0, (n - ini) / 1500));
      setV(ate * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(passo);
    };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [ativo, ate, atraso]);
  if (v < 0.995 && v < ate) return <>R$ {Math.round(v * 100) * 10} mil</>;
  const inteiro = Number.isInteger(ate);
  const x = inteiro ? Math.round(v) : Math.round(v * 10) / 10;
  return <>R$ {x.toLocaleString("pt-BR", { minimumFractionDigits: inteiro ? 0 : 1, maximumFractionDigits: inteiro ? 0 : 1 })} {x < 2 ? "milhão" : "milhões"}</>;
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
  { numero: "76%", nome: "Rede Koch", local: "SC", texto: "até 76% de redução em itens como leite e cerveja, em seis meses", fonte: "https://samais.com.br/detalhe/reportagens/saiba-como-a-rede-koch-reduziu-perdas-na-frente-de-caixa", site: "samais.com.br" },
  { numero: "45%", nome: "Azulão Supermercados", local: "SP", texto: "45% de redução nas perdas internas", fonte: "https://samais.com.br/detalhe/reportagens/azulao-reduz-perdas-internas-em-45", site: "samais.com.br" },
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

/* Antes e depois (perda no checkout em 1 ano, em milhões de reais). */
const ANTES_DEPOIS = [
  { nome: "Hoje", resta: 1.7, evita: 0, rotuloResta: "R$ 1,7 milhão", rotuloEvita: "" },
  { nome: "Nossa meta", resta: 0.7, evita: 1.0, rotuloResta: "R$ 700 mil", rotuloEvita: "deixa de perder R$ 1 milhão" },
  { nome: "Cenário otimista", resta: 0.35, evita: 1.35, rotuloResta: "menos de R$ 400 mil", rotuloEvita: "deixa de perder R$ 1,3 milhão" },
];

export default function Apresentacao() {
  const atual = useNavegacao(TOTAL);
  const certa = SITUACOES[0];

  return (
    <div className="bz">
      <Moldura atual={atual} total={TOTAL} />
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
                Inteligência artificial que confere cada compra no checkout.
              </h1>
              <p className="ap-in ap-texto mt-[clamp(1rem,3vh,2rem)] max-w-[36ch]" style={d(300)}>
                A câmera vê o produto. O sistema compara com o cupom. A equipe é avisada na hora.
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
                nota={<p className="bz-nota mt-1.5">Simulação ilustrativa. O reconhecimento é ajustado aos produtos e aos caixas de cada loja na implantação. A análise é por comportamento e produto, sem identificar pessoas pelo rosto.</p>}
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
            <ul className="mt-[clamp(1.25rem,4vh,2.75rem)] grid gap-[clamp(0.6rem,1.2vw,1.1rem)] sm:grid-cols-2 xl:grid-cols-4">
              {REDES.map((r, i) => (
                <li key={r.nome} className="ap-in bz-cartao flex flex-col p-[clamp(1rem,2.6vh,1.75rem)]" style={d(220 + i * 130)}>
                  <p className="bz-num text-[clamp(2.6rem,min(4.6vw,8vh),5rem)] font-bold leading-none text-[#5FD3FF]">{r.numero}</p>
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
            <p className="ap-in bz-nota mt-[clamp(1rem,2.6vh,1.75rem)]" style={d(900)}>
              Resultados divulgados por essas redes e seus fornecedores, com outras soluções de monitoramento do checkout.
            </p>
          </div>
        </Slide>

        {/* 10 · Quanto o Bonanza pode deixar de perder (cenários) */}
        <Slide id="retorno" rotulo="Quanto o Bonanza pode deixar de perder" className="bz-compacto">
          <div className="ap-margem">
            <Titulo rotulo="Quanto o Bonanza pode deixar de perder" tamanho="p" className="max-w-[26ch]">
              Nossa meta: R$ 1 milhão por ano que deixa de ser perdido no checkout.
            </Titulo>
            <div className="mt-[clamp(1.25rem,3.4vh,2.25rem)] grid gap-[clamp(0.6rem,1.2vw,1.1rem)] lg:grid-cols-[1.6fr_1fr]">
              <div className="ap-in border border-[#5FD3FF]/60 bg-[#5FD3FF]/[0.06] p-[clamp(1.1rem,3vh,2.25rem)]" style={d(220)}>
                <p className="bz-mono text-[clamp(0.68rem,1.25vh,0.85rem)] uppercase tracking-[0.16em] text-[#5FD3FF]">Nossa meta · realista</p>
                <p className="mt-1 text-[clamp(1rem,min(1.4vw,2.4vh),1.4rem)] text-white/80">Redução de 60% da perda no checkout</p>
                <p className="mt-[clamp(0.6rem,1.8vh,1.25rem)] bz-mono text-[clamp(0.65rem,1.2vh,0.8rem)] uppercase tracking-[0.14em] text-white/55">Deixa de perder em 1 ano</p>
                <p className="bz-num bz-gigante text-[#5FD3FF] sm:whitespace-nowrap">
                  <Milhoes ate={1} atraso={500} />
                </p>
                <div className="mt-[clamp(0.8rem,2.2vh,1.4rem)] flex items-baseline gap-3 border-t border-white/10 pt-[clamp(0.6rem,1.6vh,1rem)]">
                  <p className="bz-mono text-[clamp(0.65rem,1.2vh,0.8rem)] uppercase tracking-[0.14em] text-white/55">Em 2 anos</p>
                  <p className="bz-num text-[clamp(1.6rem,min(2.6vw,4.6vh),2.9rem)] font-semibold text-white">
                    <Milhoes ate={2} atraso={700} />
                  </p>
                </div>
              </div>
              <div className="ap-in bz-cartao p-[clamp(1.1rem,3vh,2.25rem)]" style={d(420)}>
                <p className="bz-mono text-[clamp(0.68rem,1.25vh,0.85rem)] uppercase tracking-[0.16em] text-white/55">Cenário otimista</p>
                <p className="mt-1 text-[clamp(0.95rem,min(1.2vw,2.1vh),1.2rem)] text-white/70">Redução de 80% da perda no checkout</p>
                <p className="mt-[clamp(0.6rem,1.8vh,1.25rem)] bz-mono text-[clamp(0.62rem,1.1vh,0.75rem)] uppercase tracking-[0.14em] text-white/50">Deixa de perder em 1 ano</p>
                <p className="bz-num text-[clamp(1.8rem,min(3vw,5.2vh),3.3rem)] font-semibold leading-tight text-white/90">
                  <Milhoes ate={1.3} atraso={800} />
                </p>
                <p className="mt-[clamp(0.6rem,1.8vh,1.25rem)] bz-mono text-[clamp(0.62rem,1.1vh,0.75rem)] uppercase tracking-[0.14em] text-white/50">Em 2 anos</p>
                <p className="bz-num text-[clamp(1.4rem,min(2.2vw,3.8vh),2.4rem)] font-semibold leading-tight text-white/80">
                  <Milhoes ate={2.7} atraso={900} />
                </p>
              </div>
            </div>
            {/* faixa: quanto isso representa por caixa */}
            <div className="ap-in mt-[clamp(0.6rem,1.2vw,1.1rem)] border-y border-[#5FD3FF]/30 bg-[#5FD3FF]/[0.04] px-[clamp(1rem,2.4vw,2.25rem)] py-[clamp(0.9rem,2.6vh,1.75rem)]" style={d(650)}>
              <p className="text-[clamp(1.05rem,min(1.6vw,2.8vh),1.65rem)] leading-snug text-white [text-wrap:balance]">
                Para chegar a R$ 1 milhão, basta evitar de <span className="bz-num bz-faixa-num block py-1 text-[#5FD3FF] sm:inline sm:py-0">R$ 10 a R$ 16 por dia</span> em cada caixa.
              </p>
              <p className="bz-nota mt-2">Considerando de 6 a 10 caixas por loja, nas 28 lojas.</p>
            </div>
          </div>
        </Slide>

        {/* 10 · continuação: antes e depois */}
        <Slide id="antes-depois" rotulo="Antes e depois">
          <div className="ap-margem">
            <Rotulo>Perda estimada no checkout em 1 ano</Rotulo>
            <ul className="grid gap-[clamp(0.7rem,2vh,1.3rem)]">
              {ANTES_DEPOIS.map((a, i) => (
                <li key={a.nome} className="ap-in grid gap-1.5 md:grid-cols-[11rem_1fr] md:items-center md:gap-x-5 md:gap-y-0" style={d(150 + i * 200)}>
                  <p className={`text-[clamp(1rem,min(1.4vw,2.4vh),1.4rem)] ${i === 1 ? "font-semibold text-white" : "text-white/75"}`}>{a.nome}</p>
                  <div className="flex h-[clamp(2.4rem,6vh,3.6rem)] w-full">
                    <div className="bz-barra-x flex h-full items-center bg-[#F0444B] px-3" style={d(350 + i * 250, { width: `${(a.resta / 1.7) * 100}%` })}>
                      <span className="bz-num hidden whitespace-nowrap text-[clamp(0.8rem,min(1.1vw,2vh),1.1rem)] font-semibold text-white md:inline">{a.rotuloResta}</span>
                    </div>
                    {a.evita > 0 && (
                      <div className="bz-barra-x flex h-full items-center justify-end border border-dashed border-[#5FD3FF] bg-[#5FD3FF]/[0.12] px-3" style={d(650 + i * 250, { width: `${(a.evita / 1.7) * 100}%` })}>
                        <span className="hidden whitespace-nowrap text-right text-[clamp(0.72rem,min(1.05vw,1.9vh),1.05rem)] font-medium text-[#5FD3FF] md:inline">{a.rotuloEvita}</span>
                      </div>
                    )}
                  </div>
                  <p className="flex flex-wrap justify-between gap-x-3 text-[0.85rem] md:hidden">
                    <span className="bz-num font-semibold text-[#ff8a8f]">{a.rotuloResta}</span>
                    {a.rotuloEvita && <span className="text-[#5FD3FF]">{a.rotuloEvita}</span>}
                  </p>
                </li>
              ))}
            </ul>
            <div className="mt-[clamp(1.5rem,4.5vh,3rem)] grid gap-[clamp(1rem,2.4vw,2.5rem)] lg:grid-cols-[1.15fr_1fr]">
              <div>
                <p className="ap-in ap-titulo-p" style={d(900)}>
                  Não é vender mais. É parar de perder o que já é seu.
                </p>
                <p className="ap-in ap-texto mt-[clamp(0.75rem,2vh,1.25rem)] max-w-[44ch]" style={d(1050)}>
                  Quando um produto sai sem registro, o Bonanza já pagou por ele. Cada item que volta para o cupom ajuda direto no resultado.
                </p>
              </div>
              <div className="ap-in self-end border-l-2 border-[#5FD3FF] bg-[#5FD3FF]/[0.05] p-[clamp(1rem,2.6vh,1.6rem)]" style={d(1200)}>
                <p className="text-[clamp(1.1rem,min(1.7vw,3vh),1.75rem)] font-medium leading-snug text-white">O projeto é dimensionado para que a maior parte do valor recuperado fique com o Bonanza.</p>
              </div>
            </div>
            <p className="ap-in bz-nota mt-[clamp(1rem,2.6vh,1.75rem)]" style={d(1300)}>
              Metas estimadas, não garantia de resultado. Consideram as 28 lojas em operação e valores antes do investimento no sistema.
            </p>
          </div>
        </Slide>

        {/* 11 · Como funciona o investimento */}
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
            <p className="ap-in mt-[clamp(1.25rem,3.4vh,2.25rem)] max-w-[62ch] text-[clamp(1.05rem,min(1.5vw,2.6vh),1.5rem)] leading-snug text-white" style={d(800)}>
              Dá para começar pela rede completa ou por etapas, com 5, 10 ou 15 lojas. Quanto maior a implantação, melhor a condição por PDV.
            </p>
          </div>
        </Slide>

        {/* 12 · Solução complementar: EPI */}
        <Slide id="epi" rotulo="Solução complementar: EPI" className="bg-[#0d1012]">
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

        {/* 13 · Próximos passos */}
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
            <div className="ap-in mt-[clamp(1.75rem,5vh,3.5rem)] flex flex-wrap items-center justify-between gap-8" style={d(1000)}>
              <a href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(MENSAGEM)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-3 bg-[#5FD3FF] px-7 py-4 text-[clamp(1rem,1.9vh,1.2rem)] font-semibold text-[#0b0d10] transition-colors hover:bg-white">
                Agendar a reunião
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </a>
              <Marcas />
            </div>
          </div>
        </Slide>
      </main>
    </div>
  );
}
