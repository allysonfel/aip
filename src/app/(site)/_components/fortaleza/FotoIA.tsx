"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/*
 * Peças das imagens reais com a detecção da IA feita em código por cima.
 * Caixas sempre em porcentagem da imagem inteira; se o quadro cortar a imagem
 * (object-cover), a caixa é recalculada para acompanhar o corte.
 */

export type Caixa = [number, number, number, number]; // esquerda, topo, largura, altura (%)

export function noRecorte(c: Caixa, aspImagem: number, aspQuadro: number): Caixa {
  if (Math.abs(aspImagem - aspQuadro) < 0.005) return c;
  if (aspImagem > aspQuadro) {
    const f = aspQuadro / aspImagem;
    const sobra = ((1 - f) / 2) * 100;
    return [(c[0] - sobra) / f, c[1], c[2] / f, c[3]];
  }
  const f = aspImagem / aspQuadro;
  const sobra = ((1 - f) / 2) * 100;
  return [c[0], (c[1] - sobra) / f, c[2], c[3] / f];
}

/** Dispara uma vez quando o elemento aparece na tela. */
export function useVisivel<T extends Element>(limite = 0.35) {
  const ref = useRef<T>(null);
  const [visivel, setVisivel] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") return setVisivel(true);
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setVisivel(true);
          io.disconnect();
        }
      },
      { threshold: limite },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [limite]);
  return [ref, visivel] as const;
}

const CANTO = "absolute border-[#5fd3ff]";

/** Quatro cantos em volta do corpo inteiro + etiqueta. Fecha com uma animação rápida quando `ativo`. */
export function Deteccao({ caixa, rotulo, ativo = true, acima, lado, mini = false, embaixo = false }: { caixa: Caixa; rotulo: string; ativo?: boolean; acima?: string; lado?: string[]; mini?: boolean; embaixo?: boolean }) {
  const [x, y, w, h] = caixa;
  const braco = mini ? "h-[5px] w-[5px]" : "h-[max(9px,1.6cqw)] w-[max(9px,1.6cqw)]";
  const linha = mini ? "border-[1px]" : "border-[1.5px]";
  const texto = mini ? "text-[6px] px-[3px] py-[1px] tracking-[0.08em]" : "px-[0.45em] py-[0.2em] text-[max(9px,1.35cqw)] tracking-[0.12em]";
  return (
    <div className={`pointer-events-none absolute ${ativo ? "f3-fecha" : "opacity-0"}`} style={{ left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }} aria-hidden>
      <span className={`${CANTO} ${braco} left-0 top-0 ${linha} !border-b-0 !border-r-0`} />
      <span className={`${CANTO} ${braco} right-0 top-0 ${linha} !border-b-0 !border-l-0`} />
      <span className={`${CANTO} ${braco} bottom-0 right-0 ${linha} !border-l-0 !border-t-0`} />
      <span className={`${CANTO} ${braco} bottom-0 left-0 ${linha} !border-r-0 !border-t-0`} />
      <div className={`f3-rotulo-ia absolute left-0 flex flex-col items-start ${embaixo ? "top-full" : "bottom-full"} ${mini ? (embaixo ? "mt-[2px]" : "mb-[2px]") + " gap-[1px]" : (embaixo ? "mt-[0.35em]" : "mb-[0.35em]") + " gap-[0.3em]"}`}>
        {acima && <span className={`whitespace-nowrap bg-black/70 font-[family-name:var(--sh-mono)] uppercase text-[#f5b544] ${texto}`}>{acima}</span>}
        <span className={`whitespace-nowrap bg-[#5fd3ff] font-[family-name:var(--sh-mono)] uppercase leading-none text-black ${texto}`}>{rotulo}</span>
      </div>
      {lado && (
        <div className="f3-rotulo-ia absolute left-full top-[18%] ml-[0.6em] flex flex-col items-start gap-[0.35em]">
          {lado.map((l) => (
            <span key={l} className="whitespace-nowrap border-l-2 border-[#5fd3ff] bg-black/65 px-[0.5em] py-[0.25em] text-[max(10px,1.45cqw)] leading-tight text-white/90">
              {l}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** Nome da câmera (esquerda) e horário (direita), com fundo escuro discreto. */
export function Hud({ camera, hora }: { camera?: string; hora: string }) {
  const chip = "bg-black/60 px-[0.55em] py-[0.3em] font-[family-name:var(--sh-mono)] text-[max(9px,1.35cqw)] uppercase leading-none tracking-[0.14em] text-white/90 backdrop-blur-[2px]";
  return (
    <div className="pointer-events-none absolute inset-x-[2.2%] top-[3%] flex items-start justify-between gap-3" aria-hidden>
      {camera ? (
        <span className={`${chip} flex items-center gap-[0.5em]`}>
          <span className="f3-pisca h-[0.5em] w-[0.5em] rounded-full bg-[#f5b544]" />
          {camera}
        </span>
      ) : (
        <span />
      )}
      <span className={chip}>{hora}</span>
    </div>
  );
}

/** Imagem num quadro de proporção fixa, com aproximação lenta. `camada` acompanha a imagem (detecção). */
export function Foto({ src, aspImagem, aspQuadro, alt = "", camada, children, aproxima = true, prioridade = false, tamanhos = "(min-width: 1024px) 600px, 100vw" }: { src: string; aspImagem: number; aspQuadro: number; alt?: string; camada?: ReactNode; children?: ReactNode; aproxima?: boolean; prioridade?: boolean; tamanhos?: string }) {
  const larga = aspImagem > 1.5 ? 1600 : 1280;
  return (
    <div className="relative w-full overflow-hidden bg-[#08090a] [container-type:inline-size]" style={{ aspectRatio: String(aspQuadro) }}>
      <div className={`absolute inset-0 ${aproxima ? "f3-aproxima" : ""}`}>
        <img
          src={`${src}.webp`}
          srcSet={`${src}-p.webp 800w, ${src}.webp ${larga}w`}
          sizes={tamanhos}
          alt={alt}
          loading={prioridade ? "eager" : "lazy"}
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
        {camada}
      </div>
      {children}
    </div>
  );
}

/* --- conteúdo plano encaixado numa tela inclinada (celular) --- */

type Pt = [number, number];

function matriz(w: number, h: number, q: [Pt, Pt, Pt, Pt]) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den;
  const k = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, c = x0;
  const d = y1 - y0 + g * y1, e = y3 - y0 + k * y3, f = y0;
  return `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${k / h},0,0,1,0,${c},${f},0,1)`;
}

/** Cantos em % do quadro: superior esquerdo, superior direito, inferior direito, inferior esquerdo. */
export function TelaInclinada({ cantos, largura, altura, children }: { cantos: [Pt, Pt, Pt, Pt]; largura: number; altura: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [tr, setTr] = useState<string | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => {
      const W = el.offsetWidth, H = el.offsetHeight; // tamanho sem a aproximação (transform)
      if (!W || !H) return;
      setTr(matriz(largura, altura, cantos.map(([x, y]) => [(x / 100) * W, (y / 100) * H]) as [Pt, Pt, Pt, Pt]));
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [cantos, largura, altura]);
  return (
    <div ref={ref} className="pointer-events-none absolute inset-0" aria-hidden>
      {tr && (
        <div className="absolute left-0 top-0 origin-top-left" style={{ width: largura, height: altura, transform: tr }}>
          {children}
        </div>
      )}
    </div>
  );
}
