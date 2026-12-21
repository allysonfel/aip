"use client";

import type { CSSProperties, ReactNode } from "react";
import { Icone, type NomeIcone } from "../../_compartilhado/Icones";
import { LogoAIPNome } from "../../_compartilhado/Logos";
import { Marca, Moldura, Rotulo, useNavegacao } from "../../_compartilhado/Moldura";
import { Conta, d, Slide } from "../../_compartilhado/slide";
import { PlantaPiso } from "./Plantas";
import { AppSeguranca, Mini, Painel, type NomeMini } from "./Visuais";

// Proposta comercial exclusiva do Shopping Difusora (página oculta: sem link no
// site, fora do sitemap, noindex). Mesmo modo apresentação das propostas
// anteriores (um slide por tela, setas/PageUp/PageDown/espaço, F para tela
// cheia), com a identidade nova da AIP.

const TOTAL = 16;

function LogoDifusora({ className = "" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- logo do cliente em PNG transparente, sem otimização.
  return <img src="/proposta/clientes/difusora.png" alt="Shopping Difusora" className={`w-auto select-none ${className}`} draggable={false} />;
}

/* ------------------------------ peças ------------------------------ */

type Cartao = { mini: NomeMini; titulo: string; texto?: string; destaque?: boolean };

function Cartoes({ itens, colunas = "sm:grid-cols-2 lg:grid-cols-3", inicio = 200, deitado = false }: { itens: Cartao[]; colunas?: string; inicio?: number; deitado?: boolean }) {
  return (
    <ul className={`grid gap-[clamp(0.6rem,1vw,1rem)] ${colunas}`}>
      {itens.map((c, i) => (
        <li key={c.titulo} className={`ap-in df-cartao flex gap-4 p-[clamp(0.8rem,1.2vw,1.2rem)] sm:flex-col sm:gap-3 ${deitado ? "lg:flex-row lg:items-center lg:gap-4" : ""} ${c.destaque ? "!border-[#FF6343]/60 !bg-[#FF6343]/[0.06]" : ""}`} style={d(inicio + i * 70)}>
          <div className={`w-[38%] shrink-0 sm:w-full ${deitado ? "lg:w-[44%]" : ""}`}>
            <Mini nome={c.mini} />
          </div>
          <div className="min-w-0">
            {c.destaque && <span className="df-mono mb-2 inline-block border border-[#FF6343]/60 px-1.5 py-0.5 text-[0.55rem] text-[#FF6343]">Destaque</span>}
            <h3 className="font-titulo text-[clamp(1.05rem,min(1.3vw,2.3vh),1.45rem)] leading-[1.15] tracking-[-0.02em] text-white">{c.titulo}</h3>
            {c.texto && <p className="mt-1.5 text-[clamp(0.82rem,min(0.92vw,1.7vh),1rem)] leading-snug text-white/55">{c.texto}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Ver → Entender → Agir: três etapas ligadas por uma linha que se desenha. */
function Fluxo() {
  const etapas: { icone: NomeIcone; titulo: string; texto: string }[] = [
    { icone: "camera", titulo: "Ver", texto: "As câmeras que o shopping já tem passam a ser lidas pela IA, o tempo todo." },
    { icone: "ia", titulo: "Entender", texto: "A IA reconhece pessoas, veículos, comportamentos e movimento." },
    { icone: "alerta", titulo: "Agir", texto: "O alerta chega na hora à segurança e aos responsáveis e, nos casos graves, aos órgãos de segurança da cidade. Tudo num painel único." },
  ];
  const inicio = 450;
  const dur = 1400;
  const quando = (i: number) => inicio + (dur * i) / (etapas.length - 1);
  const tam = "h-[clamp(3.5rem,8.5vh,5.25rem)] w-[clamp(3.5rem,8.5vh,5.25rem)]";
  return (
    <div className="relative">
      <div aria-hidden className="absolute left-[16.66%] right-[16.66%] top-[clamp(1.75rem,4.25vh,2.625rem)] hidden h-px bg-white/15 md:block">
        <div className="ap-linha-x h-full w-full bg-[#5FD3FF]" style={{ "--d": `${inicio}ms`, "--t": `${dur}ms`, transitionTimingFunction: "linear" } as CSSProperties} />
      </div>
      <div aria-hidden className="absolute bottom-10 left-[clamp(1.75rem,4.25vh,2.625rem)] top-6 w-px bg-white/15 md:hidden">
        <div className="ap-linha-y h-full w-full bg-[#5FD3FF]" style={{ "--d": `${inicio}ms`, "--t": `${dur}ms`, transitionTimingFunction: "linear" } as CSSProperties} />
      </div>
      <ol className="relative grid gap-7 md:grid-cols-3">
        {etapas.map((e, i) => (
          <li key={e.titulo} className="flex items-start gap-5 md:flex-col md:items-center md:text-center">
            <span className={`relative shrink-0 ${tam}`}>
              <span className="absolute inset-0 flex items-center justify-center border border-white/20 bg-black text-white/35">
                <Icone nome={e.icone} className="h-[44%] w-[44%]" />
              </span>
              <span className="ap-fade absolute inset-0 flex items-center justify-center border border-[#5FD3FF] bg-black text-[#5FD3FF]" style={d(quando(i))}>
                <Icone nome={e.icone} className="h-[44%] w-[44%]" />
              </span>
            </span>
            <span className="ap-acende" style={d(quando(i))}>
              <span className="ap-num block text-[0.8rem] text-[#5FD3FF]">0{i + 1}</span>
              <span className="font-titulo block text-[clamp(1.8rem,min(3vw,5vh),3.4rem)] leading-tight tracking-[-0.04em]">{e.titulo}</span>
              <span className="mt-2 block max-w-[30ch] text-[clamp(0.95rem,min(1.15vw,2.1vh),1.25rem)] leading-snug text-white/65 md:mx-auto">{e.texto}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Linha do tempo de seis passos (horizontal no computador, vertical no celular). */
const PASSOS: { titulo: string; texto: string; icone: NomeIcone }[] = [
  { titulo: "Reunião de alinhamento", texto: "com a equipe do shopping", icone: "equipe" },
  { titulo: "Mapeamento das câmeras", texto: "quais são viáveis e quais são estratégicas para a IA", icone: "mapa" },
  { titulo: "Envio do orçamento", texto: "investimento de implantação (IA, aplicativos e, se necessário, novas câmeras) + mensalidade", icone: "painel" },
  { titulo: "Aprovação", texto: "e agenda de implantação", icone: "visto" },
  { titulo: "Implementação", texto: "em até 15 dias", icone: "conecta" },
  { titulo: "Acompanhamento", texto: "contínuo e evolução da solução", icone: "expansao" },
];
const LINHA_INICIO = 400;
const LINHA_DUR = 2600;

function Passos() {
  const quando = (i: number) => LINHA_INICIO + (LINHA_DUR * i) / (PASSOS.length - 1);
  return (
    <div className="relative">
      <div aria-hidden className="absolute left-[8.33%] right-[8.33%] top-[clamp(1.4rem,3.2vh,1.875rem)] hidden h-px bg-white/15 lg:block">
        <div className="ap-linha-x h-full w-full bg-[#5FD3FF]" style={{ "--d": `${LINHA_INICIO}ms`, "--t": `${LINHA_DUR}ms`, transitionTimingFunction: "linear" } as CSSProperties} />
      </div>
      <div aria-hidden className="absolute bottom-8 left-[clamp(1.4rem,3.2vh,1.875rem)] top-6 w-px bg-white/15 lg:hidden">
        <div className="ap-linha-y h-full w-full bg-[#5FD3FF]" style={{ "--d": `${LINHA_INICIO}ms`, "--t": `${LINHA_DUR}ms`, transitionTimingFunction: "linear" } as CSSProperties} />
      </div>
      <ol className="relative grid gap-6 lg:grid-cols-6 lg:gap-4">
        {PASSOS.map((p, i) => (
          <li key={p.titulo} className="flex gap-5 lg:flex-col lg:items-center lg:gap-0 lg:text-center">
            <span className="relative h-[clamp(2.8rem,6.4vh,3.75rem)] w-[clamp(2.8rem,6.4vh,3.75rem)] shrink-0">
              <span className="absolute inset-0 flex items-center justify-center border border-white/20 bg-black text-white/35">
                <Icone nome={p.icone} className="h-[44%] w-[44%]" />
              </span>
              <span className="ap-fade absolute inset-0 flex items-center justify-center border border-[#5FD3FF] bg-black text-[#5FD3FF]" style={d(quando(i))}>
                <Icone nome={p.icone} className="h-[44%] w-[44%]" />
              </span>
            </span>
            <span className="ap-acende min-w-0 lg:mt-4" style={d(quando(i))}>
              <span className="ap-num block text-[0.78rem] text-[#5FD3FF]">0{i + 1}</span>
              <span className="font-titulo mt-1 block text-[clamp(1.15rem,min(1.5vw,2.7vh),1.7rem)] leading-tight tracking-[-0.03em]">{p.titulo}</span>
              <span className="mt-1 block text-[clamp(0.85rem,min(0.95vw,1.75vh),1.05rem)] leading-snug text-white/60 lg:mx-auto lg:max-w-[20ch]">{p.texto}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* Integração com os órgãos de segurança: linha do tempo de quatro etapas e
   diagrama do alerta saindo para segurança, responsáveis e autoridades. */
const ETAPAS_ORGAOS: { titulo: string; texto: string; icone: NomeIcone }[] = [
  { titulo: "A IA detecta", texto: "a ocorrência grave nas câmeras", icone: "ia" },
  { titulo: "O shopping é avisado", texto: "segurança e responsáveis, no painel e no WhatsApp", icone: "alerta" },
  { titulo: "Os órgãos são acionados", texto: "com o alerta, a imagem e o clipe prontos", icone: "escudo" },
  { titulo: "Resposta mais rápida", texto: "com informação clara desde o primeiro minuto", icone: "visto" },
];

function LinhaOrgaos() {
  const inicio = 500;
  const dur = 2100;
  const quando = (i: number) => inicio + (dur * i) / (ETAPAS_ORGAOS.length - 1);
  return (
    <div className="relative">
      <div aria-hidden className="absolute left-[12.5%] right-[12.5%] top-[clamp(1.4rem,3.2vh,1.875rem)] hidden h-px bg-white/15 md:block">
        <div className="ap-linha-x h-full w-full bg-[#FF6343]" style={{ "--d": `${inicio}ms`, "--t": `${dur}ms`, transitionTimingFunction: "linear" } as CSSProperties} />
      </div>
      <div aria-hidden className="absolute bottom-8 left-[clamp(1.4rem,3.2vh,1.875rem)] top-6 w-px bg-white/15 md:hidden">
        <div className="ap-linha-y h-full w-full bg-[#FF6343]" style={{ "--d": `${inicio}ms`, "--t": `${dur}ms`, transitionTimingFunction: "linear" } as CSSProperties} />
      </div>
      <ol className="relative grid gap-6 md:grid-cols-4 md:gap-4">
        {ETAPAS_ORGAOS.map((e, i) => (
          <li key={e.titulo} className="flex gap-5 md:flex-col md:items-center md:gap-0 md:text-center">
            <span className="relative h-[clamp(2.8rem,6.4vh,3.75rem)] w-[clamp(2.8rem,6.4vh,3.75rem)] shrink-0">
              <span className="absolute inset-0 flex items-center justify-center border border-white/20 bg-black text-white/35">
                <Icone nome={e.icone} className="h-[44%] w-[44%]" />
              </span>
              <span className="ap-fade absolute inset-0 flex items-center justify-center border border-[#FF6343] bg-black text-[#FF6343]" style={d(quando(i))}>
                <Icone nome={e.icone} className="h-[44%] w-[44%]" />
              </span>
            </span>
            <span className="ap-acende min-w-0 md:mt-4" style={d(quando(i))}>
              <span className="ap-num block text-[0.78rem] text-[#FF6343]">0{i + 1}</span>
              <span className="font-titulo mt-1 block text-[clamp(1.15rem,min(1.6vw,2.8vh),1.8rem)] leading-tight tracking-[-0.03em]">{e.titulo}</span>
              <span className="mt-1 block text-[clamp(0.85rem,min(0.98vw,1.8vh),1.08rem)] leading-snug text-white/60 md:mx-auto md:max-w-[24ch]">{e.texto}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Alerta saindo da ocorrência para os três destinos (linhas tracejadas andando). */
function DiagramaOrgaos() {
  const destinos = [
    { y: 34, t1: "SEGURANÇA DO SHOPPING", t2: "painel e app" },
    { y: 90, t1: "RESPONSÁVEIS", t2: "WhatsApp, por área" },
    { y: 146, t1: "ÓRGÃOS DE SEGURANÇA", t2: "Polícia · Guarda Municipal · Bombeiros" },
  ];
  return (
    <div className="relative border border-white/10 bg-[#050607]">
      <div aria-hidden className="ap-varredura" style={{ "--t": "9s" } as CSSProperties} />
      {/* celular: ocorrência em cima e os três destinos em lista, com letra legível */}
      <div className="relative p-4 md:hidden">
        <div className="flex items-center gap-3">
          <span className="relative flex h-12 w-12 shrink-0 items-center justify-center border border-[#FF6343]/70 bg-[#FF6343]/[0.06]">
            <svg viewBox="40 74 48 40" className="h-7 w-7" aria-hidden>
              <path d="M64 108c-9-5-8-13-2-19 0 5 2 6 5 6-1-6 2-11 6-14-1 6 5 10 5 16 0 6-5 10-14 11z" fill="#FF6343" className="df-pisca" style={{ "--dur": "1.4s" } as CSSProperties} />
            </svg>
          </span>
          <span className="df-mono text-[0.72rem] text-white/70">Ocorrência detectada</span>
        </div>
        <ul className="ml-6 mt-2 border-l border-dashed border-white/25 pl-4">
          {destinos.map((x, i) => (
            <li key={x.y} className="relative mt-2 border border-white/10 py-2 pl-3 pr-2" style={{ borderLeft: `3px solid ${i === 2 ? "#FF6343" : "#5FD3FF"}` }}>
              <span aria-hidden className="absolute -left-4 top-1/2 h-px w-4 border-t border-dashed" style={{ borderColor: i === 2 ? "#FF6343" : "#5FD3FF" }} />
              <span className="df-mono block text-[0.7rem] text-white">{x.t1}</span>
              <span className="mt-0.5 block text-[0.8rem] text-white/60">{x.t2}</span>
            </li>
          ))}
        </ul>
      </div>
      <svg viewBox="0 0 420 180" className="relative hidden h-auto w-full md:block" fill="none" aria-hidden>
        <path d="M0 60H420M0 120H420M105 0V180M210 0V180M315 0V180" stroke="rgb(95 211 255 / 0.05)" />
        {/* ocorrência */}
        <rect x="18" y="56" width="92" height="68" stroke="#FF6343" strokeOpacity="0.7" fill="#FF6343" fillOpacity="0.06" />
        <path d="M64 108c-9-5-8-13-2-19 0 5 2 6 5 6-1-6 2-11 6-14-1 6 5 10 5 16 0 6-5 10-14 11z" fill="#FF6343" className="df-pisca" style={{ "--dur": "1.4s" } as CSSProperties} />
        <circle cx="64" cy="90" r="26" stroke="#FF6343" className="ap-onda" />
        <text x="64" y="142" textAnchor="middle" fontSize="8" letterSpacing="1.2" fill="rgb(255 255 255 / 0.6)" fontFamily="var(--df-mono)">
          OCORRÊNCIA
        </text>
        {destinos.map((x, i) => (
          <g key={x.y}>
            <path d={`M112 90C160 90 170 ${x.y} 214 ${x.y}`} stroke={i === 2 ? "#FF6343" : "#5FD3FF"} strokeWidth="1.6" className="df-fluxo" />
            <rect x="216" y={x.y - 20} width="190" height="40" fill="rgb(5 6 8 / 0.92)" stroke={i === 2 ? "#FF6343" : "#5FD3FF"} strokeOpacity="0.55" />
            <rect x="216" y={x.y - 20} width="3" height="40" fill={i === 2 ? "#FF6343" : "#5FD3FF"} />
            <text x="228" y={x.y - 3} fontSize="9" letterSpacing="1.2" fill="#fff" fontFamily="var(--df-mono)">
              {x.t1}
            </text>
            <text x="228" y={x.y + 12} fontSize="8.5" fill="rgb(255 255 255 / 0.6)">
              {x.t2}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function Titulo({ children, atraso = 80, className = "" }: { children: ReactNode; atraso?: number; className?: string }) {
  return (
    <h2 className={`ap-in ap-titulo-m ${className}`} style={d(atraso)}>
      {children}
    </h2>
  );
}

/* ------------------------------ conteúdo ------------------------------ */

const DESAFIOS: { icone: NomeIcone; titulo: string; texto: string }[] = [
  { icone: "camera", titulo: "A câmera comum só grava", texto: "Registra tudo, mas não avisa nada." },
  { icone: "painel", titulo: "Ninguém vê tudo ao mesmo tempo", texto: "São muitas telas para poucos olhos." },
  { icone: "alerta", titulo: "Quando se descobre, já aconteceu", texto: "A gravação só é aberta depois do problema." },
  { icone: "mapa", titulo: "Dados de público sem uso", texto: "Fluxo, rotas e permanência que hoje se perdem." },
];

const SEGURANCA: Cartao[] = [
  { mini: "fogo", titulo: "Detecção de fumaça e incêndio", texto: "A IA identifica fumaça e fogo e avisa na hora, com foto e local, antes de o incêndio se espalhar.", destaque: true },
  { mini: "placas", titulo: "Leitura de placas no estacionamento", texto: "Na entrada e na saída, com lista de restrição e alerta de veículo parado por tempo anormal." },
  { mini: "cerca", titulo: "Cerca digital fora do horário", texto: "Docas, áreas técnicas, telhado e estacionamento à noite." },
  { mini: "briga", titulo: "Briga, correria e aglomeração repentina", texto: "Situações fora do normal avisadas na hora." },
  { mini: "crianca", titulo: "Criança perdida", texto: "Os pais descrevem a roupa e a busca visual localiza a criança em minutos." },
  { mini: "caida", titulo: "Pessoa caída e emergência", texto: "Alerta imediato para a equipe prestar socorro." },
  { mini: "restricao", titulo: "Lista de restrição do shopping", texto: "Pessoas com histórico de ocorrência no local." },
  { mini: "busca", titulo: "Busca visual por características", texto: "Roupa, cor e horário, sempre com confirmação humana." },
  { mini: "alertas", titulo: "Alertas no app e no WhatsApp", texto: "Da segurança e dos responsáveis do shopping (gerência, administração, manutenção), cada um só com os alertas da sua área." },
  { mini: "orgaos", titulo: "Integração com os órgãos de segurança", texto: "Alertas, imagens e clipes enviados de forma rápida às autoridades da cidade." },
];

const NEGOCIO: Cartao[] = [
  { mini: "fluxo", titulo: "Fluxo por entrada e por corredor", texto: "Hora a hora." },
  { mini: "calor", titulo: "Mapas de calor e rotas", texto: "Onde o público circula, para e por onde passa." },
  { mini: "pouco", titulo: "Áreas pouco movimentadas", texto: "E o acompanhamento das ações para ativá-las." },
  { mini: "picos", titulo: "Picos e comparativos", texto: "Entre períodos e datas comerciais." },
  { mini: "praca", titulo: "Aglomerações", texto: "Na praça de eventos e nos corredores." },
  { mini: "permanencia", titulo: "Permanência e recorrência", texto: "Tempo no shopping e visitante recorrente, anônimo, sem nome." },
  { mini: "eventos", titulo: "Resultado de eventos e campanhas", texto: "“O evento trouxe 32% a mais de público.”" },
  { mini: "relatorio", titulo: "Relatório para a área comercial", texto: "Fluxo por corredor e por loja, para valorizar a locação e atrair lojistas." },
];

const BENEFICIOS: { icone: NomeIcone; titulo: string }[] = [
  { icone: "escudo", titulo: "Mais segurança para clientes e lojistas" },
  { icone: "alerta", titulo: "Resposta mais rápida às ocorrências" },
  { icone: "escudo", titulo: "Integração rápida com os órgãos de segurança da cidade" },
  { icone: "painel", titulo: "Decisões comerciais com dados reais" },
  { icone: "expansao", titulo: "Valorização do shopping" },
  { icone: "semTroca", titulo: "Usa as câmeras que já existem: sem obra e sem trocar tudo" },
];

/* Investimento: mesma câmera com IA embarcada da proposta anterior
   (Intelbras VIP 9460 ULTRA IA FT), pelo preço da ata federal. A AIP parte
   de R$ 200 por câmera/mês e cai com a quantidade: R$ 180 com 40 câmeras. */
const EXEMPLO_CAMERAS = 40;
const PRECO_EMBARCADA = 13852;
const AIP_BASE = 200;
const AIP_POR_CAMERA = 180;
const TOTAL_EMBARCADA = EXEMPLO_CAMERAS * PRECO_EMBARCADA; // 554.080
const AIP_MES = EXEMPLO_CAMERAS * AIP_POR_CAMERA; // 7.200

const EXCLUSIVO = ["Segurança completa", "Busca visual", "Leitura de placas", "Integração com os órgãos de segurança", "Inteligência do negócio", "Tudo em um só painel", "Atualizações contínuas"];

/* ------------------------------ apresentação ------------------------------ */

export default function Apresentacao() {
  const atual = useNavegacao(TOTAL);

  return (
    <div className="ap-difusora">
      <noscript>
        <style>{`.ap-in,.ap-fade,.ap-acende,.ap-linha-x,.ap-linha-y,.ap-barra{opacity:1!important;transform:none!important}`}</style>
      </noscript>
      <Moldura atual={atual} total={TOTAL} />

      <main>
        {/* 1 · Capa */}
        <Slide id="capa" rotulo="Capa" className="text-center">
          <div aria-hidden className="ap-grade" />
          <div aria-hidden className="ap-varredura" style={{ "--t": "10s" } as CSSProperties} />
          <div aria-hidden className="ap-fade pointer-events-none absolute inset-[clamp(1.25rem,5vh,3.5rem)]" style={d(600)}>
            <span className="absolute left-0 top-0 h-6 w-6 border-l border-t border-white/25" />
            <span className="absolute right-0 top-0 h-6 w-6 border-r border-t border-white/25" />
            <span className="absolute bottom-0 left-0 h-6 w-6 border-b border-l border-white/25" />
            <span className="absolute bottom-0 right-0 h-6 w-6 border-b border-r border-white/25" />
          </div>
          <div className="ap-margem relative flex flex-col items-center">
            <p className="ap-in ap-rotulo mb-[clamp(2rem,6vh,4rem)]" style={d(0)}>
              Proposta exclusiva · Caruaru, PE
            </p>
            <div className="flex flex-col items-center gap-[clamp(1.25rem,3.5vw,3.5rem)] sm:flex-row">
              <span className="ap-in" style={d(60)}>
                <LogoAIPNome logo="h-[clamp(2.25rem,7vh,5rem)]" nome="text-[clamp(0.5rem,1.25vh,0.9rem)]" />
              </span>
              <svg viewBox="0 0 24 24" aria-hidden className="ap-in h-[clamp(1.25rem,3.4vh,2.25rem)] w-[clamp(1.25rem,3.4vh,2.25rem)] text-[#5FD3FF]" style={d(150)} fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
                <path d="M12 3v18M3 12h18" />
              </svg>
              <span className="ap-in shrink-0" style={d(240)}>
                <LogoDifusora className="h-[clamp(4.5rem,14vh,10rem)]" />
              </span>
            </div>
            <h1 className="ap-in ap-titulo-m mt-[clamp(2.5rem,9vh,6rem)] max-w-[24ch]" style={d(360)}>
              Inteligência artificial para a segurança e a gestão do Shopping Difusora
            </h1>
          </div>
        </Slide>

        {/* 2 · O desafio */}
        <Slide id="o-desafio" rotulo="O desafio">
          <div className="ap-margem">
            <Rotulo>O desafio</Rotulo>
            <Titulo className="max-w-[22ch]">O shopping já tem câmeras. Falta quem enxergue por elas.</Titulo>
            <ul className="mt-[clamp(2rem,7vh,5rem)] grid gap-[clamp(0.6rem,1vw,1rem)] sm:grid-cols-2 lg:grid-cols-4">
              {DESAFIOS.map((c, i) => (
                <li key={c.titulo} className="ap-in df-cartao flex flex-col p-[clamp(1.1rem,1.8vw,1.8rem)] lg:min-h-[34vh]" style={d(260 + i * 100)}>
                  <Icone nome={c.icone} className={`h-[clamp(2rem,5vh,3rem)] w-[clamp(2rem,5vh,3rem)] ${i === 3 ? "text-[#5FD3FF]" : "text-white/60"}`} />
                  <h3 className="font-titulo mt-auto pt-[clamp(1.25rem,5vh,3rem)] text-[clamp(1.35rem,min(1.9vw,3.4vh),2.2rem)] leading-[1.08] tracking-[-0.03em]">{c.titulo}</h3>
                  <p className="mt-2 text-[clamp(0.9rem,min(1vw,1.9vh),1.1rem)] leading-snug text-white/55">{c.texto}</p>
                </li>
              ))}
            </ul>
          </div>
        </Slide>

        {/* 3 · A solução */}
        <Slide id="a-solucao" rotulo="A solução">
          <div className="ap-margem">
            <Rotulo>A solução</Rotulo>
            <Titulo className="max-w-[28ch]">A IA da AIP sobre as câmeras que o shopping já tem.</Titulo>
            <p className="ap-in ap-texto mt-[clamp(0.9rem,2.5vh,1.6rem)] max-w-[52ch]" style={d(160)}>
              Cada imagem vira alerta, segurança e informação para o negócio.
            </p>
            <div className="ap-fade mt-[clamp(2rem,7vh,4.5rem)]" style={d(250)}>
              <Fluxo />
            </div>
            <div className="ap-in mt-[clamp(1.75rem,5.5vh,3.5rem)] border-t border-white/10 pt-[clamp(1rem,3vh,1.75rem)] md:text-center" style={d(2100)}>
              <p className="text-[clamp(0.95rem,min(1.15vw,2.1vh),1.25rem)] text-white/85">Tudo centralizado em um painel único, no computador e no celular:</p>
              <ul className="mt-3 flex flex-wrap gap-2 md:justify-center">
                {["Alertas", "Mapa das plantas", "Câmeras", "Fluxo", "Relatórios"].map((c) => (
                  <li key={c} className="df-mono border border-[#5FD3FF]/35 px-[1em] py-[0.5em] text-[0.66rem] text-[#5FD3FF]">
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Slide>

        {/* 4 · Segurança */}
        <Slide id="seguranca" rotulo="Segurança" className="!py-[clamp(3.5rem,7vh,5rem)]">
          <div className="ap-margem">
            <div className="mb-[clamp(1.25rem,3.5vh,2.5rem)] flex flex-wrap items-end justify-between gap-4">
              <div>
                <Rotulo>01 · Segurança</Rotulo>
                <Titulo className="max-w-[24ch]">Ver antes, agir na hora.</Titulo>
              </div>
            </div>
            <Cartoes itens={SEGURANCA} colunas="sm:grid-cols-2 lg:grid-cols-5" />
          </div>
        </Slide>

        {/* Integração com os órgãos de segurança da cidade */}
        <Slide id="orgaos-de-seguranca" rotulo="Integração com os órgãos de segurança da cidade">
          <div className="ap-margem">
            <div className="grid items-center gap-x-[4vw] gap-y-8 lg:grid-cols-[1fr_0.9fr]">
              <div>
                <Rotulo>Integração com os órgãos de segurança</Rotulo>
                <Titulo className="max-w-[22ch]">Integração com os órgãos de segurança da cidade.</Titulo>
                <p className="ap-in ap-texto mt-[clamp(0.9rem,2.5vh,1.6rem)] max-w-[46ch]" style={d(160)}>
                  Em uma ocorrência grave, o alerta, a imagem e o clipe chegam de forma rápida e organizada às autoridades, além da segurança do shopping e dos responsáveis no WhatsApp.
                </p>
                <p className="ap-in df-mono mt-4 text-[0.72rem] text-[#FF6343]" style={d(220)}>
                  A AIP detecta, registra e comunica.
                </p>
                <ul className="ap-in mt-4 flex flex-wrap gap-1.5" style={d(280)}>
                  {["Veículo em lista de restrição", "Incêndio", "Briga", "Pessoa da lista de restrição"].map((t) => (
                    <li key={t} className="df-mono border border-white/15 px-2 py-1 text-[0.6rem] text-white/70">
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="ap-in" style={d(300)}>
                <DiagramaOrgaos />
              </div>
            </div>
            <div className="ap-fade mt-[clamp(2rem,6vh,4rem)]" style={d(200)}>
              <LinhaOrgaos />
            </div>
          </div>
        </Slide>

        {/* 5 · Inteligência do negócio */}
        <Slide id="inteligencia-do-negocio" rotulo="Inteligência do negócio" className="!py-[clamp(3.5rem,7vh,5rem)]">
          <div className="ap-margem">
            <div className="mb-[clamp(1.25rem,3.5vh,2.5rem)]">
              <Rotulo>02 · Inteligência do negócio</Rotulo>
              <Titulo className="max-w-[26ch]">O público do shopping, em números reais.</Titulo>
            </div>
            <Cartoes itens={NEGOCIO} colunas="sm:grid-cols-2 lg:grid-cols-4" />
          </div>
        </Slide>

        {/* 6 · Operação */}
        <Slide id="operacao" rotulo="Operação">
          <div className="ap-margem grid items-center gap-x-[5vw] gap-y-10 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <Rotulo>03 · Operação</Rotulo>
              <Titulo>O estacionamento visto em tempo real.</Titulo>
              <p className="ap-in ap-texto mt-[clamp(0.9rem,2.5vh,1.6rem)] max-w-[36ch]" style={d(160)}>
                Quantas vagas estão livres e onde, a qualquer momento.
              </p>
            </div>
            <Cartoes
              colunas="sm:max-w-[34rem]"
              inicio={260}
              itens={[{ mini: "vagas", titulo: "Vagas do estacionamento em tempo real", texto: "Ocupação ao vivo, por setor, no painel e no aplicativo." }]}
            />
          </div>
        </Slide>

        {/* 7 e 8 · Simulação nas plantas (um slide por piso, sem cliques: também vira PDF) */}
        {(
          [
            ["simulacao-1-piso", "piso1", "O shopping visto pela IA: 1º piso."],
            ["simulacao-subsolo", "subsolo", "O shopping visto pela IA: subsolo."],
          ] as const
        ).map(([id, piso, titulo]) => (
          <Slide key={id} id={id} rotulo={titulo} className="!py-[clamp(3.5rem,7vh,5rem)]">
            <div className="ap-margem">
              <div className="mb-[clamp(1rem,2.6vh,1.75rem)]">
                <Rotulo>Simulação · Shopping Difusora</Rotulo>
                <Titulo atraso={60} className="max-w-[34ch] !text-[clamp(1.9rem,min(3.4vw,6vh),4.25rem)]">
                  {titulo}
                </Titulo>
              </div>
              <div className="ap-in" style={d(180)}>
                <PlantaPiso piso={piso} />
              </div>
            </div>
          </Slide>
        ))}

        {/* 8 · Painel e aplicativos */}
        <Slide id="painel-e-aplicativos" rotulo="Painel e aplicativos">
          <div className="ap-margem grid items-center gap-x-[4vw] gap-y-10 lg:grid-cols-[0.7fr_1.3fr]">
            <div>
              <Rotulo>Painel e aplicativos</Rotulo>
              <Titulo>Um painel único para tudo. E o alerta na mão de quem precisa.</Titulo>
              <ul className="mt-[clamp(1.25rem,4vh,2.5rem)] space-y-[clamp(0.5rem,1.6vh,1rem)]">
                {["Alertas, mapa das plantas, câmeras, fluxo e relatórios no mesmo painel", "No computador e no celular", "Alertas com imagem, local e horário", "App da segurança no celular", "WhatsApp dos responsáveis: gerência, administração e manutenção, cada um com os alertas da sua área"].map((t, i) => (
                  <li key={t} className="ap-in ap-pequeno flex gap-3.5 text-white/75" style={d(220 + i * 90)}>
                    <Marca />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="lg:flex lg:items-end lg:gap-[clamp(1rem,1.8vw,2rem)]">
              <div className="ap-in min-w-0 flex-1" style={d(200)}>
                <Painel />
                <p className="mt-3 text-[0.75rem] text-white/40">Painel ilustrativo. Dados fictícios.</p>
              </div>
              <div className="ap-in mt-8 shrink-0 lg:mb-6 lg:mt-0 lg:w-[clamp(11rem,14vw,15rem)]" style={d(900)}>
                <AppSeguranca />
              </div>
            </div>
          </div>
        </Slide>

        {/* 9 · Extras */}
        <Slide id="extras" rotulo="Extras opcionais">
          <div className="ap-margem">
            <Rotulo>Extras opcionais</Rotulo>
            <Titulo className="max-w-[26ch]">Para levar a inteligência até as lojas.</Titulo>
            <ul className="mt-[clamp(2rem,6vh,4rem)] grid gap-[clamp(0.75rem,1.2vw,1.25rem)] md:grid-cols-2">
              {(
                [
                  { mini: "lojista", titulo: "App do lojista", texto: "A loja avisa a segurança pelo celular, com foto e local." },
                  { mini: "furto", titulo: "Módulo “possível furto”", texto: "Alerta quando um produto é escondido dentro da loja, oferecido a cada lojista como serviço adicional." },
                ] as Cartao[]
              ).map((c, i) => (
                <li key={c.titulo} className="ap-in df-cartao grid gap-5 p-[clamp(1.1rem,1.8vw,1.8rem)] sm:grid-cols-[0.9fr_1.1fr] sm:items-center" style={d(240 + i * 120)}>
                  <Mini nome={c.mini} />
                  <div>
                    <span className="df-mono inline-block border border-white/20 px-2 py-1 text-[0.6rem] text-white/60">Contratado à parte</span>
                    <h3 className="font-titulo mt-3 text-[clamp(1.5rem,min(2.2vw,4vh),2.5rem)] leading-[1.05] tracking-[-0.035em]">{c.titulo}</h3>
                    <p className="mt-2 text-[clamp(0.92rem,min(1.05vw,1.95vh),1.15rem)] leading-snug text-white/60">{c.texto}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Slide>

        {/* 10 · Benefícios */}
        <Slide id="beneficios" rotulo="Benefícios">
          <div className="ap-margem">
            <Rotulo>Benefícios</Rotulo>
            <Titulo className="max-w-[24ch]">O que o Shopping Difusora ganha.</Titulo>
            <ul className="mt-[clamp(2rem,6vh,4rem)] grid gap-[clamp(0.6rem,1vw,1rem)] sm:grid-cols-2 lg:grid-cols-3">
              {BENEFICIOS.map((b, i) => (
                <li key={b.titulo} className="ap-in df-cartao flex flex-col p-[clamp(1.1rem,1.6vw,1.6rem)] lg:min-h-[22vh]" style={d(240 + i * 100)}>
                  <Icone nome={b.icone} className="h-[clamp(2rem,5vh,3rem)] w-[clamp(2rem,5vh,3rem)] text-[#5FD3FF]" />
                  <h3 className="font-titulo mt-auto pt-[clamp(1.25rem,5vh,3rem)] text-[clamp(1.25rem,min(1.6vw,2.9vh),1.85rem)] leading-[1.12] tracking-[-0.03em]">{b.titulo}</h3>
                </li>
              ))}
            </ul>
          </div>
        </Slide>

        {/* 11 · Investimento: implantação (valor único) + mensalidade (recorrente) */}
        <Slide id="investimento" rotulo="Investimento">
          <div className="ap-margem">
            <Rotulo>Investimento</Rotulo>
            <Titulo className="max-w-[24ch]">Implantação uma única vez. Depois, a mensalidade.</Titulo>
            <p className="ap-in ap-texto mt-[clamp(0.9rem,2.5vh,1.6rem)] max-w-[52ch]" style={d(160)}>
              O investimento tem duas partes: a implantação, paga uma vez no início, e a mensalidade, que mantém a IA funcionando.
            </p>
            <div className="mt-[clamp(1.5rem,4.5vh,3rem)] grid gap-[clamp(0.75rem,1.4vw,1.25rem)] md:grid-cols-2">
              {/* implantação */}
              <div className="ap-in df-cartao flex flex-col p-[clamp(1.1rem,2vw,2rem)]" style={d(260)}>
                <p className="df-mono text-[0.68rem] text-white/55">Implantação · valor único</p>
                <p className="font-titulo mt-2 text-[clamp(1.5rem,min(2.2vw,3.8vh),2.4rem)] leading-tight tracking-[-0.03em]">Investimento inicial</p>
                <ul className="mt-[clamp(1rem,2.6vh,1.6rem)] grid gap-[clamp(0.8rem,2vh,1.2rem)]">
                  {[
                    { icone: "ia" as NomeIcone, titulo: "Implantação da IA nas câmeras", texto: "Configuração, calibração e ativação. O valor varia conforme a quantidade de câmeras." },
                    { icone: "dispositivos" as NomeIcone, titulo: "Implementação dos aplicativos", texto: "Painel de gestão, app da equipe de segurança e alertas no WhatsApp dos responsáveis (o app do lojista é opcional, à parte)." },
                    { icone: "camera" as NomeIcone, titulo: "Novas câmeras, se for necessário", texto: "A AIP dá todo o suporte, do projeto à instalação, com orçamento à parte conforme a necessidade." },
                  ].map((x) => (
                    <li key={x.titulo} className="flex gap-3">
                      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center border border-white/20 text-white/80">
                        <Icone nome={x.icone} className="h-[52%] w-[52%]" />
                      </span>
                      <span>
                        <span className="block text-[clamp(0.95rem,min(1.1vw,2vh),1.15rem)] text-white">{x.titulo}</span>
                        <span className="mt-0.5 block text-[clamp(0.82rem,min(0.95vw,1.75vh),1rem)] leading-snug text-white/60">{x.texto}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              {/* mensalidade */}
              <div className="ap-in flex flex-col border border-[#5FD3FF]/45 bg-[#5FD3FF]/[0.05] p-[clamp(1.1rem,2vw,2rem)]" style={d(380)}>
                <p className="df-mono text-[0.68rem] text-[#5FD3FF]">Mensalidade · recorrente</p>
                <p className="font-titulo mt-2 text-[clamp(1.5rem,min(2.2vw,3.8vh),2.4rem)] leading-tight tracking-[-0.03em]">
                  A partir de <span className="text-[#5FD3FF]">R$ {AIP_BASE}</span> por câmera/mês
                </p>
                <p className="mt-2 text-[clamp(0.85rem,min(1vw,1.85vh),1.05rem)] leading-snug text-white/65">
                  Valor regressivo: quanto mais câmeras, menor o valor por câmera.
                </p>
                <p className="df-mono mt-[clamp(1rem,2.6vh,1.6rem)] text-[0.62rem] text-white/45">Inclui</p>
                <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                  {["IA funcionando 24 horas", "Hospedagem", "Atualizações contínuas", "Integração com os órgãos de segurança da cidade", "Suporte", "Relatórios"].map((t) => (
                    <li key={t} className="flex gap-2 text-[clamp(0.85rem,min(0.98vw,1.8vh),1.02rem)] leading-snug text-white/85">
                      <span aria-hidden className="mt-[0.45em] h-1.5 w-1.5 shrink-0 bg-[#5FD3FF]" />
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="ap-in mt-[clamp(1rem,2.6vh,1.6rem)] max-w-[70ch] border-l border-white/25 pl-4 text-[clamp(0.85rem,min(1vw,1.85vh),1.05rem)] leading-snug text-white/60" style={d(500)}>
              Os valores de implantação e da mensalidade são definidos após o mapeamento das câmeras, de acordo com a quantidade e a necessidade do shopping.
            </p>
          </div>
        </Slide>

        {/* 12 · Comparativo com a câmera de IA embarcada */}
        <Slide id="comparativo" rotulo="Comparativo">
          <div className="ap-margem grid gap-x-[4vw] gap-y-10 lg:grid-cols-[1fr_1fr] lg:items-center">
            <div>
              <Rotulo>Comparativo</Rotulo>
              <Titulo className="max-w-[20ch]">Muito abaixo de trocar todas as câmeras.</Titulo>
              <p className="ap-in ap-texto mt-[clamp(0.9rem,2.5vh,1.6rem)] max-w-[42ch]" style={d(160)}>
                Com a AIP existe a implantação e a mensalidade. Ainda assim, o investimento fica muito abaixo de trocar as câmeras por modelos com IA embarcada.
              </p>
              <div className="ap-in mt-[clamp(1.5rem,4vh,2.5rem)] border-l border-[#5FD3FF] pl-5" style={d(260)}>
                <p className="text-[clamp(0.95rem,min(1.15vw,2.1vh),1.25rem)] leading-snug text-white/80">
                  A câmera com IA embarcada custa caro e trabalha sozinha, com recursos básicos. A AIP leva uma inteligência mais completa às câmeras que o shopping já possui:
                </p>
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {EXCLUSIVO.map((t) => (
                    <li key={t} className="df-mono border border-white/15 px-2 py-1 text-[0.6rem] text-white/70">
                      {t}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[clamp(0.85rem,min(1vw,1.85vh),1.05rem)] leading-snug text-white/55">Funções exclusivas da AIP, que não vêm em câmeras comuns nem nas câmeras com IA embarcada. Sem obra, sem trocar equipamentos e com implantação em até 15 dias.</p>
              </div>
            </div>

            <div>
              <p className="ap-in df-mono mb-3 text-[0.66rem] text-white/50" style={d(200)}>
                Exemplo com {EXEMPLO_CAMERAS} câmeras
              </p>
              <div className="ap-in df-cartao p-[clamp(1rem,1.8vw,1.75rem)]" style={d(280)}>
                <p className="text-[clamp(0.9rem,min(1.05vw,1.95vh),1.15rem)] text-white/70">Trocar por câmeras com IA embarcada</p>
                <p className="mt-1 text-[0.8rem] text-white/45">
                  {EXEMPLO_CAMERAS} × R$ {PRECO_EMBARCADA.toLocaleString("pt-BR")} (ata federal), só em equipamento, pago no início
                </p>
                <div className="mt-3 h-[clamp(1.6rem,3.6vh,2.25rem)] bg-white/[0.05]">
                  <div className="ap-linha-x h-full w-full bg-white/70" style={{ "--d": "500ms", "--t": "1200ms" } as CSSProperties} />
                </div>
                <p className="ap-num mt-2 text-[clamp(1.6rem,min(2.6vw,4.6vh),2.8rem)] leading-none text-white">
                  R$ <Conta ate={TOTAL_EMBARCADA} milhar atraso={500} />
                </p>
              </div>
              <div className="ap-in mt-[clamp(0.6rem,1.2vw,1rem)] border border-[#5FD3FF]/45 bg-[#5FD3FF]/[0.05] p-[clamp(1rem,1.8vw,1.75rem)]" style={d(420)}>
                <p className="text-[clamp(0.9rem,min(1.05vw,1.95vh),1.15rem)] text-white">Com a AIP: implantação + mensalidade</p>
                <p className="mt-1 text-[0.8rem] text-white/55">
                  As mesmas {EXEMPLO_CAMERAS} câmeras que o shopping já tem. Implantação paga uma vez e mensalidade com valor regressivo de <span className="text-white/40 line-through">R$ {AIP_BASE}</span>{" "}
                  <span className="text-white">R$ {AIP_POR_CAMERA}</span> por câmera/mês
                </p>
                <div className="mt-3 flex h-[clamp(1.6rem,3.6vh,2.25rem)] bg-white/[0.05]">
                  <div className="ap-linha-x h-full bg-[repeating-linear-gradient(135deg,rgb(95_211_255/0.55)_0_4px,transparent_4px_8px)]" style={{ width: "4%", "--d": "900ms", "--t": "500ms" } as CSSProperties} />
                  <div className="ap-linha-x h-full bg-[#5FD3FF]" style={{ width: `${Math.max(2, (AIP_MES / TOTAL_EMBARCADA) * 100)}%`, "--d": "1300ms", "--t": "400ms" } as CSSProperties} />
                </div>
                <div className="mt-2 flex flex-wrap items-end gap-x-3 gap-y-1">
                  <p className="df-mono text-[0.7rem] text-white/70">Implantação (valor único)</p>
                  <span className="ap-num text-[clamp(1.1rem,min(1.6vw,2.8vh),1.6rem)] leading-none text-white/50">+</span>
                  <p className="ap-num text-[clamp(1.6rem,min(2.6vw,4.6vh),2.8rem)] leading-none text-[#5FD3FF]">
                    R$ <Conta ate={AIP_MES} milhar atraso={1300} />
                    <span className="text-[0.45em] text-white/60"> /mês</span>
                  </p>
                </div>
                <p className="mt-3 text-[0.85rem] leading-snug text-white/65">
                  Mesmo somando a implantação e a mensalidade, fica muito abaixo de trocar todas as câmeras, com muito mais funções e sem obra.
                </p>
              </div>
              <p className="ap-fade mt-3 text-[clamp(0.6rem,1.1vh,0.74rem)] leading-relaxed text-white/35" style={d(1400)}>
                Referência: Intelbras VIP 9460 ULTRA IA FT por R$ 13.852 na ata de registro de preço federal (lfcgoverno.com.br). O maior preço encontrado foi R$ 17.678 (NJR Tecnologia · njrtecnologia.com.br). Preços consultados em novembro de 2026, sem instalação, servidor e software. Mensalidade da AIP ilustrativa, com desconto regressivo para 40 câmeras; a implantação e o valor final são definidos após o mapeamento.
              </p>
            </div>
          </div>
        </Slide>

        {/* 12 · Próximos passos */}
        <Slide id="proximos-passos" rotulo="Próximos passos">
          <div className="ap-margem">
            <Rotulo>Próximos passos</Rotulo>
            <Titulo className="mb-[clamp(2rem,7vh,4.5rem)] max-w-[24ch]">Do primeiro encontro ao shopping funcionando.</Titulo>
            <div className="ap-fade" style={d(100)}>
              <Passos />
            </div>
          </div>
        </Slide>

        {/* 13 · Encerramento */}
        <Slide id="contato" rotulo="Contato" className="text-center">
          <div aria-hidden className="ap-grade" />
          <div className="ap-margem relative flex flex-col items-center">
            <p className="ap-in ap-titulo-m max-w-[22ch]" style={d(0)}>
              Vamos levar inteligência ao Shopping Difusora.
            </p>
            <div className="ap-in mt-[clamp(2rem,6vh,4rem)] flex items-center justify-center gap-[clamp(1rem,2.5vw,2.5rem)]" style={d(150)}>
              <LogoAIPNome logo="h-[clamp(1.6rem,4.4vh,3rem)]" nome="text-[clamp(0.45rem,0.85vh,0.62rem)]" />
              <span aria-hidden className="h-[clamp(2rem,6vh,4rem)] w-px bg-white/20" />
              <LogoDifusora className="h-[clamp(3rem,8vh,5.5rem)]" />
            </div>
            <ul className="ap-in mt-[clamp(2rem,6vh,4rem)] flex flex-col items-center gap-3 sm:flex-row sm:gap-8" style={d(300)}>
              <li>
                <a href="https://wa.me/5581998027146" className="df-mono flex items-center gap-2.5 border border-white/20 bg-[#1c1f22] px-5 py-3.5 text-[0.75rem] text-white transition-colors hover:bg-white hover:text-black">
                  WhatsApp (81) 99802-7146
                </a>
              </li>
              <li>
                <a href="https://aipbrasil.com" className="df-mono flex items-center gap-2.5 border border-white/20 px-5 py-3.5 text-[0.75rem] text-white/85 transition-colors hover:bg-white hover:text-black">
                  aipbrasil.com
                </a>
              </li>
            </ul>
          </div>
        </Slide>
      </main>
    </div>
  );
}
