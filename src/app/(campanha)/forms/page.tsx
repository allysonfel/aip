import type { Metadata } from "next";
import Image from "next/image";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { LogoAIP } from "@/components/shopping/Logo";
import { pixelAipId } from "@/lib/leads/metaCapi";
import BotaoDiagnostico from "./_componentes/BotaoDiagnostico";
import FormLead from "./_componentes/FormLead";
import PixelAip from "./_componentes/PixelAip";
import VideoIA from "./_componentes/VideoIA";
import "./forms.css";

export const metadata: Metadata = {
  title: "Diagnóstico gratuito | AIP · Inteligência artificial nas suas câmeras",
  description: "Suas câmeras já gravam. Agora elas podem agir: inteligência artificial nas câmeras de segurança, com alerta na hora.",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  alternates: { canonical: null },
  openGraph: {
    title: "Suas câmeras já gravam. Agora elas podem agir.",
    description: "Inteligência artificial nas câmeras de segurança: mais segurança, menos perdas e alerta na hora.",
    images: [{ url: "/forms/ia-deteccao.webp", width: 960, height: 540 }],
    locale: "pt_BR",
    type: "website",
  },
};

// ---------- ícones (traço fino, na cor do texto) ----------

function Icone({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

const ICONES = {
  furto: (
    <Icone>
      <path d="M6 8h12l-1 11H7L6 8Z" />
      <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
      <path d="M12 12v3" />
      <circle cx="12" cy="16.8" r=".4" fill="currentColor" />
    </Icone>
  ),
  cerca: (
    <Icone>
      <path d="M4 7.5 12 4l8 3.5v9L12 20l-8-3.5v-9Z" strokeDasharray="2.2 2" />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M12 9.8V8M12 16v-1.8" />
    </Icone>
  ),
  alerta: (
    <Icone>
      <rect x="7" y="3" width="10" height="18" rx="2" />
      <path d="M10.5 18h3" />
      <path d="M12 7.5v4" />
      <circle cx="12" cy="13.8" r=".4" fill="currentColor" />
    </Icone>
  ),
  busca: (
    <Icone>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="m15 15 5 5" />
      <path d="M10.5 8a1.3 1.3 0 1 1 0 2.6 1.3 1.3 0 0 1 0-2.6ZM8.3 13.6a2.4 2.4 0 0 1 4.4 0" />
    </Icone>
  ),
  placa: (
    <Icone>
      <rect x="3" y="7" width="18" height="10" rx="1.5" />
      <path d="M6.5 12h2M10.5 12h3M15.5 12h2" />
      <path d="M3 4.5h3M18 4.5h3M3 19.5h3M18 19.5h3" />
    </Icone>
  ),
  gestao: (
    <Icone>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
      <path d="m4 8 6-4 6 6 4-3" />
    </Icone>
  ),
  camera: (
    <Icone>
      <path d="M3 8.5 15 5l1.5 5L4.5 13.5 3 8.5Z" />
      <path d="M9.5 12.2 11 18h4M16 9l4-1v4l-3.5.8" />
      <circle cx="8" cy="9.3" r=".9" />
    </Icone>
  ),
};

const RECURSOS: { icone: ReactNode; titulo: string; texto: string }[] = [
  { icone: ICONES.furto, titulo: "Detecção de possível furto", texto: "A IA percebe comportamentos suspeitos, como pegar e esconder um produto, e avisa a equipe enquanto a pessoa ainda está no local." },
  { icone: ICONES.cerca, titulo: "Cerca digital e perímetro", texto: "Você marca áreas e horários na imagem. Se alguém entrar ou cruzar a linha fora do horário, o alerta sai na mesma hora." },
  { icone: ICONES.alerta, titulo: "Alertas na hora, no celular e no WhatsApp", texto: "O aviso chega para quem precisa agir, com a foto, a câmera e o horário do acontecimento." },
  { icone: ICONES.busca, titulo: "Busca por características", texto: "Encontre uma pessoa pela roupa, pela cor e pelo horário em minutos, sem assistir horas de gravação." },
  { icone: ICONES.placa, titulo: "Leitura de placas", texto: "Registro dos veículos que entram e saem, com aviso quando passa uma placa de interesse." },
  { icone: ICONES.gestao, titulo: "Gestão e produtividade", texto: "Fluxo de pessoas, horários de pico, filas e rotina da operação em painéis fáceis de ler." },
  { icone: ICONES.camera, titulo: "Funciona com as câmeras que você já tem", texto: "A inteligência se conecta às câmeras e gravadores que já estão instalados. Sem trocar tudo." },
];

const PUBLICOS = [
  { titulo: "Prefeituras e órgãos públicos", texto: "Praças, prédios públicos, escolas e vias monitorados com alerta para a equipe.", foto: "/site/media/praca-aerea.jpg" },
  { titulo: "Comércio e varejo", texto: "Menos perdas, mais controle do salão, do caixa e do estoque.", foto: "/site/media/shopping.jpg" },
  { titulo: "Condomínios", texto: "Portaria, garagem e áreas comuns com cerca digital e aviso na hora.", foto: "/site/media/condominio-torre.jpg" },
  { titulo: "Indústrias e empresas", texto: "Perímetro, pátio, acessos e rotina da operação acompanhados 24 horas.", foto: "/site/media/industria-fabrica.jpg" },
];

const PASSOS = [
  { n: "01", titulo: "Conversa e diagnóstico", texto: "Entendemos sua operação, as câmeras que você já tem e os pontos que mais preocupam." },
  { n: "02", titulo: "Instalação e integração", texto: "Conectamos a inteligência às suas câmeras e configuramos áreas, horários e quem recebe os alertas." },
  { n: "03", titulo: "IA monitorando 24 horas", texto: "A IA observa todas as câmeras ao mesmo tempo e avisa sua equipe assim que algo acontece." },
];

const PRINTS = [
  { src: "/forms/painel-mapa.webp", w: 1400, h: 899, titulo: "Mapa com câmeras e fila de alertas em tempo real" },
  { src: "/forms/painel-alertas.webp", w: 1192, h: 560, titulo: "Histórico de alertas por gravidade, local e câmera" },
  { src: "/forms/painel-busca.webp", w: 1192, h: 474, titulo: "Busca por tipo de roupa, cor, acessórios e período" },
];

function Rotulo({ children }: { children: ReactNode }) {
  return <p className="rotulo text-[var(--aip-visao)]">{children}</p>;
}

export default async function PaginaForms() {
  // Lido a cada acesso: o pixel pode ser ligado só com a variável, sem novo build.
  await connection();
  const pixelId = pixelAipId();

  return (
    <>
      <PixelAip pixelId={pixelId} />

      <header className="absolute inset-x-0 top-0 z-20">
        <div className="margem flex h-16 items-center justify-between sm:h-20">
          <LogoAIP className="h-6 text-white sm:h-7" />
          <BotaoDiagnostico className="botao-cta-pequeno hidden sm:inline-flex">Diagnóstico gratuito</BotaoDiagnostico>
        </div>
      </header>

      <main>
        {/* 1. TOPO */}
        <section className="topo-forms relative overflow-hidden pb-16 pt-20 sm:pt-32 lg:pb-24">
          <div className="margem grid items-start gap-8 sm:gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:gap-x-14 lg:gap-y-10">
            <div className="lg:col-start-1 lg:row-start-1 lg:pt-6">
              <Rotulo>Inteligência artificial nas câmeras</Rotulo>
              <h1 className="titulo-hero mt-4 text-[clamp(2.5rem,6.4vw,4.9rem)] sm:mt-5">
                Suas câmeras já gravam. <span className="text-[var(--aip-visao)]">Agora elas podem agir.</span>
              </h1>
              <p className="corpo mt-5 max-w-[38rem] text-[1.0625rem] text-white/75 sm:mt-6 sm:text-[1.125rem]">
                Inteligência artificial nas câmeras de segurança para mais segurança, menos perdas e mais eficiência, com alerta na hora.
              </p>
            </div>

            <div id="diagnostico" className="cartao-form relative lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:sticky lg:top-6">
              <p className="titulo-coluna">Diagnóstico gratuito</p>
              <p className="mt-2 text-sm leading-relaxed text-white/60">Conte um pouco sobre você. Nossa equipe fala com você pelo WhatsApp.</p>
              <div className="mt-6">
                <FormLead pixelId={pixelId} />
              </div>
            </div>

            <figure className="lg:col-start-1 lg:row-start-2">
              <div className="moldura-ia">
                <VideoIA
                  className="block aspect-video w-full object-cover"
                  capa="/forms/ia-deteccao.webp"
                  rotulo="Câmera de um corredor com a inteligência artificial marcando cada pessoa detectada"
                  fontes={[
                    { src: "/forms/ia-deteccao-640.mp4", media: "(max-width: 767px)" },
                    { src: "/forms/ia-deteccao-960.mp4" },
                  ]}
                />
              </div>
              <figcaption className="mt-3 text-xs text-white/45">Detecção real da IA da AIP sobre um vídeo de demonstração.</figcaption>
            </figure>
          </div>
        </section>

        {/* 2. O PROBLEMA */}
        <section className="secao border-t border-[var(--aip-linha)]">
          <div className="margem grid items-center gap-12 lg:grid-cols-2">
            <div>
              <Rotulo>O problema</Rotulo>
              <h2 className="titulo-secao mt-5">Câmera comum só grava.</h2>
              <ul className="mt-10 grid gap-7">
                {[
                  ["Ninguém está olhando", "São muitas telas e pouca gente. Na maior parte do tempo, nenhuma pessoa está vendo o que a câmera mostra."],
                  ["Quando alguém vê, já aconteceu", "A gravação só é aberta depois do prejuízo, quando não dá mais para agir."],
                  ["Procurar um trecho leva horas", "Achar um momento ou uma pessoa na gravação toma o dia de alguém da equipe."],
                ].map(([t, x], i) => (
                  <li key={t} className="flex gap-5">
                    <span className="titulo-coluna w-8 shrink-0 text-[var(--aip-visao)]">{i + 1}</span>
                    <div>
                      <p className="text-lg font-medium text-white">{t}</p>
                      <p className="corpo mt-1">{x}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="relative overflow-hidden rounded-[4px]">
              <Image src="/site/media/central-24h.jpg" alt="Sala de monitoramento com várias telas de câmeras" width={2048} height={1152} sizes="(min-width: 1024px) 50vw, 100vw" className="h-auto w-full" />
            </div>
          </div>
        </section>

        {/* 3. O QUE A IA FAZ */}
        <section className="secao border-t border-[var(--aip-linha)] bg-[var(--aip-painel)]">
          <div className="margem">
            <div className="max-w-[46rem]">
              <Rotulo>O que a IA faz</Rotulo>
              <h2 className="titulo-secao mt-5">A câmera passa a ver, entender e avisar.</h2>
            </div>
            <ul className="mt-12 grid gap-px overflow-hidden rounded-[4px] border border-[var(--aip-linha)] bg-[var(--aip-linha)] sm:grid-cols-2 lg:grid-cols-4">
              {RECURSOS.map((r) => (
                <li key={r.titulo} className="cartao-recurso bg-black p-5 sm:p-7">
                  <div className="flex items-center gap-4 sm:block">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--aip-visao)]/50 text-[var(--aip-visao)]">{r.icone}</span>
                    <p className="text-lg font-medium leading-snug text-white sm:mt-6">{r.titulo}</p>
                  </div>
                  <p className="corpo mt-3 text-[0.975rem] sm:mt-2">{r.texto}</p>
                </li>
              ))}
              <li className="flex flex-col justify-between gap-6 bg-black p-5 sm:p-7">
                <p className="titulo-coluna">Quer ver isso nas suas câmeras?</p>
                <BotaoDiagnostico className="botao-cta-pequeno w-fit">Diagnóstico gratuito</BotaoDiagnostico>
              </li>
            </ul>
          </div>
        </section>

        {/* 4. PARA QUEM */}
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

        {/* 5. COMO FUNCIONA */}
        <section className="secao border-t border-[var(--aip-linha)] bg-[var(--aip-painel)]">
          <div className="margem grid gap-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div>
              <Rotulo>Como funciona</Rotulo>
              <h2 className="titulo-secao mt-5">Três passos até a IA trabalhar por você.</h2>
              <div className="relative mt-10 hidden overflow-hidden rounded-[4px] lg:block">
                <Image src="/site/media/camera-ia-lente-limpa.jpg" alt="Lente de câmera de segurança com as detecções da IA refletidas" width={1920} height={1280} sizes="40vw" className="h-auto w-full" />
              </div>
            </div>
            <ol className="grid self-start content-start gap-px overflow-hidden rounded-[4px] border border-[var(--aip-linha)] bg-[var(--aip-linha)]">
              {PASSOS.map((p) => (
                <li key={p.n} className="flex gap-6 bg-black p-7 sm:p-9">
                  <span className="titulo-hero text-[2.75rem] leading-none text-[var(--aip-visao)]">{p.n}</span>
                  <div>
                    <p className="titulo-coluna">{p.titulo}</p>
                    <p className="corpo mt-2">{p.texto}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 6. PROVA */}
        <section className="secao border-t border-[var(--aip-linha)]">
          <div className="margem">
            <Rotulo>Na prática</Rotulo>
            <h2 className="titulo-secao mt-5 max-w-[46rem]">A IA da AIP funcionando, do vídeo ao painel.</h2>
            <div className="mt-12 grid items-start gap-5 lg:grid-cols-2">
              <figure className="moldura-ia">
                <VideoIA
                  adiado
                  className="block aspect-video w-full object-cover"
                  capa="/forms/ia-recursos.webp"
                  rotulo="Animação da IA da AIP: análise de pessoas e veículos, busca por roupa, contagem de pessoas e controle de capacete e colete"
                  fontes={[{ src: "/forms/ia-recursos-960.mp4" }]}
                />
                <figcaption className="px-5 py-4 text-sm text-white/60">Análise de pessoas e veículos, busca por características, contagem e controle de EPI.</figcaption>
              </figure>
              {PRINTS.map((p) => (
                <figure key={p.src} className="moldura-ia">
                  <Image src={p.src} alt={p.titulo} width={p.w} height={p.h} sizes="(min-width: 1024px) 50vw, 100vw" className="h-auto w-full" />
                  <figcaption className="px-5 py-4 text-sm text-white/60">{p.titulo}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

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
    </>
  );
}
