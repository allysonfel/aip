import type { Metadata } from "next";
import Image from "next/image";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { LogoAIP } from "@/components/shopping/Logo";
import { Cabecalho } from "../../(site)/_components/Base";
import ComoFunciona from "../../(site)/_components/ComoFunciona";
import Economia from "../../(site)/_components/Economia";
import { ProvedorIdioma } from "../../(site)/_i18n/Contexto";
import { dicionario } from "../../(site)/_i18n/dicionario";
import CartaoSolucao from "./_componentes/CartaoSolucao";
import { pixelAipId } from "@/lib/leads/metaCapi";
import BotaoDiagnostico from "./_componentes/BotaoDiagnostico";
import FormLead from "./_componentes/FormLead";
import PixelAip from "./_componentes/PixelAip";
import VideoIA from "./_componentes/VideoIA";
import type { VisualNovo } from "./_componentes/VisuaisNovos";
import type { VisualId } from "../../(site)/_components/MiniVisuais";
import "./forms.css";

export const metadata: Metadata = {
  title: "Diagnóstico gratuito | AIP · Inteligência artificial nas suas câmeras",
  description: "Suas câmeras já gravam. Agora elas podem agir: inteligência artificial nas câmeras de segurança, com alerta na hora.",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  alternates: { canonical: null },
  openGraph: {
    title: "Suas câmeras já gravam. Agora elas podem agir.",
    description: "Inteligência artificial nas câmeras de segurança: mais segurança, menos perdas e alerta na hora.",
    images: [{ url: "/forms/cameras-ia.webp", width: 960, height: 540 }],
    locale: "pt_BR",
    type: "website",
  },
};

// Cards de "O que a IA faz", nesta ordem (os alertas sempre por último).
// visual: mini-visual das páginas de Soluções; novo: criado para a landing.
const SOLUCOES: { titulo: string; texto: string; visual?: VisualId; novo?: VisualNovo }[] = [
  { titulo: "Cerca digital e perímetro", texto: "Você marca áreas, linhas e horários na imagem. Se alguém entrar ou cruzar fora do horário, o alerta sai na mesma hora.", visual: "V18" },
  { titulo: "Busca por características", texto: "Encontre uma pessoa pela roupa, pela cor e pelo horário em minutos, sem assistir horas de gravação.", visual: "V5" },
  { titulo: "Leitura de placas", texto: "Registro dos veículos que entram e saem, com aviso quando passa uma placa de interesse.", visual: "V8" },
  { titulo: "Integração com as forças de segurança", texto: "Imagens, clipes e informações do ocorrido enviados de forma rápida e organizada às autoridades: Polícia, Guarda Municipal e Bombeiros.", novo: "autoridades" },
  { titulo: "Gestão e produtividade", texto: "Fluxo de pessoas, horários de pico, filas e rotina da operação em painéis fáceis de ler.", visual: "V1" },
  { titulo: "Aglomeração", texto: "Aviso quando muitas pessoas se concentram num ponto, em eventos, praças, filas e corredores.", visual: "V17" },
  { titulo: "Permanência suspeita", texto: "Aviso quando alguém fica tempo demais parado perto de portões, garagens ou áreas sensíveis.", visual: "V19" },
  { titulo: "Fumaça e fogo", texto: "Sinais de fumaça ou fogo nas imagens geram alerta imediato, para a equipe agir antes de o problema crescer.", novo: "fumaca" },
  { titulo: "Veículo parado", texto: "Aviso quando um veículo fica parado em local proibido ou além do tempo permitido, como acessos e áreas de carga.", novo: "veiculo" },
  { titulo: "Câmera offline avisada na hora", texto: "Se uma câmera sai do ar ou perde a imagem, você fica sabendo na hora, e não no dia em que precisar da gravação.", novo: "offline" },
  { titulo: "Controle de EPI", texto: "Aviso quando alguém entra em área de risco sem capacete, colete ou outro equipamento de proteção.", visual: "V21" },
  { titulo: "Funciona com as câmeras que você já tem", texto: "A inteligência se conecta às câmeras e gravadores que já estão instalados. Sem obra e sem trocar tudo.", novo: "cameras" },
  { titulo: "Alertas na hora, no aplicativo e no WhatsApp", texto: "O aviso chega para quem precisa agir, com a foto, a câmera e o horário do acontecimento.", novo: "alerta" },
];

const PUBLICOS = [
  { titulo: "Prefeituras e órgãos públicos", texto: "Praças, prédios públicos, escolas e vias monitorados com alerta para a equipe.", foto: "/site/media/praca-aerea.jpg" },
  { titulo: "Comércio e varejo", texto: "Menos perdas, mais controle do salão, do caixa e do estoque.", foto: "/site/media/shopping.jpg" },
  { titulo: "Condomínios", texto: "Portaria, garagem e áreas comuns com cerca digital e aviso na hora.", foto: "/site/media/condominio-torre.jpg" },
  { titulo: "Indústrias e empresas", texto: "Perímetro, pátio, acessos e rotina da operação acompanhados 24 horas.", foto: "/site/media/industria-fabrica.jpg" },
];

function Rotulo({ children }: { children: ReactNode }) {
  return <p className="rotulo text-[var(--aip-visao)]">{children}</p>;
}

export default async function PaginaForms() {
  // Lido a cada acesso: o pixel pode ser ligado só com a variável, sem novo build.
  await connection();
  const pixelId = pixelAipId();
  const d = dicionario("pt");

  return (
    <ProvedorIdioma idioma="pt">
      <PixelAip pixelId={pixelId} />

      <header className="absolute inset-x-0 top-0 z-20">
        <div className="margem flex h-16 items-center justify-between sm:h-20">
          <LogoAIP className="h-6 text-white sm:h-7" />
          <BotaoDiagnostico className="botao-cta-pequeno hidden sm:inline-flex">Diagnóstico gratuito</BotaoDiagnostico>
        </div>
      </header>

      <main>
        {/* 1. TOPO: texto, vídeo e formulário, nesta ordem */}
        <section className="topo-forms relative overflow-hidden pb-16 pt-20 sm:pt-32 lg:pb-24">
          <div className="margem relative mx-auto max-w-[60rem]">
            <div className="text-center">
              <Rotulo>Inteligência artificial nas câmeras</Rotulo>
              <h1 className="titulo-hero mx-auto mt-4 max-w-[52rem] text-[clamp(2.5rem,6.4vw,4.9rem)] sm:mt-5">
                Suas câmeras já gravam. <span className="text-[var(--aip-visao)]">Agora elas podem agir.</span>
              </h1>
              <p className="corpo mx-auto mt-5 max-w-[38rem] text-[1.0625rem] text-white/75 sm:mt-6 sm:text-[1.125rem]">
                Inteligência artificial nas câmeras de segurança para mais segurança, menos perdas e mais eficiência, com alerta na hora.
              </p>
            </div>

            <div className="moldura-ia mt-8 sm:mt-10">
              <VideoIA
                className="block aspect-video w-full object-cover"
                capa="/forms/cameras-ia.webp"
                capaCelular="/forms/cameras-ia-640.webp"
                rotulo="Vídeo da AIP: análise de pessoas e veículos, busca por roupa, contagem de pessoas e controle de capacete e colete"
                fontes={[
                  { src: "/forms/cameras-ia-640.mp4", media: "(max-width: 767px)" },
                  { src: "/forms/cameras-ia-960.mp4" },
                ]}
              />
            </div>

            <div id="diagnostico" className="cartao-form relative mx-auto mt-8 max-w-[36rem] sm:mt-10">
              <p className="titulo-coluna">Diagnóstico gratuito</p>
              <p className="mt-2 text-sm leading-relaxed text-white/60">Conte um pouco sobre você. Nossa equipe fala com você pelo WhatsApp.</p>
              <div className="mt-6">
                <FormLead pixelId={pixelId} />
              </div>
            </div>
          </div>
        </section>

        {/* 2. O PROBLEMA */}
        <section className="secao border-t border-[var(--aip-linha)]">
          <div className="margem grid items-start gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div>
              <Rotulo>O problema</Rotulo>
              <h2 className="titulo-secao mt-5">Câmera comum só grava.</h2>
            </div>
            <ul className="grid gap-px overflow-hidden rounded-[4px] border border-[var(--aip-linha)] bg-[var(--aip-linha)]">
              {[
                ["Ninguém está olhando", "São muitas telas e pouca gente. Na maior parte do tempo, nenhuma pessoa está vendo o que a câmera mostra."],
                ["Quando alguém vê, já aconteceu", "A gravação só é aberta depois do prejuízo, quando não dá mais para agir."],
                ["Procurar um trecho leva horas", "Achar um momento ou uma pessoa na gravação toma o dia de alguém da equipe."],
              ].map(([t, x]) => (
                <li key={t} className="flex gap-5 bg-black p-6 sm:p-7">
                  <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#ff5a5f]/50 bg-[#ff5a5f]/10 text-[#ff5a5f]">
                    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M7 7l10 10M17 7L7 17" />
                    </svg>
                  </span>
                  <div>
                    <p className="text-lg font-medium text-white">{t}</p>
                    <p className="corpo mt-1">{x}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 3. PARA QUEM */}
        <section className="secao border-t border-[var(--aip-linha)]">
          <div className="margem">
            <Rotulo>Para quem</Rotulo>
            <h2 className="titulo-secao mt-5 max-w-[46rem]">Para quem precisa proteger pessoas, patrimônio e operação.</h2>
            <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {PUBLICOS.map((p) => (
                <li key={p.titulo} className="group relative overflow-hidden rounded-[4px] border border-[var(--aip-linha)]">
                  <div className="relative aspect-[4/3] sm:aspect-[4/5]">
                    <Image src={p.foto} alt="" fill sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/55 to-black/0" />
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-6">
                    <p className="titulo-coluna text-[1.6rem]">{p.titulo}</p>
                    <p className="mt-2 text-[0.95rem] leading-relaxed text-white/70">{p.texto}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 4. O QUE A IA FAZ */}
        <section className="secao border-t border-[var(--aip-linha)] bg-[var(--aip-painel)]">
          <div className="margem">
            <div className="max-w-[46rem]">
              <Rotulo>O que a IA faz</Rotulo>
              <h2 className="titulo-secao mt-5">A câmera passa a ver, entender e avisar.</h2>
            </div>
            <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
              {SOLUCOES.map((s, i) => {
                const ultimo = i === SOLUCOES.length - 1;
                return (
                  <li key={s.titulo} className={ultimo ? "sm:col-span-2 lg:col-span-3" : undefined}>
                    <CartaoSolucao titulo={s.titulo} texto={s.texto} visual={s.visual} novo={s.novo} destaque={ultimo} />
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* 5. COMO FUNCIONA (o mesmo componente da página Câmeras IA) */}
        <section className="secao border-t border-[var(--aip-linha)]">
          <div className="margem">
            <Cabecalho titulo={d.cameras.comoFuncionaTitulo} />
            <ComoFunciona />
          </div>
        </section>

        {/* 6. ECONOMIA (o mesmo componente da página Câmeras IA) */}
        <Economia idioma="pt" botao={<BotaoDiagnostico>{d.cameras.economiaBotao}</BotaoDiagnostico>} />

        {/* 7. CHAMADA FINAL */}
        <section className="secao relative overflow-hidden border-t border-[var(--aip-linha)]">
          <div className="final-brilho" aria-hidden />
          <div className="margem relative text-center">
            <h2 className="titulo-tela mx-auto max-w-[52rem]">Coloque suas câmeras para trabalhar a seu favor.</h2>
            <p className="corpo mx-auto mt-6 max-w-[36rem] text-white/70">Peça seu diagnóstico gratuito. Nossa equipe avalia suas câmeras e mostra o que a IA pode fazer na sua operação.</p>
            <div className="mt-10 flex justify-center">
              <BotaoDiagnostico />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--aip-linha)] py-10">
        <div className="margem flex flex-col items-start justify-between gap-4 text-sm text-white/45 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <LogoAIP className="h-5 text-white/80" />
            <span>Agência de Inteligência Patrimonial</span>
          </div>
          <div className="flex gap-6">
            <a href="/" className="hover:text-white">aipbrasil.com</a>
            <a href="/privacidade" className="hover:text-white">Privacidade</a>
          </div>
        </div>
      </footer>
    </ProvedorIdioma>
  );
}
