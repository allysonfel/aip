"use client";

import { useEffect, useRef } from "react";

/**
 * Vídeo leve, sem som, com capa. Só toca quando está na tela (e nunca
 * com "reduzir movimento"); `adiado` não baixa nada antes de aparecer.
 */
export default function VideoIA({
  fontes,
  capa,
  capaCelular,
  rotulo,
  adiado = false,
  className = "",
}: {
  fontes: { src: string; media?: string }[];
  capa: string;
  /** Capa menor para telas até 767 px. */
  capaCelular?: string;
  rotulo: string;
  adiado?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (capaCelular && matchMedia("(max-width: 767px)").matches) v.poster = capaCelular;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      v.pause();
      return;
    }
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: 0.25 },
    );
    obs.observe(v);
    return () => obs.disconnect();
  }, [capaCelular]);
  return (
    <video ref={ref} className={className} poster={capa} muted loop playsInline autoPlay={!adiado} preload={adiado ? "none" : "metadata"} aria-label={rotulo}>
      {fontes.map((f) => (
        <source key={f.src} src={f.src} media={f.media} type="video/mp4" />
      ))}
    </video>
  );
}
