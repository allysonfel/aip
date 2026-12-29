import Image from "next/image";
import { Botao } from "../Base";
import Reveal from "../Reveal";

/*
 * Fortaleza 360 na página inicial, no padrão da seção "Câmeras IA": rótulo,
 * nome do produto, texto e botão à esquerda; à direita a cena do local
 * protegido (imagem parada, renderizada a partir da mesma cena 3D da página
 * do produto). No computador a imagem cobre a seção e escurece até o preto do
 * lado do texto; no celular o texto vem primeiro e a imagem quadrada abaixo,
 * com o local e o anel inteiros.
 */

const M = "/site/media";
const SOMBRA_TEXTO = "[text-shadow:0_1px_2px_rgb(0_0_0/0.55),0_2px_24px_rgb(0_0_0/0.6)]";

type Textos = { rotulo: string; nome: string; texto: string; botao: string; alt: string };

export default function SecaoInicio({ t }: { t: Textos }) {
  return (
    <section className="relative isolate overflow-hidden bg-black lg:flex lg:min-h-[calc(var(--vh-fixo,1svh)*100)] lg:items-center">
      <Image src={`${M}/fortaleza-360-inicio.jpg`} alt={t.alt} fill sizes="100vw" quality={85} className="-z-20 hidden object-cover lg:block" style={{ objectPosition: "72% 50%" }} />
      <div aria-hidden className="absolute inset-y-0 left-0 -z-10 hidden w-[45%] bg-gradient-to-r from-black via-black/70 via-45% to-transparent lg:block" />
      <Reveal className="margem pb-10 pt-24 sm:pt-28 lg:py-24">
        <div className={`max-w-[36rem] ${SOMBRA_TEXTO}`}>
          <p className="rotulo mb-4 text-white/85">{t.rotulo}</p>
          <h2 className="titulo-tela">{t.nome}</h2>
          <p className="mt-5 text-lg leading-relaxed text-white/90">{t.texto}</p>
          <div className="mt-8">
            <Botao href="/fortaleza-360">{t.botao}</Botao>
          </div>
        </div>
      </Reveal>
      <div className="relative aspect-square w-full lg:hidden">
        <Image src={`${M}/fortaleza-360-inicio-celular.jpg`} alt={t.alt} fill sizes="100vw" quality={85} className="object-cover" />
        <div aria-hidden className="absolute inset-x-0 top-0 h-[18%] bg-gradient-to-b from-black to-transparent" />
      </div>
    </section>
  );
}
