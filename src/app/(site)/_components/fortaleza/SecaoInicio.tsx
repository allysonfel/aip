import Image from "next/image";
import { Botao } from "../Base";
import Reveal from "../Reveal";
import "./secao-inicio.css";

/*
 * Fortaleza 360 na página inicial, com a foto do centro de distribuição e a
 * cerca azul. A foto fica parada; só a linha azul pulsa, por uma camada tirada
 * da própria foto (os pixels da linha), então o brilho fica exatamente em cima dela.
 * - Computador (a partir de 1280 px): a foto ocupa a altura toda, presa à
 *   direita (sobra para fora só a rodovia), e o lado esquerdo escurece em
 *   degradê até o preto, para o texto.
 * - Celular e telas até 1279 px: padrão de "Câmeras IA" e "Totem IA": a foto
 *   cobre a seção e o texto fica na frente, sobre um degradê escuro embaixo.
 */

const M = "/site/media";
// no celular a tela é vertical: o enquadramento mostra o canto de cima da cerca,
// o prédio, a portaria e o canto direito (o lado esquerdo continua para fora)
const FOCO_CELULAR = "81% 50%";
const SOMBRA_TEXTO = "[text-shadow:0_1px_2px_rgb(0_0_0/0.55),0_2px_24px_rgb(0_0_0/0.6)]";

type Textos = { rotulo: string; nome: string; texto: string; botao: string; alt: string };

export default function SecaoInicio({ t }: { t: Textos }) {
  return (
    <section className="relative isolate flex min-h-[calc(var(--vh-fixo,1svh)*100)] items-end overflow-hidden bg-black xl:items-center">
      {/* computador */}
      <div className="absolute inset-y-0 right-0 -z-20 hidden aspect-[4/3] h-full translate-x-[10%] xl:block">
        <Image src={`${M}/fortaleza-360-inicio-empresarial.jpg`} alt={t.alt} fill sizes="(min-width: 1280px) 100vw, 1px" quality={82} className="object-cover" />
        <img src={`${M}/fortaleza-360-inicio-empresarial-linha.webp`} alt="" aria-hidden width={1600} height={1200} loading="lazy" decoding="async" className="f3-inicio-pulso absolute inset-0 h-full w-full" />
        <div aria-hidden className="absolute inset-y-0 left-0 w-[42%] bg-gradient-to-r from-black via-black/55 via-45% to-transparent" />
      </div>
      <div aria-hidden className="absolute inset-y-0 left-0 -z-10 hidden w-[42%] bg-gradient-to-r from-black via-black/70 via-40% to-transparent xl:block" />

      {/* celular e tablet: igual a "Câmeras IA" e "Totem IA" (foto de fundo, texto na frente) */}
      <div className="absolute inset-x-0 top-[-12%] -z-20 h-[94%] [mask-image:linear-gradient(to_bottom,#000_72%,transparent)] xl:hidden">
        <Image src={`${M}/fortaleza-360-inicio-empresarial.jpg`} alt={t.alt} fill sizes="(max-width: 1279px) 100vw, 1px" quality={82} className="object-cover" style={{ objectPosition: FOCO_CELULAR }} />
        <img src={`${M}/fortaleza-360-inicio-empresarial-linha.webp`} alt="" aria-hidden width={1600} height={1200} loading="lazy" decoding="async" className="f3-inicio-pulso absolute inset-0 h-full w-full object-cover" style={{ objectPosition: FOCO_CELULAR }} />
      </div>
      <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-[55%] bg-gradient-to-t from-black via-black/70 via-40% to-transparent xl:hidden" />

      <Reveal className="margem relative pb-16 sm:pb-24 xl:py-24">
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
