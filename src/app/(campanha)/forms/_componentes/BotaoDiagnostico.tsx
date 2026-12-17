"use client";

import type { ReactNode } from "react";

/** Rola suavemente até o formulário e põe o foco no primeiro campo (ou na mensagem de sucesso). */
export function irParaFormulario() {
  const alvo = document.getElementById("diagnostico");
  if (!alvo) return;
  const reduzido = matchMedia("(prefers-reduced-motion: reduce)").matches;
  alvo.scrollIntoView({ behavior: reduzido ? "auto" : "smooth", block: "center" });
  const focar = () => {
    const campo = document.getElementById("lead-nome") ?? document.getElementById("lead-sucesso");
    campo?.focus({ preventScroll: true });
  };
  if (reduzido) return focar();
  // Foca quando a rolagem termina (scrollend) ou, no pior caso, depois de 900 ms.
  let feito = false;
  const uma = () => {
    if (feito) return;
    feito = true;
    focar();
  };
  addEventListener("scrollend", uma, { once: true });
  setTimeout(uma, 900);
}

export default function BotaoDiagnostico({ children = "Quero meu diagnóstico gratuito", className = "" }: { children?: ReactNode; className?: string }) {
  return (
    <a
      href="#diagnostico"
      className={`botao-cta ${className}`}
      onClick={(e) => {
        e.preventDefault();
        irParaFormulario();
      }}
    >
      {children}
      <span aria-hidden className="botao-seta">
        <svg viewBox="0 0 18 12" className="h-3 w-[1.125rem]" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M1 6h15M11.5 1.5 16 6l-4.5 4.5" />
        </svg>
      </span>
    </a>
  );
}
