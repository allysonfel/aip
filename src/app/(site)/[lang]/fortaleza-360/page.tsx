import type { Metadata } from "next";
import { metadados } from "../../_config/metadados";
import { Botao } from "../../_components/Base";
import Reveal from "../../_components/Reveal";
import Ambientes from "../../_components/fortaleza/Ambientes";
import CercaDigital from "../../_components/fortaleza/CercaDigital";
import FormProjeto from "../../_components/fortaleza/FormProjeto";
import { Confere, ICONES_ORGAOS, ICONES_PROBLEMA, ICONES_RECURSOS } from "../../_components/fortaleza/Icones360";
import LinhaDoTempo from "../../_components/fortaleza/LinhaDoTempo";
import Local3D from "../../_components/fortaleza/Local3D";
import SistemaMontagem from "../../_components/fortaleza/SistemaMontagem";
import "../../_components/fortaleza/fortaleza.css";
import { i18n } from "../../_i18n/servidor";

/*
 * Fortaleza 360: produto principal da AIP. Página pública (menu, rodapé,
 * página inicial e sitemap), nos três idiomas.
 */

// WhatsApp da AIP usado nas propostas (o WHATSAPP de _config/contato.ts está vazio
// e mexer nele faria o botão aparecer no rodapé e no contato do site todo).
const WHATSAPP_AIP = "5581998027146";

// Prévia de compartilhamento (WhatsApp, LinkedIn, Google), com o título traduzido.
const IMAGEM = { pt: "https://aipbrasil.com/og-fortaleza-360.jpg", en: "https://aipbrasil.com/og-fortaleza-360-en.jpg", ru: "https://aipbrasil.com/og-fortaleza-360-ru.jpg" };

export async function generateMetadata(): Promise<Metadata> {
  const { idioma, d } = await i18n();
  const t = d.fortaleza.meta;
  return metadados(idioma, "/fortaleza-360", t.titulo, t.descricao, { tituloAbsoluto: true, imagem: { url: IMAGEM[idioma], width: 1200, height: 630, alt: t.titulo } });
}

const ROTULO = "rotulo mb-4";

export default async function Fortaleza360() {
  const { d } = await i18n();
  const t = d.fortaleza;
  // "7 dias por semana" sempre junto na mesma linha (o "7" nunca sozinho).
  const corte = t.hero.titulo.lastIndexOf("7 ");
  const inicioTitulo = corte > 0 ? t.hero.titulo.slice(0, corte) : t.hero.titulo;
  const fimTitulo = corte > 0 ? t.hero.titulo.slice(corte) : "";

  return (
    <div className="f3">
      {/* 1. Abertura */}
      <section className="relative isolate overflow-hidden pb-16 pt-28 lg:flex lg:min-h-[calc(var(--vh-fixo,1svh)*100)] lg:items-center lg:py-24">
        <div className="margem grid items-center gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-12">
          <div>
            {/* Logotipo em SVG: nítido em qualquer tela */}
            <img src="/site/fortaleza-360-logo.svg" alt={t.hero.rotulo} width={1245} height={260} className="entra-1 mb-8 h-auto w-[min(20rem,78vw)] sm:w-[23rem]" />
            <h1 className="entra-1 titulo-hero f3-titulo-abertura">
              {inicioTitulo}
              <span className="whitespace-nowrap">{fimTitulo}</span>
            </h1>
            <p className="entra-2 mt-6 max-w-[40rem] text-lg leading-relaxed text-white/80">{t.hero.texto}</p>
            <div className="entra-3 mt-9 flex flex-wrap gap-3">
              <Botao href="#projeto">{t.hero.botao}</Botao>
            </div>
          </div>
          <div className="entra-2 relative mx-auto aspect-square w-full max-w-[26rem] sm:max-w-[32rem] lg:max-w-[40rem]">
            <Local3D poster="/site/media/fortaleza-360-abertura.jpg" t={{ alt: t.hero.alt, alerta: t.solucao.demo.alerta, aviso: t.solucao.demo.alertaTitulo }} />
          </div>
        </div>
      </section>

      {/* 2. O problema */}
      <section className="secao border-t border-linha">
        <div className="margem">
          <Reveal className="max-w-[56rem]">
            <p className={ROTULO}>{t.problema.rotulo}</p>
            <h2 className="titulo-secao">{t.problema.titulo}</h2>
          </Reveal>
          <ol className="mt-14 grid gap-4 md:grid-cols-3">
            {t.problema.itens.map((item, i) => (
              <li key={item}>
                <Reveal atraso={i * 110} className="flex h-full flex-col border border-white/10 bg-[#0b0c0d] p-6 sm:p-8">
                  <div className="flex items-start justify-between">
                    {ICONES_PROBLEMA[i]}
                    <span className="font-[family-name:var(--sh-mono)] text-[0.75rem] tracking-[0.14em] text-white/40">{String(i + 1).padStart(2, "0")}</span>
                  </div>
                  <p className="mt-10 text-[1.375rem] font-light leading-snug text-white/90 sm:text-2xl">{item}</p>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 3. A solução (maior destaque) */}
      <section className="secao border-t border-linha">
        <div className="margem">
          <Reveal className="max-w-[60rem]">
            <p className={`${ROTULO} text-[#5fd3ff]`}>{t.solucao.rotulo}</p>
            <h2 className="titulo-tela">{t.solucao.titulo}</h2>
            <p className="mt-7 max-w-[44rem] text-xl font-light leading-relaxed text-white/80 sm:text-[1.375rem]">{t.solucao.texto}</p>
          </Reveal>

          <div className="mt-16 grid gap-10 lg:mt-20 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
            <div>
              <div className="lg:sticky lg:top-[calc(50vh-9rem)]">
                <p className={ROTULO}>{t.solucao.camerasRotulo}</p>
                <p className="text-lg leading-relaxed text-white/80">{t.solucao.cameras}</p>
                <p className="mt-8 border-l-2 border-[#5fd3ff] bg-[#5fd3ff]/[0.06] py-4 pl-5 pr-4 text-lg leading-snug text-white">{t.solucao.destaque}</p>
              </div>
            </div>
            <CercaDigital textos={t.solucao.demo} alt={t.solucao.alt} />
          </div>
        </div>
      </section>

      {/* 4. Como funciona, na prática */}
      <section id="como-funciona" className="secao border-t border-linha">
        <div className="margem">
          <Reveal className="max-w-[52rem]">
            <p className={ROTULO}>{t.como.rotulo}</p>
            <h2 className="titulo-secao">{t.como.titulo}</h2>
          </Reveal>
          <div className="mt-14">
            <LinhaDoTempo passos={t.como.passos} registroRotulo={t.como.registroRotulo} registro={t.como.registro} simulacao={t.como.simulacao} pessoa={t.solucao.demo.pessoa} cena={t.como.cena} />
          </div>
        </div>
      </section>

      {/* 5. O que o sistema identifica */}
      <section className="secao border-t border-linha">
        <div className="margem">
          <Reveal className="max-w-[52rem]">
            <p className={ROTULO}>{t.identifica.rotulo}</p>
            <h2 className="titulo-secao">{t.identifica.titulo}</h2>
          </Reveal>
          <ul className="mt-14 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {t.identifica.itens.map((item, i) => (
              <li key={item.nome}>
                <Reveal atraso={(i % 4) * 80} className="f3-cartao h-full p-6">
                  {ICONES_RECURSOS[i]}
                  <h3 className="mt-6 text-xl leading-tight tracking-[-0.02em] text-white">{item.nome}</h3>
                  <p className="mt-2 leading-snug text-white/60">{item.texto}</p>
                </Reveal>
              </li>
            ))}
            <li className="flex items-end sm:col-span-2 lg:col-span-1">
              <Reveal className="w-full border border-dashed border-white/15 p-6 lg:h-full">
                <p className="font-[family-name:var(--sh-mono)] text-[0.75rem] uppercase leading-relaxed tracking-[0.14em] text-white/55">{t.identifica.nota}</p>
              </Reveal>
            </li>
          </ul>
        </div>
      </section>

      {/* 6. Integração com a segurança pública */}
      <section className="secao border-t border-linha">
        <div className="margem grid items-center gap-14 lg:grid-cols-2 lg:gap-20">
          <Reveal>
            <p className={ROTULO}>{t.integracao.rotulo}</p>
            <h2 className="titulo-secao">{t.integracao.titulo}</h2>
            <p className="corpo mt-6 text-lg">{t.integracao.texto}</p>
            <p className="mt-8 border-l-2 border-white py-1 pl-5 text-xl font-light leading-snug text-white">{t.integracao.destaque}</p>
          </Reveal>
          <Reveal atraso={120}>
            <figure aria-label={t.integracao.alt} className="grid items-stretch gap-0 sm:grid-cols-[1fr_4.5rem_1fr]">
              {/* ocorrência */}
              <div className="self-center border border-white/15 bg-[#0d0d0d] p-5">
                <p className="flex items-center gap-2 font-[family-name:var(--sh-mono)] text-[0.6875rem] uppercase tracking-[0.16em] text-[#f5b544]">
                  <span aria-hidden className="f3-pisca h-1.5 w-1.5 rounded-full bg-[#f5b544]" />
                  {t.integracao.ocorrencia}
                </p>
                <svg viewBox="0 0 200 110" className="mt-4 block h-auto w-full border border-white/10" aria-hidden>
                  <rect width="200" height="110" fill="#08090a" />
                  <path d="M0 110L70 50H130L200 110Z" fill="#0f1114" />
                  <path d="M30 92H170" stroke="#f5b544" strokeWidth="1.2" />
                  <g transform="translate(104 88)" fill="#d7dbe0" fillOpacity="0.85">
                    <circle cx="0" cy="-34" r="5" />
                    <path d="M-7 -27h14l2 19h-4l-1-12v38h-4v-22h-1v22h-4v-38l-1 12h-4z" />
                  </g>
                  <path d="M88 55v-5h5M115 50h5v5M120 92v5h-5M93 97h-5v-5" fill="none" stroke="#5fd3ff" strokeWidth="1.2" />
                </svg>
                <ul className="mt-4 space-y-2">
                  {t.integracao.campos.map((c) => (
                    <li key={c} className="flex items-center gap-2.5 text-[0.9375rem] text-white/85">
                      <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0" fill="none" stroke="#5fd3ff" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M3.5 8.5l3 3 6-7" />
                      </svg>
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
              {/* ligações */}
              <div aria-hidden className="relative flex h-12 justify-center sm:h-auto">
                <svg viewBox="0 0 10 48" preserveAspectRatio="none" className="h-full w-2.5 sm:hidden">
                  <path d="M5 0V48" className="f3-fluxo" stroke="#5fd3ff" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
                </svg>
                <svg viewBox="0 0 72 400" preserveAspectRatio="none" className="hidden h-full w-full sm:block">
                  {[50, 150, 250, 350].map((y) => (
                    <path key={y} d={`M0 200C36 200 36 ${y} 72 ${y}`} fill="none" className="f3-fluxo" stroke="#5fd3ff" strokeOpacity="0.8" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
                  ))}
                </svg>
              </div>
              {/* órgãos */}
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-1 sm:grid-rows-4">
                {t.integracao.orgaos.map((o, i) => (
                  <li key={o} className="flex items-center gap-3 border border-white/12 bg-[#0b0c0d] px-4 py-4">
                    {ICONES_ORGAOS[i]}
                    <span className="text-[0.9375rem] leading-tight text-white/90">{o}</span>
                  </li>
                ))}
              </ul>
            </figure>
          </Reveal>
        </div>
      </section>

      {/* 7. Tudo em um só lugar */}
      <section className="secao border-t border-linha">
        <div className="margem">
          <Reveal className="max-w-[52rem]">
            <p className={ROTULO}>{t.sistema.rotulo}</p>
            <h2 className="titulo-secao">{t.sistema.titulo}</h2>
            <p className="corpo mt-6 text-lg">{t.sistema.texto}</p>
          </Reveal>
          <div className="mt-12 lg:mt-4">
            <SistemaMontagem partes={t.sistema.partes} final={t.sistema.final} etapaRotulo={t.sistema.etapa} />
          </div>
        </div>
      </section>

      {/* 8. Para cada ambiente */}
      <section className="secao border-t border-linha">
        <div className="margem">
          <Reveal className="max-w-[52rem]">
            <p className={ROTULO}>{t.ambientes.rotulo}</p>
            <h2 className="titulo-secao">{t.ambientes.titulo}</h2>
          </Reveal>
          <div className="mt-12">
            <Ambientes abas={t.ambientes.abas} rotulo={t.ambientes.rotuloAbas} />
          </div>
        </div>
      </section>

      {/* 9. Privacidade e responsabilidade */}
      <section className="secao border-t border-linha">
        <div className="margem">
          <Reveal className="border border-white/10 bg-[#0d0e10] p-7 sm:p-12">
            <p className={ROTULO}>{t.privacidade.rotulo}</p>
            <h2 className="titulo-secao">{t.privacidade.titulo}</h2>
            <ul className="mt-10 grid gap-x-10 gap-y-5 sm:grid-cols-2">
              {t.privacidade.pontos.map((p) => (
                <li key={p} className="flex items-center gap-4 text-lg leading-snug text-white/90">
                  <Confere />
                  {p}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* 10. Chamada final */}
      <section id="projeto" className="secao border-t border-linha">
        <div className="margem grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
          <Reveal>
            <p className={ROTULO}>{t.final.rotulo}</p>
            <h2 className="titulo-tela">{t.final.titulo}</h2>
            <p className="corpo mt-6 text-lg">{t.final.texto}</p>
          </Reveal>
          <Reveal atraso={120}>
            <FormProjeto t={t.final} whatsapp={WHATSAPP_AIP} />
          </Reveal>
        </div>
      </section>
    </div>
  );
}
