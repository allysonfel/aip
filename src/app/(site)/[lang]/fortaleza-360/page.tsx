import type { Metadata } from "next";
import { metadados } from "../../_config/metadados";
import { Botao } from "../../_components/Base";
import Reveal from "../../_components/Reveal";
import AberturaVideo from "../../_components/fortaleza/AberturaVideo";
import Ambientes from "../../_components/fortaleza/Ambientes";
import CartaoOcorrencia from "../../_components/fortaleza/CartaoOcorrencia";
import CercaDigital from "../../_components/fortaleza/CercaDigital";
import FormProjeto from "../../_components/fortaleza/FormProjeto";
import { Confere, ICONES_ORGAOS, ICONES_PROBLEMA, ICONES_RECURSOS } from "../../_components/fortaleza/Icones360";
import LinhaDoTempo from "../../_components/fortaleza/LinhaDoTempo";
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
const IMAGEM = { pt: "https://aipbrasil.com/og-fortaleza-360.jpg?v=3", en: "https://aipbrasil.com/og-fortaleza-360-en.jpg?v=3", ru: "https://aipbrasil.com/og-fortaleza-360-ru.jpg?v=3" };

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
  // as duas últimas palavras ficam juntas: nada de palavra sozinha na última linha
  const semViuva = (txt: string) => txt.replace(/ (\S+)$/, "\u00a0$1");
  const corte = t.hero.titulo.lastIndexOf("7 ");
  const inicioTitulo = corte > 0 ? t.hero.titulo.slice(0, corte) : t.hero.titulo;
  const fimTitulo = corte > 0 ? t.hero.titulo.slice(corte) : "";

  return (
    <div className="f3">
      {/* 1. Abertura: animação simbólica (sem texto dentro) */}
      <AberturaVideo alt={t.hero.alt}>
        <div>
          <div className="lg:max-w-[36rem]">
            {/* Logotipo em SVG: nítido em qualquer tela */}
            <img src="/site/fortaleza-360-logo.svg" alt={t.hero.rotulo} width={1245} height={260} className="entra-1 mb-6 h-auto w-[min(17rem,70vw)] sm:mb-8 sm:w-[21rem]" />
            <h1 className="entra-1 titulo-hero f3-titulo-abertura">
              {inicioTitulo}
              <span className="whitespace-nowrap">{fimTitulo}</span>
            </h1>
            <p className="entra-2 mt-5 max-w-[34rem] text-lg leading-relaxed text-white/80 sm:mt-6 [text-wrap:pretty]">{semViuva(t.hero.texto)}</p>
            <div className="entra-3 mt-8 flex flex-wrap gap-3 sm:mt-9">
              <Botao href="#projeto">{t.hero.botao}</Botao>
            </div>
          </div>
        </div>
      </AberturaVideo>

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

          <div className="mt-12 grid gap-8 lg:mt-20 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
            <div>
              <div className="lg:sticky lg:top-[calc(50vh-6rem)]">
                <h3 className="text-[1.625rem] font-light leading-snug tracking-[-0.02em] text-white sm:text-3xl">{t.solucao.cercaTitulo}</h3>
                <p className="mt-6 hidden border-l-2 border-[#5fd3ff] pl-4 text-[0.9375rem] leading-snug text-white/65 lg:block">{t.solucao.destaque}</p>
              </div>
            </div>
            <div>
              <CercaDigital textos={t.solucao.demo} alt={t.solucao.alt} />
              <p className="mt-5 border-l-2 border-[#5fd3ff] pl-4 text-[0.9375rem] leading-snug text-white/65 lg:hidden">{t.solucao.destaque}</p>
            </div>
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
        <div className="margem">
          <div className="grid items-end gap-8 lg:grid-cols-2 lg:gap-20">
            <Reveal>
              <p className={ROTULO}>{t.integracao.rotulo}</p>
              <h2 className="titulo-secao">{t.integracao.titulo}</h2>
              <p className="corpo mt-6 text-lg">{t.integracao.texto}</p>
            </Reveal>
            <Reveal atraso={80}>
              <p className="border-l-2 border-white py-1 pl-5 text-xl font-light leading-snug text-white">{t.integracao.destaque}</p>
            </Reveal>
          </div>
          <Reveal atraso={120} className="mt-12 lg:mt-14">
            <CartaoOcorrencia t={{ ...t.integracao, pessoa: t.solucao.demo.pessoa, simulacao: t.como.simulacao }} icones={ICONES_ORGAOS} />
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
            <Ambientes abas={t.ambientes.abas} rotulo={t.ambientes.rotuloAbas} ilustrativa={t.ambientes.ilustrativa} />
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
