"use client";

import { useEffect, useRef, useState } from "react";

/*
 * Abertura do Fortaleza 360: vídeo 3D de 13 s em loop (gerado por
 * ferramentas/fortaleza-360). As etiquetas são texto da página, sincronizadas
 * com o tempo do vídeo, para sair traduzidas e nítidas em qualquer tela.
 *
 * Carrega só um vídeo: o vertical (4:5) no celular e no tablet, o horizontal no
 * computador. Com "reduzir movimento" fica a imagem parada.
 */

const MIDIA = "/site/media/fortaleza-360-abertura";

// Mesmos tempos de ETIQUETAS em ferramentas/fortaleza-360/filme.ts.
const TEMPOS: { id: Id; de: number; ate: number; tom: "ciano" | "ambar" }[] = [
  { id: "protegido", de: 0.35, ate: 2.35, tom: "ciano" },
  { id: "placa", de: 2.6, ate: 4.3, tom: "ciano" },
  { id: "cerca", de: 4.55, ate: 6.3, tom: "ambar" },
  { id: "fumaca", de: 6.55, ate: 8.3, tom: "ambar" },
  { id: "queda", de: 9.05, ate: 10.55, tom: "ambar" },
  { id: "avisos", de: 10.7, ate: 12.55, tom: "ciano" },
];

type Id = "protegido" | "placa" | "cerca" | "fumaca" | "queda" | "avisos";
type Etiquetas = Record<Id, string>;

function Etiqueta({ texto, tom, visivel }: { texto: string; tom: "ciano" | "ambar"; visivel: boolean }) {
  const cor = tom === "ambar" ? "#f5b544" : "#5fd3ff";
  return (
    <span
      className="absolute left-0 top-0 inline-flex items-center gap-2.5 whitespace-nowrap border bg-black/70 px-3.5 py-2 font-[family-name:var(--sh-mono)] text-[0.8125rem] uppercase tracking-[0.14em] text-white backdrop-blur-sm transition-[opacity,transform] duration-300 sm:text-[0.875rem]"
      style={{ borderColor: `${cor}99`, opacity: visivel ? 1 : 0, transform: visivel ? "none" : "translateY(6px)" }}
    >
      <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: cor, boxShadow: `0 0 10px ${cor}` }} />
      {texto}
    </span>
  );
}

export default function AberturaVideo({ etiquetas, alt, children }: { etiquetas: Etiquetas; alt: string; children: React.ReactNode }) {
  const video = useRef<HTMLVideoElement>(null);
  const [formato, setFormato] = useState<"celular" | "computador" | null>(null);
  const [parado, setParado] = useState(false);
  const [tocando, setTocando] = useState(false);
  const [atual, setAtual] = useState<Id | null>(null);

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

  // etiquetas acompanham o tempo do vídeo
  useEffect(() => {
    if (!tocando) return;
    let quadro = 0;
    const passo = () => {
      const v = video.current;
      if (v) {
        const t = v.currentTime;
        const e = TEMPOS.find((x) => t >= x.de && t < x.ate);
        setAtual((a) => (a === (e?.id ?? null) ? a : (e?.id ?? null)));
      }
      quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [tocando]);

  // alguns navegadores ignoram o autoplay na primeira carga: tenta de novo
  useEffect(() => {
    const v = video.current;
    if (!v || parado || !formato) return;
    v.muted = true;
    const p = v.play();
    if (p) p.catch(() => {});
  }, [formato, parado]);

  const comVideo = formato !== null && !parado;
  const quadroParado = parado;

  return (
    <section className="relative isolate overflow-hidden bg-black lg:flex lg:min-h-[calc(var(--vh-fixo,1svh)*100)] lg:items-center">
      {/* mídia: no celular ocupa a largura toda, no computador o fundo da seção */}
      <div className="relative mx-auto aspect-[4/5] w-full max-w-[40rem] pt-0 lg:absolute lg:inset-0 lg:aspect-auto lg:max-w-none" role="img" aria-label={alt}>
        <picture>
          <source media="(min-width: 1024px)" srcSet={`${MIDIA}-computador-${quadroParado ? "quadro" : "inicio"}.jpg`} />
          <img src={`${MIDIA}-celular-${quadroParado ? "quadro" : "inicio"}.jpg`} alt="" width={720} height={900} className="absolute inset-0 h-full w-full object-cover" fetchPriority="high" />
        </picture>
        {comVideo && (
          <video
            key={formato}
            ref={video}
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-500"
            style={{ opacity: tocando ? 1 : 0 }}
            src={`${MIDIA}-${formato}.mp4`}
            poster={`${MIDIA}-${formato}-inicio.jpg`}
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
        {/* bordas fundem no preto: em cima (cabeçalho), embaixo (texto) e nas laterais do tablet */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black via-black/60 to-transparent lg:h-40" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%] bg-gradient-to-t from-black via-black/70 to-transparent lg:h-[30%]" />
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 hidden w-24 bg-gradient-to-r from-black to-transparent sm:block lg:w-[62%] lg:from-black lg:via-black/75" />
        <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 hidden w-24 bg-gradient-to-l from-black to-transparent sm:block lg:hidden" />

        {/* etiqueta da vez (uma por vez, ao menos 1,5 s) */}
        <div aria-live="off" className="pointer-events-none absolute left-1/2 top-[64%] -translate-x-1/2 lg:left-auto lg:right-[6%] lg:top-auto lg:bottom-[16%] lg:translate-x-0">
          <div className="relative">
            {TEMPOS.map((e) => (
              <Etiqueta key={e.id} texto={etiquetas[e.id]} tom={e.tom} visivel={tocando && atual === e.id} />
            ))}
            {/* reserva o espaço da etiqueta mais longa para centralizar */}
            <span aria-hidden className="invisible inline-flex items-center gap-2.5 whitespace-nowrap border px-3.5 py-2 font-[family-name:var(--sh-mono)] text-[0.8125rem] uppercase tracking-[0.14em] sm:text-[0.875rem]">
              <span className="h-2 w-2" />
              {etiquetas.avisos.length > etiquetas.cerca.length ? etiquetas.avisos : etiquetas.cerca}
            </span>
          </div>
        </div>
      </div>

      {/* texto: no celular entra por cima do fim do vídeo; no computador fica à esquerda */}
      <div className="relative z-10 -mt-24 pb-14 sm:-mt-28 lg:mt-0 lg:w-full lg:py-28">{children}</div>
    </section>
  );
}
