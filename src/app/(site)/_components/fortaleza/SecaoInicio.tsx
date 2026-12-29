import Image from "next/image";
import { Botao } from "../Base";
import Reveal from "../Reveal";

/*
 * Fortaleza 360 na página inicial, no padrão da seção "Câmeras IA": tela
 * inteira, imagem no fundo e texto (rótulo, nome, texto e botão).
 * - Computador: a cena cobre a seção e escurece até o preto do lado do texto.
 * - Celular e tablet: imagem vertical da mesma cena, com o local e o anel na
 *   metade de cima e a parte de baixo já preta; o texto fica embaixo, sobre
 *   ela. A imagem fica presa ao topo e tem a largura limitada pela altura da
 *   tela, para o anel não ser cortado nem ficar atrás das letras em telas
 *   baixas ou largas (o resto é preto, igual às bordas da imagem).
 */

const M = "/site/media";
const SOMBRA_TEXTO = "[text-shadow:0_1px_2px_rgb(0_0_0/0.55),0_2px_24px_rgb(0_0_0/0.6)]";

type Textos = { rotulo: string; nome: string; texto: string; botao: string; alt: string };

export default function SecaoInicio({ t }: { t: Textos }) {
  return (
    <section className="relative isolate flex min-h-[calc(var(--vh-fixo,1svh)*100)] items-end overflow-hidden bg-black lg:items-center">
      <Image src={`${M}/fortaleza-360-inicio.jpg`} alt={t.alt} fill sizes="100vw" quality={85} className="-z-20 hidden object-cover lg:block" style={{ objectPosition: "72% 50%" }} />
      <div aria-hidden className="absolute inset-y-0 left-0 -z-10 hidden w-[45%] bg-gradient-to-r from-black via-black/70 via-45% to-transparent lg:block" />
      <div className="absolute inset-x-0 top-0 -z-20 mx-auto aspect-[9/16] w-full max-w-[min(calc(var(--vh-fixo,1svh)*66),calc((var(--vh-fixo,1svh)*100-25rem)*1.2))] lg:hidden">
        <Image src={`${M}/fortaleza-360-inicio-alto.jpg`} alt={t.alt} fill sizes="(max-width: 1023px) 100vw, 1px" quality={85} className="object-cover" />
      </div>
      <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-[45%] bg-gradient-to-t from-black via-black/70 via-50% to-transparent lg:hidden" />
      <Reveal className="margem pb-16 sm:pb-24 lg:py-24">
        <div className={`max-w-[36rem] ${SOMBRA_TEXTO}`}>
          <p className="rotulo mb-4 text-white/85">{t.rotulo}</p>
          <h2 className="titulo-tela">{t.nome}</h2>
          <p className="mt-5 text-lg leading-relaxed text-white/90">{t.texto}</p>
          <div className="mt-8">
            <Botao href="/fortaleza-360">{t.botao}</Botao>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
