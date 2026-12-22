"use client";

import type { CSSProperties, ReactNode } from "react";
import { Icone, type NomeIcone } from "../../_compartilhado/Icones";
import { LogoAIPNome } from "../../_compartilhado/Logos";
import { Marca, Moldura, Rotulo, useNavegacao } from "../../_compartilhado/Moldura";
import { Conta, d, Slide } from "../../_compartilhado/slide";
import { Mini, type NomeMini } from "../difusora/Visuais";
import { IconeGanho, MockupPlaca, MockupPost, MockupVideo, Selo, type NomeGanho } from "./Campanha";
import { IlustraIA } from "./IlustracoesIA";
import { MapaEstrategico } from "./Mapa";
import { Cantos, CelularGestor, LogoF360, PainelCidade, SimboloF360 } from "./Visuais";

// Proposta à Prefeitura de Agrestina (PE) com o Fortaleza 360. Página oculta:
// sem link no site, fora do sitemap, noindex. Mesmo modo apresentação das
// propostas anteriores, com a identidade nova da AIP.

const TOTAL = 16;
const C = "#5FD3FF";
const Q = "#FF6343";
const BRL = (n: number) => n.toLocaleString("pt-BR");

/* ------------------------------ peças ------------------------------ */

function Titulo({ children, atraso = 80, className = "" }: { children: ReactNode; atraso?: number; className?: string }) {
  return (
    <h2 className={`ap-in ap-titulo-m ${className}`} style={d(atraso)}>
      {children}
    </h2>
  );
}

type Cartao = { mini?: NomeMini; visual?: ReactNode; titulo: string; texto?: string; destaque?: boolean };

function Cartoes({ itens, colunas = "sm:grid-cols-2 lg:grid-cols-3", inicio = 200, empilha = false }: { itens: Cartao[]; colunas?: string; inicio?: number; empilha?: boolean }) {
  return (
    <ul className={`grid gap-[clamp(0.6rem,1vw,1rem)] ${colunas}`}>
      {itens.map((c, i) => (
        <li key={c.titulo} className={`ap-in df-cartao flex p-[clamp(0.8rem,1.2vw,1.2rem)] sm:flex-col sm:gap-3 ${empilha ? "flex-col gap-3" : "gap-4"} ${c.destaque ? "!border-[#FF6343]/60 !bg-[#FF6343]/[0.06]" : ""}`} style={d(inicio + i * 70)}>
          <div className={`shrink-0 sm:w-full ${empilha ? "w-full" : "w-[38%]"}`}>{c.visual ?? (c.mini && <Mini nome={c.mini} />)}</div>
          <div className="min-w-0">
            {c.destaque && <span className="df-mono mb-2 inline-block border border-[#FF6343]/60 px-1.5 py-0.5 text-[0.55rem] text-[#FF6343]">Destaque</span>}
            <h3 className="font-titulo text-[clamp(1.05rem,min(1.3vw,2.3vh),1.4rem)] leading-[1.15] tracking-[-0.02em] text-white">{c.titulo}</h3>
            {c.texto && <p className="mt-1.5 text-[clamp(0.82rem,min(0.92vw,1.7vh),1rem)] leading-snug text-white/55">{c.texto}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Linha do tempo genérica (horizontal no computador, vertical no celular). */
function Linha({ etapas, cor = C, colunas = "md:grid-cols-4", inicio = 450, dur = 2000 }: { etapas: { titulo: string; texto: string; icone: NomeIcone }[]; cor?: string; colunas?: string; inicio?: number; dur?: number }) {
  const n = etapas.length;
  const quando = (i: number) => inicio + (dur * i) / (n - 1);
  const borda = `${50 / n}%`;
  return (
    <div className="relative">
      <div aria-hidden className="absolute top-[clamp(1.4rem,3.2vh,1.875rem)] hidden h-px bg-white/15 md:block" style={{ left: borda, right: borda }}>
        <div className="ap-linha-x h-full w-full" style={{ background: cor, "--d": `${inicio}ms`, "--t": `${dur}ms`, transitionTimingFunction: "linear" } as CSSProperties} />
      </div>
      <div aria-hidden className="absolute bottom-8 left-[clamp(1.4rem,3.2vh,1.875rem)] top-6 w-px bg-white/15 md:hidden">
        <div className="ap-linha-y h-full w-full" style={{ background: cor, "--d": `${inicio}ms`, "--t": `${dur}ms`, transitionTimingFunction: "linear" } as CSSProperties} />
      </div>
      <ol className={`relative grid gap-6 md:gap-4 ${colunas}`}>
        {etapas.map((e, i) => (
          <li key={e.titulo} className="flex gap-5 md:flex-col md:items-center md:gap-0 md:text-center">
            <span className="relative h-[clamp(2.8rem,6.4vh,3.75rem)] w-[clamp(2.8rem,6.4vh,3.75rem)] shrink-0">
              <span className="absolute inset-0 flex items-center justify-center border border-white/20 bg-black text-white/35">
                <Icone nome={e.icone} className="h-[44%] w-[44%]" />
              </span>
              <span className="ap-fade absolute inset-0 flex items-center justify-center border bg-black" style={{ borderColor: cor, color: cor, ...d(quando(i)) }}>
                <Icone nome={e.icone} className="h-[44%] w-[44%]" />
              </span>
            </span>
            <span className="ap-acende min-w-0 md:mt-4" style={d(quando(i))}>
              <span className="ap-num block text-[0.78rem]" style={{ color: cor }}>
                0{i + 1}
              </span>
              <span className="font-titulo mt-1 block text-[clamp(1.15rem,min(1.5vw,2.7vh),1.7rem)] leading-tight tracking-[-0.03em]">{e.titulo}</span>
              <span className="mt-1 block text-[clamp(0.85rem,min(0.95vw,1.75vh),1.05rem)] leading-snug text-white/60 md:mx-auto md:max-w-[22ch]">{e.texto}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** As quatro camadas do Fortaleza 360, empilhadas em perspectiva. */
function PilhaCamadas() {
  const camadas = [
    { n: "04", t: "Integração com os órgãos de segurança", s: "Polícia · Guarda Municipal · Bombeiros", cor: Q },
    { n: "03", t: "Painel integrado", s: "Tudo em uma tela, no computador e no celular", cor: "#fff" },
    { n: "02", t: "8 totens Atalaia", s: "Em cada entrada da cidade e no centro", cor: C },
    { n: "01", t: "70 câmeras com IA", s: "O cerco e os pontos estratégicos", cor: C },
  ];
  return (
    <div className="relative mx-auto w-full max-w-[34rem] lg:max-w-[25rem]">
      <svg viewBox="0 0 400 330" className="block h-auto w-full" fill="none" aria-hidden>
        {camadas.map((c, i) => {
          const y = 40 + i * 70;
          return (
            <g key={c.n} className="ap-in" style={d(250 + (3 - i) * 160)}>
              <path d={`M200 ${y}L360 ${y + 40}L200 ${y + 80}L40 ${y + 40}Z`} fill="#0b0f12" stroke={c.cor} strokeOpacity={i === 3 ? 0.9 : 0.55} />
              <path d={`M40 ${y + 40}V${y + 46}L200 ${y + 86}L360 ${y + 46}V${y + 40}`} fill="#06080a" stroke={c.cor} strokeOpacity="0.3" />
              {i === 3 &&
                [
                  [130, y + 40],
                  [200, y + 22],
                  [270, y + 40],
                  [200, y + 58],
                  [165, y + 31],
                  [235, y + 49],
                ].map(([x, yy], k) => <circle key={k} cx={x} cy={yy} r="3" fill={C} className="df-pisca" style={{ "--dur": `${1.4 + k * 0.2}s` } as CSSProperties} />)}
              {i === 2 &&
                [
                  [140, y + 40],
                  [200, y + 26],
                  [260, y + 40],
                ].map(([x, yy], k) => (
                  <g key={k}>
                    <rect x={x - 3} y={yy - 12} width="6" height="14" fill="#fff" />
                    <circle cx={x} cy={yy - 15} r="2" fill={k % 2 ? "#3B7BFF" : "#FF3B3B"} className="df-pisca" style={{ "--dur": "0.9s" } as CSSProperties} />
                  </g>
                ))}
              {i === 1 && <rect x="160" y={y + 28} width="80" height="24" fill="none" stroke="#fff" strokeOpacity="0.5" />}
              {i === 0 && <path d={`M150 ${y + 40}H250M200 ${y + 25}V${y + 55}`} stroke={Q} strokeOpacity="0.7" strokeDasharray="3 4" className="df-fluxo" />}
            </g>
          );
        })}
        <path d="M200 14V300" stroke={C} strokeOpacity="0.25" strokeDasharray="2 5" className="df-fluxo" />
      </svg>
      <ol className="mt-2 grid gap-2 sm:grid-cols-2">
        {[...camadas].reverse().map((c, i) => (
          <li key={c.n} className="ap-in flex gap-3 border-l pl-3" style={{ borderColor: c.cor === "#fff" ? "rgb(255 255 255 / 0.5)" : c.cor, ...d(400 + i * 120) }}>
            <span className="ap-num text-[0.75rem]" style={{ color: c.cor === "#fff" ? "rgb(255 255 255 / 0.7)" : c.cor }}>
              {c.n}
            </span>
            <span>
              <span className="block text-[0.95rem] leading-tight text-white">{c.t}</span>
              <span className="mt-0.5 block text-[0.78rem] leading-snug text-white/50">{c.s}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Alerta saindo da ocorrência para segurança, responsáveis e autoridades. */
function DiagramaOrgaos() {
  const destinos = [
    { t1: "PREFEITURA", t2: "painel e app", cor: C },
    { t1: "RESPONSÁVEIS", t2: "WhatsApp, por área", cor: C },
    { t1: "ÓRGÃOS DE SEGURANÇA", t2: "Polícia · Guarda Municipal · Bombeiros", cor: Q },
  ];
  return (
    <div className="relative border border-white/10 bg-[#050607] p-4 md:p-6">
      <div aria-hidden className="ap-varredura" style={{ "--t": "9s" } as CSSProperties} />
      <div className="relative flex flex-col gap-4 md:flex-row md:items-center md:gap-0">
        <div className="flex items-center gap-3 md:w-[34%] md:flex-col md:text-center">
          <span className="relative flex h-14 w-14 shrink-0 items-center justify-center border border-[#FF6343]/70 bg-[#FF6343]/[0.06] md:h-20 md:w-20">
            <span className="absolute inset-0 border border-[#FF6343] ap-onda" />
            <SimboloF360 className="h-8 w-8 md:h-11 md:w-11" />
          </span>
          <span className="ag-mono text-[0.7rem] text-white/70">Ocorrência detectada</span>
        </div>
        <svg viewBox="0 0 60 120" className="hidden h-32 w-[14%] md:block" preserveAspectRatio="none" fill="none" aria-hidden>
          {[14, 60, 106].map((y, i) => (
            <path key={y} d={`M0 60C30 60 30 ${y} 60 ${y}`} stroke={i === 2 ? Q : C} strokeWidth="1.4" className="df-fluxo" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        <ul className="ml-6 grid flex-1 gap-2 border-l border-dashed border-white/25 pl-4 md:ml-0 md:border-0 md:pl-0">
          {destinos.map((x) => (
            <li key={x.t1} className="border border-white/10 py-2 pl-3 pr-2" style={{ borderLeft: `3px solid ${x.cor}` }}>
              <span className="ag-mono block text-[0.68rem] text-white">{x.t1}</span>
              <span className="mt-0.5 block text-[0.8rem] text-white/60">{x.t2}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/* ------------------------------ conteúdo ------------------------------ */

const NUMEROS: { valor: ReactNode; un: string; rot: string }[] = [
  { valor: <Conta ate={24680} milhar atraso={300} />, un: "habitantes", rot: "População estimada em 2025" },
  { valor: <Conta ate={200} atraso={400} />, un: "km²", rot: "Área do município" },
  { valor: "~5,4", un: "km²", rot: "Área urbana" },
  { valor: <Conta ate={153} atraso={500} />, un: "km", rot: "Distância até o Recife" },
];

const DESAFIOS: { icone: NomeIcone; titulo: string; texto: string }[] = [
  { icone: "mapa", titulo: "Segurança sem visão do todo", texto: "Ninguém enxerga, ao mesmo tempo, as entradas, o centro, os prédios públicos e os bairros." },
  { icone: "alerta", titulo: "Ocorrências descobertas depois", texto: "O problema só aparece quando alguém avisa, e muitas vezes já é tarde." },
  { icone: "equipe", titulo: "Pouca gente para vigiar", texto: "Não há efetivo para cobrir a cidade inteira, de dia e de noite." },
];

const IA: Cartao[] = [
  { visual: <IlustraIA nome="fogo" />, titulo: "Detecção de fumaça e incêndio", texto: "Fumaça e fogo avisados na hora, com foto e local, antes de o incêndio se espalhar. Bombeiros acionados com a imagem.", destaque: true },
  { visual: <IlustraIA nome="placas" />, titulo: "Leitura de placas nas entradas e saídas", texto: "Todo veículo que entra e sai da cidade, com lista de restrição de veículos e alerta imediato." },
  { visual: <IlustraIA nome="busca" />, titulo: "Busca visual", texto: "Criança ou idoso perdido, suspeito pela roupa, cor e horário, sempre com confirmação humana." },
  { visual: <IlustraIA nome="briga" />, titulo: "Briga, correria e aglomeração", texto: "Situações fora do normal avisadas na hora, em praças, feira e eventos." },
  { visual: <IlustraIA nome="cerca" />, titulo: "Cerca digital nos prédios públicos", texto: "Escolas, UBS e secretarias protegidas fora do horário de funcionamento." },
  { visual: <IlustraIA nome="caida" />, titulo: "Pessoa caída e emergência", texto: "Alerta imediato para o socorro chegar mais rápido." },
  { visual: <IlustraIA nome="restricao" />, titulo: "Lista de restrição", texto: "Pessoas e veículos indicados pelas autoridades, avisados assim que aparecem." },
  { visual: <IlustraIA nome="offline" />, titulo: "Câmera offline avisada na hora", texto: "Se uma câmera para, a equipe técnica sabe no mesmo minuto." },
  { visual: <IlustraIA nome="relatorio" />, titulo: "Relatórios para a gestão", texto: "Fluxo de veículos e pessoas, horários e pontos críticos para decidir com dados." },
];

const ETAPAS_ORGAOS: { titulo: string; texto: string; icone: NomeIcone }[] = [
  { titulo: "A IA detecta", texto: "a ocorrência nas câmeras ou nos Atalaias", icone: "ia" },
  { titulo: "A prefeitura é avisada", texto: "no painel e no WhatsApp dos responsáveis", icone: "alerta" },
  { titulo: "Os órgãos são acionados", texto: "com o alerta, a imagem e o clipe prontos", icone: "escudo" },
  { titulo: "Resposta mais rápida", texto: "com informação clara desde o primeiro minuto", icone: "visto" },
];

const REFERENCIAS: { nome: string; sub: string; valor: string; detalhe: string; precos: string[]; fonte: { t: string; href: string }[] }[] = [
  {
    nome: "Prefeitura de São Paulo",
    sub: "Smart Sampa · até 40 mil câmeras",
    valor: "≈ R$ 588 mi",
    detalhe: "em 60 meses",
    precos: ["Câmera fixa com analítico: R$ 301,79/mês", "Câmera de leitura de placa: R$ 417,15/mês"],
    fonte: [
      { t: "Prefeitura de São Paulo", href: "https://prefeitura.sp.gov.br/w/noticia/prefeito-assina-contrato-para-o-inicio-do-smart-sampa-maior-programa-de-videomonitoramento-da-cidade-com-ate-40-mil-cameras-2" },
      { t: "PDTIC SMSU 2025", href: "https://tecnologia.prefeitura.sp.gov.br/wp-content/uploads/2025/11/pdsticSMSU2025_20251113.pdf" },
      { t: "OAB-SP", href: "https://www.oabsp.org.br/upload/4047700242.pdf" },
    ],
  },
  {
    nome: "Governo de Goiás",
    sub: "Videomonitoramento com IA · 3 regiões",
    valor: "R$ 90,7 mi",
    detalhe: "em 60 meses (estimado)",
    precos: ["Câmera com reconhecimento facial: R$ 635,50/mês", "Câmera de leitura de placa: R$ 821,26/mês"],
    fonte: [{ t: "Termo de Referência", href: "https://goias.gov.br/governo/wp-content/uploads/sites/11/2025/05/ANEXO-I-TERMO-DE-REFERENCIA-ATUALIZADO.pdf" }],
  },
  {
    nome: "CONISA",
    sub: "Consórcio intermunicipal · Alagoas",
    valor: "R$ 119,9 mi",
    detalhe: "por ano (12 meses, prorrogável)",
    precos: ["Câmera inteligente (facial, placas e contagem): R$ 3.332,33/mês", "Câmera de leitura de placa: R$ 3.275,67/mês"],
    fonte: [{ t: "Termo de Referência, Processo nº 07170003/2025, Santana do Ipanema/AL (17/07/2025)", href: "" }],
  },
  {
    nome: "Governo de Pernambuco",
    sub: "Videomonitoramento de vias públicas · 1.347 câmeras",
    valor: "R$ 122,5 mi",
    detalhe: "em 5 anos",
    precos: ["Câmeras, transmissão e centros de gerenciamento de imagens em vias públicas do estado"],
    fonte: [{ t: "Marco Zero Conteúdo (04/07/2025)", href: "https://marcozero.org/contrato-milionario-de-cameras-de-seguranca-do-governo-de-pernambuco-enfrenta-onda-de-problemas/" }],
  },
];

const GANHOS: { icone: NomeGanho; titulo: string; texto: string }[] = [
  { icone: "dissuasao", titulo: "Menos furtos e assaltos", texto: "Câmeras com IA em todas as entradas e no centro inibem o crime: quem pensa em agir sabe que a cidade inteira é monitorada." },
  { icone: "resposta", titulo: "Resposta mais rápida", texto: "A ocorrência é detectada na hora. Polícia, Guarda e Bombeiros recebem as imagens em segundos, sem esperar alguém ligar." },
  { icone: "veiculo", titulo: "Veículo roubado identificado na entrada", texto: "O cerco de placas avisa assim que um veículo de interesse entra na cidade." },
  { icone: "prova", titulo: "Prova e investigação", texto: "Clipes prontos e busca por características esclarecem ocorrências em minutos, não em dias." },
  { icone: "comercio", titulo: "Comércio mais seguro", texto: "Centro e feira protegidos atraem investimento e movimento para a cidade." },
  { icone: "patrimonio", titulo: "Patrimônio público protegido à noite", texto: "Escolas, UBS e prédios públicos com menos vandalismo e menos prejuízo para os cofres públicos." },
  { icone: "dados", titulo: "Gestão com dados", texto: "Relatórios mensais de ocorrências, fluxo de veículos e pontos críticos para planejar a segurança." },
  { icone: "referencia", titulo: "Agrestina como referência", texto: "Uma das primeiras cidades do Agreste com um cerco inteligente por IA: moderna, tecnológica e segura." },
];

const IMPACTO: { n: string; t: string; conta?: number }[] = [
  { n: "70", t: "câmeras com IA", conta: 70 },
  { n: "9", t: "acessos com leitura de placas", conta: 9 },
  { n: "8", t: "totens Atalaia", conta: 8 },
  { n: "Na hora", t: "alerta e imagens em segundos" },
  { n: "24h", t: "por dia, todos os dias" },
];

const LANCAMENTO: { titulo: string; texto: string }[] = [
  { titulo: "Placas nas entradas da cidade", texto: "“Cidade monitorada por inteligência artificial”. Arte criada pela AIP; a produção física entra na infraestrutura. A placa já inibe o crime." },
  { titulo: "Vídeo institucional", texto: "O cerco, os Atalaias e o painel funcionando, prontos para a Prefeitura apresentar." },
  { titulo: "Kit de lançamento", texto: "Release para a imprensa, posts para as redes sociais e material para o evento de anúncio oficial." },
  { titulo: "Relatório trimestral de resultados", texto: "Dados prontos para a Prefeitura divulgar à população." },
  { titulo: "Selo “Agrestina Fortaleza 360 · Cidade Protegida”", texto: "Identidade para a comunicação institucional." },
];

const IMPLANTACAO: [string, string, number][] = [
  ["Implantação da IA", "70 × R$ 1.000", 70 * 1000],
  ["Instalação das câmeras", "70 × R$ 350", 70 * 350],
  ["Instalação dos totens Atalaia", "8 × R$ 6.000", 8 * 6000],
  ["Projeto técnico, painel e aplicativos", "", 89000],
  ["Logística e deslocamento técnico", "", 3500],
];
const SUBTOTAL_SERVICOS = IMPLANTACAO.reduce((s, [, , v]) => s + v, 0); // 235.000
const CAMERAS = 70 * 329; // 23.030
const TOTAL_IMPLANTACAO = SUBTOTAL_SERVICOS + CAMERAS; // 258.030
const MENSAL: [string, string, number][] = [
  ["IA por câmera", "70 × R$ 250", 70 * 250],
  ["Totens Atalaia", "8 × R$ 1.500", 8 * 1500],
];
const TOTAL_MENSAL = MENSAL.reduce((s, [, , v]) => s + v, 0); // 29.500
const CENTRAL = 70 * 150; // 10.500 · opcional

const PASSOS: { titulo: string; texto: string; icone: NomeIcone }[] = [
  { titulo: "Reunião de alinhamento", texto: "com a prefeitura", icone: "equipe" },
  { titulo: "Vistoria técnica", texto: "e validação dos pontos", icone: "mapa" },
  { titulo: "Projeto técnico final", texto: "e orçamento da infraestrutura", icone: "painel" },
  { titulo: "Contratação", texto: "pelo instrumento legal adequado", icone: "visto" },
  { titulo: "Implantação", texto: "câmeras, Atalaias, painel e integração", icone: "conecta" },
  { titulo: "Acompanhamento", texto: "contínuo e evolução", icone: "expansao" },
];

/* ------------------------------ apresentação ------------------------------ */

export default function Apresentacao() {
  const atual = useNavegacao(TOTAL);

  return (
    <div className="ap-difusora ap-agrestina">
      <noscript>
        <style>{`.ap-in,.ap-fade,.ap-acende,.ap-linha-x,.ap-linha-y,.ap-barra{opacity:1!important;transform:none!important}`}</style>
      </noscript>
      <Moldura atual={atual} total={TOTAL} />

      <main>
        {/* 1 · Capa */}
        <Slide id="capa" rotulo="Capa" className="text-center">
          <div aria-hidden className="ap-grade" />
          <div aria-hidden className="ap-varredura" style={{ "--t": "10s" } as CSSProperties} />
          <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[min(120vw,120vh)] w-[min(120vw,120vh)] -translate-x-1/2 -translate-y-1/2 opacity-[0.07]">
            <svg viewBox="0 0 100 100" className="h-full w-full" fill="none">
              <circle cx="50" cy="50" r="48" stroke={C} strokeWidth="0.15" strokeDasharray="0.6 1.2" />
              <circle cx="50" cy="50" r="34" stroke={C} strokeWidth="0.12" />
              <g className="ag-gira" style={{ transformOrigin: "50px 50px", animationDuration: "14s" }}>
                <path d="M50 50L98 50A48 48 0 0 0 83.9 16.1Z" fill={C} fillOpacity="0.5" />
              </g>
            </svg>
          </div>
          <div aria-hidden className="ap-fade pointer-events-none absolute inset-[clamp(1.25rem,5vh,3.5rem)]" style={d(600)}>
            <span className="absolute left-0 top-0 h-6 w-6 border-l border-t border-white/25" />
            <span className="absolute right-0 top-0 h-6 w-6 border-r border-t border-white/25" />
            <span className="absolute bottom-0 left-0 h-6 w-6 border-b border-l border-white/25" />
            <span className="absolute bottom-0 right-0 h-6 w-6 border-b border-r border-white/25" />
          </div>
          <div className="ap-margem relative flex flex-col items-center">
            <p className="ap-in ap-rotulo mb-[clamp(1.5rem,5vh,3.5rem)]" style={d(0)}>
              Proposta exclusiva · Prefeitura de Agrestina · PE
            </p>
            <div className="flex flex-col items-center gap-[clamp(1.25rem,3.5vw,3.5rem)] sm:flex-row">
              <span className="ap-in" style={d(60)}>
                <LogoAIPNome logo="h-[clamp(2.1rem,6.5vh,4.5rem)]" nome="text-[clamp(0.5rem,1.2vh,0.85rem)]" />
              </span>
              <span aria-hidden className="ap-in hidden h-[clamp(3rem,9vh,6rem)] w-px bg-white/20 sm:block" style={d(150)} />
              <span className="ap-in" style={d(240)}>
                <LogoF360 className="text-[clamp(1.35rem,3.4vh,2.3rem)]" animado />
              </span>
            </div>
            <h1 className="ap-in ap-titulo mt-[clamp(2rem,7vh,5rem)] max-w-[18ch] text-[clamp(2.4rem,min(6vw,8.5vh),6rem)]" style={d(360)}>
              Agrestina <span className="text-[#5FD3FF]">Fortaleza 360</span>
            </h1>
            <p className="ap-in ap-texto mt-[clamp(1rem,2.5vh,1.75rem)] max-w-[34ch] text-white/75" style={d(460)}>
              A cidade protegida por inteligência artificial.
            </p>
            <p className="ap-in df-mono mt-[clamp(0.9rem,2vh,1.4rem)] text-[clamp(0.62rem,1.3vh,0.8rem)] tracking-[0.18em] text-[#5FD3FF]" style={d(520)}>
              Agrestina: a cidade que vê, entende e protege.
            </p>
            <p className="ap-in df-mono mt-[clamp(1.5rem,4vh,3rem)] text-[0.68rem] text-white/45" style={d(560)}>
              Prefeitura de Agrestina
            </p>
          </div>
        </Slide>

        {/* 2 · Agrestina em números */}
        <Slide id="agrestina-em-numeros" rotulo="Agrestina em números">
          <div className="ap-margem">
            <Rotulo>Agrestina em números</Rotulo>
            <Titulo className="max-w-[22ch]">Uma cidade do Agreste que cresce. E precisa crescer segura.</Titulo>
            <ul className="mt-[clamp(2rem,6vh,4rem)] grid grid-cols-2 gap-[clamp(0.6rem,1vw,1rem)] lg:grid-cols-4">
              {NUMEROS.map((n, i) => (
                <li key={n.rot} className="ap-in df-cartao p-[clamp(1rem,1.6vw,1.6rem)]" style={d(200 + i * 90)}>
                  <p className="ap-num text-[clamp(1.9rem,min(3.6vw,6vh),3.6rem)] leading-none text-white">
                    {n.valor}
                    <span className="mt-1.5 block text-[0.36em] tracking-[0.12em] text-[#5FD3FF] sm:ml-1.5 sm:mt-0 sm:inline">{n.un}</span>
                  </p>
                  <p className="mt-3 text-[clamp(0.82rem,min(0.95vw,1.75vh),1rem)] text-white/55">{n.rot}</p>
                </li>
              ))}
            </ul>
            <div className="ap-in mt-[clamp(1rem,2.5vh,1.75rem)] flex flex-col gap-3 sm:flex-row sm:items-center" style={d(600)}>
              <p className="df-mono text-[0.62rem] text-white/45">Economia</p>
              <ul className="flex flex-wrap gap-1.5">
                {["Comércio", "Indústria", "Agronegócio"].map((t) => (
                  <li key={t} className="df-mono border border-white/15 px-2.5 py-1.5 text-[0.62rem] text-white/80">
                    {t}
                  </li>
                ))}
              </ul>
              <p className="text-[0.85rem] text-white/55 sm:ml-4">Cortada pela BR-104 e ligada pela PE-149, PE-124 e PE-120.</p>
            </div>
            <p className="ap-fade mt-[clamp(1.5rem,4vh,2.5rem)] text-[0.7rem] text-white/35" style={d(900)}>
              Fonte: IBGE (estimativa da população 2025, área territorial e área urbanizada).
            </p>
          </div>
        </Slide>

        {/* 3 · O desafio */}
        <Slide id="o-desafio" rotulo="O desafio">
          <div className="ap-margem">
            <Rotulo>O desafio</Rotulo>
            <Titulo className="max-w-[22ch]">Hoje, a cidade não tem olhos. Quando se descobre, já aconteceu.</Titulo>
            <ul className="mt-[clamp(2rem,7vh,5rem)] grid gap-[clamp(0.6rem,1vw,1rem)] md:grid-cols-3">
              {DESAFIOS.map((x, i) => (
                <li key={x.titulo} className="ap-in df-cartao flex min-h-[clamp(9rem,26vh,16rem)] flex-col justify-between p-[clamp(1rem,1.6vw,1.6rem)]" style={d(200 + i * 100)}>
                  <Icone nome={x.icone} className="h-7 w-7 text-[#FF6343]" />
                  <div className="mt-6">
                    <h3 className="font-titulo text-[clamp(1.25rem,min(1.8vw,3vh),1.9rem)] leading-tight tracking-[-0.03em]">{x.titulo}</h3>
                    <p className="mt-2 text-[clamp(0.85rem,min(1vw,1.85vh),1.05rem)] leading-snug text-white/55">{x.texto}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Slide>

        {/* 4 · O conceito */}
        <Slide id="o-conceito" rotulo="O conceito Fortaleza 360">
          <div className="ap-margem">
            <div className="grid gap-x-[4vw] gap-y-8 lg:grid-cols-[1fr_1fr] lg:items-center">
              <div>
                <Rotulo>O conceito Fortaleza 360</Rotulo>
                <Titulo className="max-w-[20ch]">Um cerco inteligente em 360°, em volta da cidade e dentro dela.</Titulo>
                <p className="ap-in ap-texto mt-[clamp(0.9rem,2.5vh,1.6rem)] max-w-[44ch]" style={d(160)}>
                  O Fortaleza 360 é o sistema completo de segurança urbana da AIP: câmeras com IA nos pontos estratégicos, totens Atalaia, um painel integrado e a ligação direta com os órgãos de segurança.
                </p>
              </div>
              <div className="ap-in" style={d(200)}>
                <PilhaCamadas />
              </div>
            </div>
            <div className="mt-[clamp(1.5rem,4vh,2.5rem)] border-t border-white/10 pt-[clamp(1.25rem,3vh,2rem)]">
              <Linha
                colunas="md:grid-cols-3"
                etapas={[
                  { titulo: "Ver", texto: "Câmeras e Atalaias olham as entradas, o centro e os bairros, 24 horas.", icone: "camera" },
                  { titulo: "Entender", texto: "A IA reconhece veículos, pessoas, fumaça e comportamentos fora do normal.", icone: "ia" },
                  { titulo: "Agir", texto: "O alerta chega à prefeitura e, nos casos graves, aos órgãos de segurança.", icone: "alerta" },
                ]}
              />
            </div>
          </div>
        </Slide>

        {/* 5 · Mapa estratégico */}
        <Slide id="mapa-estrategico" rotulo="Mapa estratégico" className="!py-[clamp(3.5rem,7vh,5rem)]">
          <div className="ap-margem">
            <div className="ap-fade" style={d(150)}>
              <MapaEstrategico
                cabecalho={
                  <div>
                    <Rotulo>O mapa estratégico</Rotulo>
                    <Titulo className="max-w-[18ch] lg:!text-[clamp(1.7rem,min(2.4vw,4.2vh),2.7rem)]">70 câmeras e 8 Atalaias: o cerco de Agrestina.</Titulo>
                    <p className="ap-in mt-3 max-w-[44ch] text-[clamp(0.85rem,min(0.95vw,1.75vh),1rem)] leading-snug text-white/55" style={d(160)}>
                      Em cada entrada, onde as rodovias chegam à área construída, câmeras de placa e um totem Atalaia fecham o cerco. Dentro do anel, o centro, a BR-104, os prédios públicos, as praças e os bairros.
                    </p>
                  </div>
                }
              />
            </div>
          </div>
        </Slide>

        {/* 6 · Totens Atalaia */}
        <Slide id="totens-atalaia" rotulo="Totens Atalaia">
          <div className="ap-margem grid gap-x-[4vw] gap-y-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
            <div className="ap-in grid grid-cols-[1.25fr_1fr] gap-2" style={d(150)}>
              <Cantos className="overflow-hidden border border-white/10 bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element -- render do totem já otimizado em WebP */}
                <img src="/proposta/agrestina/totem-frente.webp" alt="Totem Atalaia visto de frente, com giroflex, quatro câmeras e linhas de LED azul" className="h-full w-full object-cover" loading="lazy" />
              </Cantos>
              <div className="grid gap-2">
                <Cantos className="overflow-hidden border border-white/10 bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element -- render do totem já otimizado em WebP */}
                  <img src="/proposta/agrestina/totem-topo.webp" alt="Topo do totem Atalaia: giroflex vermelho e azul e câmeras" className="h-full w-full object-cover" loading="lazy" />
                </Cantos>
                <Cantos className="overflow-hidden border border-white/10 bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element -- render do totem já otimizado em WebP */}
                  <img src="/proposta/agrestina/totem-aip.webp" alt="Totem Atalaia instalado em área pública" className="h-full w-full object-cover" loading="lazy" />
                </Cantos>
              </div>
            </div>
            <div>
              <Rotulo>Totens Atalaia</Rotulo>
              <Titulo className="max-w-[22ch]">Um totem Atalaia em cada porta de entrada da cidade.</Titulo>
              <p className="ap-in ap-texto mt-[clamp(0.9rem,2.5vh,1.6rem)] max-w-[46ch]" style={d(160)}>
                O Atalaia é o totem de segurança da AIP: quatro câmeras com IA olhando em 360°, LED, giroflex e sirene acionados pela central. Nas cinco entradas, ele recebe quem chega; no centro, protege a praça, a feira e o parque. Sua presença já inibe a ação criminosa.
              </p>
              <div className="mt-[clamp(1.25rem,3vh,2rem)] grid gap-[clamp(0.6rem,1vw,1rem)] sm:grid-cols-2">
                <div className="ap-in df-cartao p-4" style={d(260)}>
                  <p className="df-mono text-[0.62rem] text-[#5FD3FF]">O que faz</p>
                  <ul className="mt-2 space-y-1.5 text-[0.9rem] leading-snug text-white/80">
                    {["4 câmeras com IA, visão em 360°", "Giroflex e sirene acionados pela central", "LED que marca o ponto, de dia e à noite", "Feito para sol, chuva e poeira"].map((t) => (
                      <li key={t} className="flex gap-2.5">
                        <Marca />
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="ap-in df-cartao p-4" style={d(360)}>
                  <p className="df-mono text-[0.62rem] text-[#5FD3FF]">Onde fica · 8 totens</p>
                  <ol className="mt-2 space-y-1 text-[0.86rem] leading-snug text-white/80">
                    {["Entrada · BR-104 norte", "Entrada · BR-104 sul", "Entrada · PE-149", "Entrada · PE-124", "Entrada · PE-120", "Praça Padre Cícero", "Centro comercial e feira", "Parque Ambiental João Alves"].map((t, i) => (
                      <li key={t} className="flex gap-2.5">
                        <span className="ap-num text-[0.75rem] text-white/45">0{i + 1}</span>
                        {t}
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </div>
          </div>
        </Slide>

        {/* 7 · O que a IA faz */}
        <Slide id="o-que-a-ia-faz" rotulo="O que a IA faz pela cidade" className="!py-[clamp(3.5rem,7vh,5rem)]">
          <div className="ap-margem">
            <div className="mb-[clamp(1.25rem,3.5vh,2.5rem)]">
              <Rotulo>O que a IA faz pela cidade</Rotulo>
              <Titulo className="max-w-[24ch]">Ver antes, agir na hora.</Titulo>
            </div>
            <Cartoes itens={IA} colunas="sm:grid-cols-2 lg:grid-cols-5" empilha />
          </div>
        </Slide>

        {/* 8 · Integração com os órgãos de segurança */}
        <Slide id="orgaos-de-seguranca" rotulo="Integração com os órgãos de segurança">
          <div className="ap-margem">
            <div className="grid gap-x-[4vw] gap-y-8 lg:grid-cols-[1fr_1fr] lg:items-center">
              <div>
                <Rotulo>Integração com os órgãos de segurança</Rotulo>
                <Titulo className="max-w-[22ch]">Integração com os órgãos de segurança.</Titulo>
                <p className="ap-in ap-texto mt-[clamp(0.9rem,2.5vh,1.6rem)] max-w-[46ch]" style={d(160)}>
                  Em uma ocorrência, o alerta, a imagem e o clipe chegam de forma rápida e organizada à Polícia, à Guarda Municipal e aos Bombeiros, além do WhatsApp dos responsáveis da prefeitura.
                </p>
                <p className="ap-in df-mono mt-4 text-[0.72rem] text-[#FF6343]" style={d(220)}>
                  A AIP detecta, registra e comunica.
                </p>
              </div>
              <div className="ap-in" style={d(300)}>
                <DiagramaOrgaos />
              </div>
            </div>
            <div className="ap-fade mt-[clamp(2rem,6vh,4rem)]" style={d(200)}>
              <Linha etapas={ETAPAS_ORGAOS} cor={Q} />
            </div>
          </div>
        </Slide>

        {/* 8b · Opcional: Central AIP */}
        <Slide id="central-aip" rotulo="Opcional: Central AIP">
          <div className="ap-margem grid items-center gap-x-[4vw] gap-y-8 lg:grid-cols-[1fr_1fr]">
            <div>
              <Rotulo>Opcional</Rotulo>
              <Titulo className="max-w-[18ch]">Monitoramento 24h pela Central AIP.</Titulo>
              <p className="ap-in ap-texto mt-[clamp(0.9rem,2.5vh,1.6rem)] max-w-[46ch]" style={d(160)}>
                Quando a Central de Monitoramento da AIP for inaugurada, a equipe da AIP passa a acompanhar os alertas de Agrestina 24 horas por dia e aciona a prefeitura, a segurança e os órgãos públicos.
              </p>
              <div className="ap-in mt-[clamp(1.1rem,3vh,1.8rem)] flex flex-wrap items-center gap-3" style={d(260)}>
                <span className="df-mono border border-[#5FD3FF]/50 px-3 py-1.5 text-[0.62rem] text-[#5FD3FF]">Previsão · 1º semestre de 2027</span>
                <span className="text-[0.9rem] text-white/70">
                  70 × R$ 150 = <span className="ap-num text-white">R$ {BRL(CENTRAL)}/mês</span>
                </span>
              </div>
            </div>
            <ol className="grid gap-[clamp(0.6rem,1vw,0.9rem)]">
              {[
                { t: "A IA detecta", s: "o alerta chega na hora à Central AIP, com imagem, local e horário", i: "ia" as NomeIcone },
                { t: "A equipe confere", s: "operadores da AIP olham as câmeras e confirmam a ocorrência, 24 horas", i: "equipe" as NomeIcone },
                { t: "A Central aciona", s: "prefeitura, Polícia, Guarda Municipal, Bombeiros e os responsáveis", i: "alerta" as NomeIcone },
              ].map((e, k) => (
                <li key={e.t} className="ap-in df-cartao flex items-start gap-4 p-[clamp(1rem,1.5vw,1.4rem)]" style={d(300 + k * 120)}>
                  <span className="ap-num text-[0.75rem] text-white/40">0{k + 1}</span>
                  <Icone nome={e.i} className="h-6 w-6 shrink-0 text-[#5FD3FF]" />
                  <span>
                    <span className="block text-[1rem] text-white">{e.t}</span>
                    <span className="mt-0.5 block text-[0.85rem] leading-snug text-white/60">{e.s}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </Slide>

        {/* 9 · Painel integrado */}
        <Slide id="painel-integrado" rotulo="Painel integrado">
          <div className="ap-margem grid items-center gap-x-[4vw] gap-y-10 lg:grid-cols-[0.75fr_1.25fr]">
            <div>
              <Rotulo>Painel integrado</Rotulo>
              <Titulo>A prefeitura vê a cidade inteira em um só painel.</Titulo>
              <ul className="mt-[clamp(1.25rem,4vh,2.5rem)] space-y-[clamp(0.5rem,1.6vh,1rem)]">
                {["Mapa com câmeras, Atalaias e o cerco", "Câmeras ao vivo e gravações", "Alertas com imagem, local e horário", "Placas lidas nas entradas e saídas", "Relatórios para a gestão", "No computador e no celular"].map((t, i) => (
                  <li key={t} className="ap-in ap-pequeno flex gap-3.5 text-white/75" style={d(220 + i * 80)}>
                    <Marca />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:gap-[clamp(1rem,1.8vw,2rem)]">
              <div className="ap-in min-w-0 flex-1" style={d(200)}>
                <PainelCidade />
                <p className="mt-3 text-[0.75rem] text-white/40">Painel ilustrativo. Dados fictícios.</p>
              </div>
              <div className="ap-in shrink-0 lg:mb-6 lg:w-[16rem]" style={d(800)}>
                <CelularGestor />
              </div>
            </div>
          </div>
        </Slide>

        {/* 10 · Referências nacionais */}
        <Slide id="referencias" rotulo="Referências nacionais" className="!py-[clamp(3.5rem,7vh,5rem)]">
          <div className="ap-margem">
            <Rotulo>Referências nacionais</Rotulo>
            <Titulo className="max-w-[26ch]">Câmeras com IA na segurança pública já são realidade no Brasil.</Titulo>
            <ul className="mt-[clamp(1.5rem,4vh,2.75rem)] grid gap-[clamp(0.6rem,1vw,1rem)] sm:grid-cols-2 lg:grid-cols-4">
              {REFERENCIAS.map((r, i) => (
                <li key={r.nome} className="ap-in df-cartao flex flex-col p-[clamp(1rem,1.4vw,1.4rem)]" style={d(200 + i * 90)}>
                  <p className="font-titulo text-[1.15rem] leading-tight text-white">{r.nome}</p>
                  <p className="mt-1 text-[0.78rem] text-white/50">{r.sub}</p>
                  <p className="ap-num mt-4 text-[clamp(1.5rem,2.4vw,2.2rem)] leading-none text-[#5FD3FF]">{r.valor}</p>
                  <p className="mt-1 text-[0.75rem] text-white/50">{r.detalhe}</p>
                  <ul className="mt-3 space-y-1 border-t border-white/10 pt-3 text-[0.78rem] leading-snug text-white/70">
                    {r.precos.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                  <p className="mt-auto pt-3 text-[0.66rem] leading-snug text-white/40">
                    Fonte:{" "}
                    {r.fonte.map((f, k) => (
                      <span key={f.t}>
                        {k > 0 && " · "}
                        {f.href ? (
                          <a href={f.href} target="_blank" rel="noopener noreferrer" className="underline decoration-white/25 underline-offset-2 hover:text-white">
                            {f.t}
                          </a>
                        ) : (
                          f.t
                        )}
                      </span>
                    ))}
                  </p>
                </li>
              ))}
            </ul>
            <p className="ap-fade mt-[clamp(1rem,2.5vh,1.5rem)] max-w-[90ch] text-[0.75rem] leading-relaxed text-white/45" style={d(900)}>
              Valores de documentos oficiais e reportagens públicas. São contratos de grande porte; o Fortaleza 360 leva a mesma tecnologia a Agrestina, na medida da cidade.
            </p>
          </div>
        </Slide>

        {/* 11 · O que Agrestina ganha */}
        <Slide id="o-que-agrestina-ganha" rotulo="O que Agrestina ganha" className="!py-[clamp(3.5rem,7vh,5rem)]">
          <div aria-hidden className="ap-grade" />
          <div className="ap-margem relative">
            <div className="grid gap-y-[clamp(1.1rem,3vh,2rem)]">
              <div>
                <Rotulo>O que Agrestina ganha</Rotulo>
                <Titulo className="max-w-[22ch] lg:max-w-[34ch] lg:!text-[clamp(2rem,min(3.4vw,6vh),3.6rem)]">Mais segurança para a cidade. Mais resultado para a gestão.</Titulo>
              </div>
              <ul className="ap-in grid grid-cols-2 gap-x-5 gap-y-4 min-[420px]:grid-cols-3 sm:grid-cols-5 lg:gap-x-7" style={d(160)}>
                {IMPACTO.map((x) => (
                  <li key={x.t} className="border-l border-[#5FD3FF]/40 pl-3">
                    <span className="ap-num block whitespace-nowrap text-[clamp(1.6rem,min(2.6vw,4.6vh),2.8rem)] leading-none text-[#5FD3FF]">
                      {x.conta ? <Conta ate={x.conta} atraso={300} /> : x.n}
                    </span>
                    <span className="mt-1.5 block max-w-[16ch] text-[0.75rem] leading-snug text-white/60">{x.t}</span>
                  </li>
                ))}
              </ul>
            </div>
            <ul className="mt-[clamp(1.5rem,4vh,2.75rem)] grid gap-[clamp(0.6rem,1vw,1rem)] sm:grid-cols-2 lg:grid-cols-4">
              {GANHOS.map((g, k) => (
                <li key={g.titulo} className="ap-in df-cartao group relative overflow-hidden p-[clamp(1rem,1.5vw,1.5rem)]" style={d(240 + k * 80)}>
                  <span aria-hidden className="ap-num absolute right-3 top-2 text-[0.62rem] text-white/25">{String(k + 1).padStart(2, "0")}</span>
                  <IconeGanho nome={g.icone} className="h-[clamp(2.6rem,6vh,3.6rem)] w-[clamp(2.6rem,6vh,3.6rem)]" />
                  <h3 className="font-titulo mt-[clamp(0.7rem,1.8vh,1.2rem)] text-[clamp(1.05rem,min(1.3vw,2.3vh),1.35rem)] leading-[1.15] tracking-[-0.02em] text-white">{g.titulo}</h3>
                  <p className="mt-1.5 text-[clamp(0.8rem,min(0.9vw,1.65vh),0.95rem)] leading-snug text-white/60">{g.texto}</p>
                  <span aria-hidden className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#5FD3FF]/60 to-transparent" />
                </li>
              ))}
            </ul>
          </div>
        </Slide>

        {/* 12 · Comunicação e lançamento */}
        <Slide id="comunicacao-e-lancamento" rotulo="Comunicação e lançamento" className="!py-[clamp(3.5rem,7vh,5rem)]">
          <div className="ap-margem grid gap-x-[4vw] gap-y-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
            <div>
              <Rotulo>Comunicação e lançamento</Rotulo>
              <Titulo className="max-w-[20ch]">A cidade inteira vai saber que Agrestina é protegida.</Titulo>
              <p className="ap-in df-mono mt-3 inline-block border border-[#5FD3FF]/50 px-2.5 py-1 text-[0.62rem] text-[#5FD3FF]" style={d(140)}>
                Incluso no projeto
              </p>
              <ol className="mt-[clamp(1rem,2.5vh,1.6rem)] space-y-[clamp(0.55rem,1.3vh,0.9rem)]">
                {LANCAMENTO.map((x, k) => (
                  <li key={x.titulo} className="ap-in flex gap-3.5" style={d(220 + k * 90)}>
                    <span className="ap-num mt-0.5 text-[0.72rem] text-[#5FD3FF]">{String(k + 1).padStart(2, "0")}</span>
                    <span>
                      <span className="block text-[clamp(0.92rem,min(1.05vw,1.9vh),1.08rem)] leading-snug text-white">{x.titulo}</span>
                      <span className="mt-0.5 block text-[clamp(0.8rem,min(0.88vw,1.6vh),0.92rem)] leading-snug text-white/55">{x.texto}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <p className="ap-in mt-[clamp(1rem,2.5vh,1.5rem)] text-[0.72rem] leading-snug text-white/40" style={d(700)}>
                Materiais de caráter institucional, em conformidade com as regras de publicidade pública.
              </p>
            </div>
            <div className="ap-in relative" style={d(260)}>
              <div className="relative">
                <MockupPlaca />
                <Selo className="absolute -bottom-6 -right-2 h-[clamp(4.5rem,11vh,6.5rem)] w-[clamp(4.5rem,11vh,6.5rem)] drop-shadow-[0_8px_24px_rgb(0_0_0_/_0.6)] sm:-right-5" />
              </div>
              <div className="mt-[clamp(1rem,2.5vh,1.6rem)] grid grid-cols-[0.9fr_1.4fr] items-center gap-[clamp(0.75rem,1.5vw,1.25rem)]">
                <MockupPost />
                <div>
                  <MockupVideo />
                  <p className="df-mono mt-2 text-[0.56rem] text-white/40">Mockups ilustrativos da campanha</p>
                </div>
              </div>
            </div>
          </div>
        </Slide>

        {/* 12 · Investimento */}
        <Slide id="investimento" rotulo="Investimento" className="!py-[clamp(3.5rem,7vh,5rem)]">
          <div className="ap-margem">
            <Rotulo>Investimento</Rotulo>
            <Titulo className="max-w-[24ch]">Implantação uma única vez. Depois, a mensalidade.</Titulo>
            <div className="mt-[clamp(1.25rem,3.5vh,2.25rem)] grid gap-[clamp(0.75rem,1.4vw,1.25rem)] lg:grid-cols-[1.15fr_1fr]">
              {/* implantação */}
              <div className="ap-in df-cartao p-[clamp(1.1rem,1.8vw,1.8rem)]" style={d(220)}>
                <p className="df-mono text-[0.66rem] text-white/55">Implantação · valor único</p>
                <ul className="mt-3 divide-y divide-white/[0.07] text-[clamp(0.85rem,min(0.95vw,1.75vh),1rem)]">
                  {IMPLANTACAO.map(([n, conta, v]) => (
                    <li key={n} className="flex items-baseline justify-between gap-3 py-2">
                      <span className="text-white/80">
                        {n}
                        {conta && <span className="ml-2 whitespace-nowrap text-white/40">{conta}</span>}
                      </span>
                      <span className="ap-num shrink-0 text-white">R$ {BRL(v)}</span>
                    </li>
                  ))}
                  <li className="flex items-baseline justify-between gap-3 py-2">
                    <span className="df-mono text-[0.62rem] text-white/55">Subtotal dos serviços</span>
                    <span className="ap-num shrink-0 text-white">R$ {BRL(SUBTOTAL_SERVICOS)}</span>
                  </li>
                  <li className="py-2">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-white/80">
                        Câmeras<span className="ml-2 text-white/40">70 × Intelbras VIP 1230 FC+ (R$ 329)</span>
                      </span>
                      <span className="ap-num shrink-0 text-white">R$ {BRL(CAMERAS)}</span>
                    </div>
                    <p className="mt-1 text-[0.78rem] leading-snug text-white/50">A leitura de placas das entradas e saídas é feita pela IA da AIP, com a mesma câmera.</p>
                  </li>
                  <li className="flex items-baseline justify-between gap-3 pt-3">
                    <span className="text-white">Total da implantação</span>
                    <span className="ap-num shrink-0 text-[clamp(1.3rem,2vw,1.9rem)] text-white">R$ {BRL(TOTAL_IMPLANTACAO)}</span>
                  </li>
                </ul>
              </div>
              {/* mensalidade */}
              <div className="ap-in flex flex-col border border-[#5FD3FF]/45 bg-[#5FD3FF]/[0.05] p-[clamp(1.1rem,1.8vw,1.8rem)]" style={d(340)}>
                <p className="df-mono text-[0.66rem] text-[#5FD3FF]">Mensalidade · recorrente</p>
                <ul className="mt-3 divide-y divide-white/[0.07] text-[clamp(0.85rem,min(0.95vw,1.75vh),1rem)]">
                  {MENSAL.map(([n, conta, v]) => (
                    <li key={n} className="flex items-baseline justify-between gap-3 py-2">
                      <span className="text-white/80">
                        {n}
                        <span className="ml-2 whitespace-nowrap text-white/40">{conta}</span>
                      </span>
                      <span className="ap-num shrink-0 text-white">R$ {BRL(v)}</span>
                    </li>
                  ))}
                </ul>
                <p className="ap-num mt-3 text-[clamp(1.9rem,3vw,2.9rem)] leading-none text-[#5FD3FF]">
                  R$ <Conta ate={TOTAL_MENSAL} milhar atraso={500} />
                  <span className="text-[0.4em] text-white/60"> /mês</span>
                </p>
                <p className="df-mono mt-4 text-[0.6rem] text-white/45">Inclui</p>
                <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {["IA funcionando 24 horas", "Hospedagem", "Banco de dados e backup", "Atualizações", "Integração com os órgãos de segurança", "Suporte e relatórios"].map((t) => (
                    <li key={t} className="flex gap-2 text-[0.85rem] leading-snug text-white/85">
                      <span aria-hidden className="mt-[0.45em] h-1.5 w-1.5 shrink-0 bg-[#5FD3FF]" />
                      {t}
                    </li>
                  ))}
                </ul>
                <div className="mt-4 border border-dashed border-white/25 p-3">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
                    <span className="text-[0.85rem] leading-snug text-white/85">
                      <span className="df-mono mr-2 text-[0.58rem] text-[#5FD3FF]">Opcional</span>
                      Monitoramento 24h pela Central AIP
                      <span className="ml-2 whitespace-nowrap text-white/40">70 × R$ 150</span>
                    </span>
                    <span className="ap-num shrink-0 text-white">+ R$ {BRL(CENTRAL)}<span className="text-[0.7em] text-white/55">/mês</span></span>
                  </div>
                  <p className="mt-1 text-[0.72rem] leading-snug text-white/45">A partir da inauguração da Central, prevista para o 1º semestre de 2027.</p>
                </div>
              </div>
            </div>
            <p className="ap-in mt-[clamp(0.9rem,2.2vh,1.4rem)] max-w-[80ch] border-l border-white/25 pl-4 text-[clamp(0.8rem,min(0.95vw,1.75vh),0.98rem)] leading-snug text-white/60" style={d(460)}>
              Infraestrutura (postes, cabeamento, links de comunicação, servidor de IA e materiais de instalação) será orçada à parte, após a vistoria técnica, de acordo com a realidade de cada ponto da cidade.
            </p>
          </div>
        </Slide>

        {/* 13 · Próximos passos */}
        <Slide id="proximos-passos" rotulo="Próximos passos">
          <div className="ap-margem">
            <Rotulo>Próximos passos</Rotulo>
            <Titulo className="mb-[clamp(2rem,7vh,4.5rem)] max-w-[24ch]">Da primeira reunião à cidade protegida.</Titulo>
            <div className="ap-fade" style={d(100)}>
              <Linha etapas={PASSOS} colunas="md:grid-cols-3 lg:grid-cols-6" dur={2600} inicio={400} />
            </div>
          </div>
        </Slide>

        {/* 14 · Encerramento */}
        <Slide id="contato" rotulo="Contato" className="text-center">
          <div aria-hidden className="ap-grade" />
          <div className="ap-margem relative flex flex-col items-center">
            <p className="ap-in ap-titulo-m max-w-[22ch]" style={d(0)}>
              Vamos fazer de Agrestina uma Fortaleza 360.
            </p>
            <p className="ap-in df-mono mt-[clamp(1rem,2.5vh,1.75rem)] text-[clamp(0.66rem,1.4vh,0.85rem)] tracking-[0.18em] text-[#5FD3FF]" style={d(80)}>
              Agrestina: a cidade que vê, entende e protege.
            </p>
            <div className="ap-in mt-[clamp(2rem,6vh,4rem)] flex flex-col items-center gap-[clamp(1rem,2.5vw,2.5rem)] sm:flex-row" style={d(150)}>
              <LogoAIPNome logo="h-[clamp(1.6rem,4.4vh,3rem)]" nome="text-[clamp(0.45rem,0.85vh,0.62rem)]" />
              <span aria-hidden className="hidden h-[clamp(2rem,6vh,4rem)] w-px bg-white/20 sm:block" />
              <LogoF360 className="text-[clamp(1.1rem,2.6vh,1.7rem)]" />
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
