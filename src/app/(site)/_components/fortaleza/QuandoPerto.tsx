"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/*
 * Mantém as animações em CSS de dentro paradas (.f3-espera) até o bloco
 * chegar perto da tela. Com "reduzir movimento", o fortaleza.css já mostra a
 * ilustração pronta e parada.
 */
export default function QuandoPerto({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [perto, setPerto] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setPerto(true);
        obs.disconnect();
      },
      { rootMargin: "0px 0px 120px 0px" },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div ref={ref} className={`${perto ? "" : "f3-espera"} ${className}`}>
      {children}
    </div>
  );
}
