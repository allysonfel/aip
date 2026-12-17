import { metadados } from "../../_config/metadados";
import { Acordeao, Botao, Cabecalho, Encerramento, Hero } from "../../_components/Base";
import Carrossel from "../../_components/Carrossel";
import { CartaoSegmento } from "../../_components/Cartoes";
import ComoFunciona from "../../_components/ComoFunciona";
import Economia from "../../_components/Economia";
import Reveal from "../../_components/Reveal";
import { segmentos } from "../../_content/solucoes";
import Link from "../../_i18n/LinkI";
import { i18n } from "../../_i18n/servidor";

export async function generateMetadata() {
  const { idioma, d } = await i18n();
  return metadados(idioma, "/cameras-ia", d.meta.cameras.titulo, d.meta.cameras.descricao);
}

const CONTATO = "/contato?produto=cameras-ia";

export default async function CamerasIA() {
  const { idioma, d } = await i18n();
  const t = d.cameras;
  const FAQ = t.faq.map((q) => ({
    p: q.p,
    r:
      "link" in q && q.link ? (
        <p>
          {q.r}{" "}
          <Link href={CONTATO} className="text-white underline underline-offset-4 hover:text-[#5FD3FF]">
            {q.link}
          </Link>
        </p>
      ) : (
        q.r
      ),
  }));
  return (
    <>
      {/* 1. Hero */}
      <Hero
        titulo={t.heroTitulo}
        texto={t.heroTexto}
        botoes={<Botao href={CONTATO}>{d.comum.solicitarDemonstracao}</Botao>}
        midia={{ foto: "camera-ia-lente-limpa.jpg", alt: t.heroAlt, foco: "72% 50%" }}
      />

      {/* 2. Como funciona */}
      <section className="secao">
        <div className="margem">
          <Cabecalho titulo={t.comoFuncionaTitulo} />
          <ComoFunciona />
        </div>
      </section>

      {/* 3. Investimento e economia */}
      <Economia idioma={idioma} botao={<Botao href={CONTATO}>{t.economiaBotao}</Botao>} />

      {/* 4. Soluções para cada segmento */}
      <section className="secao overflow-hidden border-t border-linha">
        <div className="margem mb-10">
          <Cabecalho titulo={t.segmentosTitulo} texto={t.segmentosTexto} />
        </div>
        <Reveal>
          <Carrossel rotulo={d.comum.solucoesPorSegmento} largura="w-[78vw] sm:w-[360px]" itens={segmentos(idioma).map((s) => ({ chave: s.slug, conteudo: <CartaoSegmento segmento={s} linha={s.linhaCartao} cta={d.comum.verSolucao} /> }))} />
        </Reveal>
      </section>

      {/* 5. Perguntas frequentes */}
      <div className="border-t border-linha">
        <Acordeao titulo={d.comum.perguntasFrequentes} itens={FAQ} />
      </div>

      {/* 6. Encerramento */}
      <Encerramento titulo={t.encerramentoTitulo} cta={d.comum.solicitarDemonstracao} href={CONTATO} />
    </>
  );
}
