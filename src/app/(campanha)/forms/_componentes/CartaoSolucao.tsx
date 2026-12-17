"use client";

import { useEffect, useRef, useState } from "react";
import { MiniVisual, type VisualId } from "../../../(site)/_components/MiniVisuais";
import { VisualNovoSvg, type VisualNovo } from "./VisuaisNovos";

/**
 * Card de solução da landing: mesmo visual dos cards de Soluções do site
 * (CartaoUso), sem o rodapé de exemplo. O mini-visual anima uma vez quando o
 * card entra na tela.
 */
export default function CartaoSolucao({ titulo, texto, visual, novo, destaque = false }: { titulo: string; texto: string; visual?: VisualId; novo?: VisualNovo; destaque?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [ativo, setAtivo] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setAtivo(true);
          obs.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  const desenho = novo ? <VisualNovoSvg id={novo} /> : visual ? <MiniVisual id={visual} ativo={ativo} /> : null;
  // Destaque: ocupa a linha inteira, com o desenho ao lado do texto (o card que fecha a lista).
  if (destaque) {
    return (
      <div ref={ref} className={`cartao-uso grid h-full items-center gap-5 rounded-2xl border border-[#5FD3FF]/40 bg-[#111214] p-5 transition-colors duration-300 hover:border-[#5FD3FF]/70 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] sm:gap-10 sm:p-8 ${ativo ? "ativo" : ""}`}>
        <div className="h-28 w-full sm:order-2 sm:h-40">{desenho}</div>
        <div>
          <h3 className="font-titulo text-[1.75rem] font-bold leading-[1.05] text-white sm:text-[2.25rem]">{titulo}</h3>
          <p className="mt-3 max-w-[30rem] text-[1rem] leading-snug text-white/70">{texto}</p>
        </div>
      </div>
    );
  }
  return (
    <div ref={ref} className={`cartao-uso flex h-full flex-col rounded-2xl border border-white/10 bg-[#111214] p-5 transition-colors duration-300 hover:border-[#5FD3FF]/60 sm:p-7 ${ativo ? "ativo" : ""}`}>
      <div className="h-24 w-full sm:h-32">{desenho}</div>
      <h3 className="mt-5 font-titulo text-[1.5rem] font-bold leading-[1.05] text-white sm:text-[1.625rem]">{titulo}</h3>
      <p className="mt-2 text-[0.95rem] leading-snug text-white/65">{texto}</p>
    </div>
  );
}
