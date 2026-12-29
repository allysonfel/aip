"use client";

import { useEffect, useRef, useState } from "react";

/*
 * Abertura do Fortaleza 360: animação simbólica (estrela do logotipo, círculo de
 * 360° e seis ícones), vídeo quadrado de 12 s em loop, sem texto dentro
 * (gerado por ferramentas/fortaleza-360/simbolo.ts).
 *
 * Computador: texto à esquerda, cena inteira à direita (nunca atrás do texto).
 * Celular: cena abaixo do texto, na largura toda.
 * Carrega só um vídeo (720 no celular, 960 no computador). Enquanto carrega e
 * com "reduzir movimento", fica a imagem parada da cena completa.
 */

const MIDIA = "/site/media/fortaleza-360-abertura-simbolo";

export default function AberturaVideo({ alt, children }: { alt: string; children: React.ReactNode }) {
  const video = useRef<HTMLVideoElement>(null);
  const [formato, setFormato] = useState<"celular" | "computador" | null>(null);
  const [parado, setParado] = useState(false);
  const [tocando, setTocando] = useState(false);

  useEffect(() => {
    const pc = window.matchMedia("(min-width: 1024px)");
    const calmo = window.matchMedia("(prefers-reduced-motion: reduce)");
    const decide = () => {
      setFormato(pc.matches ? "computador" : "celular");
      setParado(calmo.matches);
    };
    decide();
    pc.addEventListener("change", decide);
    calmo.addEventListener("change", decide);
    return () => {
      pc.removeEventListener("change", decide);
      calmo.removeEventListener("change", decide);
    };
  }, []);

  // alguns navegadores ignoram o autoplay na primeira carga: tenta de novo
  useEffect(() => {
    const v = video.current;
    if (!v || parado || !formato) return;
    v.muted = true;
    const p = v.play();
    if (p) p.catch(() => {});
  }, [formato, parado]);

  const sufixo = formato === "computador" ? "" : "-celular";

  return (
    <section className="relative isolate overflow-hidden bg-black">
      <div className="margem lg:grid lg:min-h-[calc(var(--vh-fixo,1svh)*100)] lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:items-center lg:gap-10">
        <div className="relative z-10 pt-28 sm:pt-32 lg:py-28">{children}</div>

        {/* cena: celular na largura toda (anula a margem), computador inteira na coluna da direita */}
        <div className="-mx-[clamp(1.25rem,4vw,3.5rem)] mt-4 pb-2 lg:mx-0 lg:mt-16 lg:pb-0">
          <div className="relative mx-auto aspect-[1000/704] w-full max-w-[44rem] lg:max-w-none" role="img" aria-label={alt}>
            <picture>
              <source media="(min-width: 1024px)" srcSet={`${MIDIA}.jpg`} />
              <img src={`${MIDIA}-celular.jpg`} alt="" width={720} height={506} className="absolute inset-0 h-full w-full object-cover" fetchPriority="high" />
            </picture>
            {formato !== null && !parado && (
              <video
                key={formato}
                ref={video}
                className="absolute inset-0 h-full w-full object-cover transition-opacity duration-700"
                style={{ opacity: tocando ? 1 : 0 }}
                src={`${MIDIA}${sufixo}.mp4`}
                muted
                playsInline
                autoPlay
                loop
                preload="auto"
                disablePictureInPicture
                aria-hidden
                onPlaying={() => setTocando(true)}
              />
            )}
            {/* bordas fundem no preto da página */}
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[9%] bg-gradient-to-b from-black to-transparent" />
            <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[9%] bg-gradient-to-t from-black to-transparent" />
            <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-[6%] bg-gradient-to-r from-black to-transparent" />
            <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-[6%] bg-gradient-to-l from-black to-transparent" />
          </div>
        </div>
      </div>
    </section>
  );
}
