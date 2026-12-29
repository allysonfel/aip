"use client";

import { useEffect, useRef, useState } from "react";
import { CERCAS } from "./cercasAmbientes";

/*
 * Foto do ambiente com a cerca azul "viva". Nada é desenhado por cima da foto:
 * todas as luzes passam por máscaras tiradas da própria imagem —
 *  - "-linha": só os pixels da linha azul (piscina, quadra, ônibus e tanques ficam fora);
 *  - "-halo": a mesma linha desfocada, para o reflexo no chão.
 * Onde a linha some atrás de um prédio ou árvore, a máscara não tem pixels e a luz
 * some junto, reaparecendo do outro lado.
 * Sequência: a linha acende percorrendo o contorno (2 s); depois um ponto de luz
 * dá uma volta a cada 6 s com rastro; a linha respira; uma varredura leve cruza a
 * área por dentro a cada volta; os pontos das câmeras piscam um de cada vez.
 * Só anima enquanto está na tela. Com "reduzir movimento", a foto fica parada com a linha acesa.
 */

const M = "/site/media/fortaleza-360-ambiente-";
const V = "?v=3";
const VOLTA = 6; // segundos por volta
const ACENDE = 2;
const CABECA = 6; // comprimento do ponto (em milésimos do caminho)
const RASTRO: [number, number, number][] = [
  // [comprimento, opacidade, largura]
  [130, 0.14, 26],
  [70, 0.28, 24],
  [32, 0.5, 22],
];

export default function CenaCerca({ id, alt, ordem }: { id: string; alt: string; ordem: number }) {
  const c = CERCAS[id];
  const ref = useRef<HTMLDivElement>(null);
  const [armado, setArmado] = useState(false);
  const [ativo, setAtivo] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setArmado(true);
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setAtivo(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const mascara = (t: string) => {
    const u = `url(${M}${id}-${t}.webp${V})`;
    return { WebkitMaskImage: u, maskImage: u, WebkitMaskSize: "100% 100%", maskSize: "100% 100%", WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat" } as React.CSSProperties;
  };
  const caminhos = [c.caminho, ...c.ramos];
  const periodoCam = Math.max(c.cameras.length, 4) * 1.5;

  return (
    <div ref={ref} className="relative aspect-[4/3] w-full overflow-hidden bg-black" data-cerca={armado ? (ativo ? "ativo" : "pausa") : undefined}>
      <div className="f3-amb-zoom absolute inset-0" style={{ transformOrigin: c.origem, ["--f3-zoom" as string]: String(c.zoom) }}>
        <img
          src={`${M}${id}.webp${V}`}
          srcSet={`${M}${id}-p.webp${V} 800w, ${M}${id}.webp${V} 1600w`}
          sizes="(min-width: 1024px) 60vw, 100vw"
          alt={alt}
          width={1600}
          height={1200}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-contain"
        />

        {/* reflexo azul no chão, respirando */}
        <img src={`${M}${id}-halo.webp${V}`} alt="" aria-hidden width={800} height={600} loading="lazy" decoding="async" className="f3-cerca-halo absolute inset-0 h-full w-full" style={{ animationDelay: `${ordem * -1.3}s` }} />

        {armado && (
          <>
            {/* linha "apagada" que se acende percorrendo o contorno */}
            <div aria-hidden className="absolute inset-0" style={mascara("linha")}>
              <svg viewBox="0 0 1600 1200" className="h-full w-full" preserveAspectRatio="none">
                {caminhos.map((d, i) => (
                  <path key={i} d={d} pathLength={1000} className="f3-cerca-capa" fill="none" stroke="#071016" strokeOpacity={0.86} strokeWidth={34} strokeLinejoin="round" strokeLinecap="round" />
                ))}
              </svg>
            </div>

            {/* linha respirando + ponto de luz com rastro (só onde há linha) */}
            <div aria-hidden className="absolute inset-0 mix-blend-screen" style={mascara("linha")}>
              <svg viewBox="0 0 1600 1200" className="h-full w-full" preserveAspectRatio="none">
                <rect width="1600" height="1200" fill="#bfefff" className="f3-cerca-respira" />
                {RASTRO.map(([d, o, w]) => (
                  <path key={d} d={c.caminho} pathLength={1000} fill="none" stroke="#5fd3ff" strokeOpacity={o} strokeWidth={w} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={`${d} ${1000 - d}`} className="f3-cerca-ponto" style={{ animationDelay: `${ACENDE + (d - CABECA) * (VOLTA / 1000)}s` }} />
                ))}
                <path d={c.caminho} pathLength={1000} fill="none" stroke="#f2fcff" strokeWidth={22} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={`${CABECA} ${1000 - CABECA}`} className="f3-cerca-ponto" style={{ animationDelay: `${ACENDE}s` }} />
              </svg>
            </div>

            {/* brilho do ponto refletido no chão em volta */}
            <div aria-hidden className="absolute inset-0 mix-blend-screen" style={mascara("halo")}>
              <svg viewBox="0 0 1600 1200" className="h-full w-full" preserveAspectRatio="none">
                {[[110, 0.07, 56], [80, 0.1, 46], [50, 0.14, 36]].map(([w, o, d]) => (
                  <path key={w} d={c.caminho} pathLength={1000} fill="none" stroke="#5fd3ff" strokeOpacity={o} strokeWidth={w} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={`${d} ${1000 - d}`} className="f3-cerca-ponto" style={{ animationDelay: `${ACENDE + (d / 2 + 3) * (VOLTA / 1000)}s` }} />
                ))}
              </svg>
            </div>

            {/* varredura leve por dentro da área, uma vez por volta */}
            <svg aria-hidden viewBox="0 0 1600 1200" className="absolute inset-0 h-full w-full mix-blend-screen" preserveAspectRatio="none">
              <defs>
                <clipPath id={`f3-area-${id}`}>
                  <path d={c.caminho} />
                </clipPath>
                <linearGradient id={`f3-varre-${id}`} x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0" stopColor="#5fd3ff" stopOpacity="0" />
                  <stop offset="0.5" stopColor="#5fd3ff" stopOpacity="0.16" />
                  <stop offset="1" stopColor="#5fd3ff" stopOpacity="0" />
                </linearGradient>
              </defs>
              <g clipPath={`url(#f3-area-${id})`}>
                <g className="f3-cerca-varre" style={{ animationDelay: `${ACENDE}s` }}>
                  <rect x="-520" y="0" width="520" height="1200" fill={`url(#f3-varre-${id})`} />
                </g>
              </g>
            </svg>

            {/* câmeras dos postes, uma de cada vez */}
            <svg aria-hidden viewBox="0 0 1600 1200" className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
              {c.cameras.map(([x, y], i) => (
                <g key={i} className="f3-cerca-cam" style={{ animationDuration: `${periodoCam}s`, animationDelay: `${ACENDE + i * 1.5}s` }}>
                  <circle cx={x} cy={y} r={13} fill="#5fd3ff" fillOpacity={0.22} />
                  <circle cx={x} cy={y} r={4.5} fill="#bff0ff" />
                </g>
              ))}
            </svg>
          </>
        )}
      </div>
    </div>
  );
}
