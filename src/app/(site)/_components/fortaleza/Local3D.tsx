"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

/*
 * Abertura do Fortaleza 360: primeiro a imagem parada da cena (anel já
 * fechado), depois, com a página carregada e o navegador livre, a cena 3D
 * (three.js, importada sob demanda) assume e conta a história em loop.
 *
 * Fica só a imagem parada para quem prefere menos movimento, com economia de
 * dados ligada, em aparelhos modestos (poucos núcleos ou pouca memória) e se
 * o WebGL não estiver disponível. A animação pausa fora da tela.
 */

type Textos = { alt: string; alerta: string; aviso: string };

function podeAnimar() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return false;
  if ((nav.hardwareConcurrency ?? 8) < 6) return false;
  if ((nav.deviceMemory ?? 8) < 4) return false;
  try {
    const c = document.createElement("canvas");
    if (!c.getContext("webgl2")) return false;
  } catch {
    return false;
  }
  return true;
}

export default function Local3D({ poster, t }: { poster: string; t: Textos }) {
  const caixa = useRef<HTMLDivElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const celular = useRef<HTMLDivElement>(null);
  const [viva, setViva] = useState(false);

  useEffect(() => {
    const el = caixa.current;
    const cv = tela.current;
    if (!el || !cv || !podeAnimar()) return;
    let cancelado = false;
    let quadro = 0;
    let parar: (() => void) | null = null;

    const inicia = async () => {
      const { criaCena, T_PROTEGIDO } = await import("./local3d/cena");
      if (cancelado) return;
      let cena: ReturnType<typeof criaCena>;
      try {
        cena = criaCena(cv, { enquadramento: "abertura" });
      } catch {
        return;
      }
      const ajusta = () => {
        const r = el.getBoundingClientRect();
        cena.redimensiona(Math.max(1, Math.round(r.width)), Math.max(1, Math.round(r.height)));
      };
      ajusta();
      const ro = new ResizeObserver(ajusta);
      ro.observe(el);

      // começa no quadro da imagem parada (anel fechado) e segue a história
      let tempo = T_PROTEGIDO;
      let ultimo = performance.now();
      let visivel = true;
      let primeiro = true;
      const io = new IntersectionObserver(([e]) => {
        visivel = e.isIntersecting;
        if (visivel) {
          ultimo = performance.now();
          quadro = requestAnimationFrame(passo);
        }
      });
      io.observe(el);

      function passo(agora: number) {
        if (!visivel || document.hidden) return;
        tempo += Math.min(0.05, (agora - ultimo) / 1000);
        ultimo = agora;
        const e = cena.desenha(tempo, tempo);
        if (celular.current) {
          celular.current.style.opacity = String(e.celular);
          celular.current.style.transform = `translateY(${(1 - e.celular) * 14}px)`;
        }
        if (primeiro) {
          primeiro = false;
          setViva(true);
        }
        quadro = requestAnimationFrame(passo);
      }
      const volta = () => {
        if (!document.hidden && visivel) {
          ultimo = performance.now();
          cancelAnimationFrame(quadro);
          quadro = requestAnimationFrame(passo);
        }
      };
      document.addEventListener("visibilitychange", volta);
      parar = () => {
        cancelAnimationFrame(quadro);
        io.disconnect();
        ro.disconnect();
        document.removeEventListener("visibilitychange", volta);
        cena.destroi();
      };
    };

    // espera a página carregar e o navegador ficar livre
    const ocioso = (fn: () => void) => {
      const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
      if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 2500 });
      else setTimeout(fn, 600);
    };
    const aposCarregar = () => ocioso(() => void inicia());
    if (document.readyState === "complete") aposCarregar();
    else window.addEventListener("load", aposCarregar, { once: true });

    return () => {
      cancelado = true;
      window.removeEventListener("load", aposCarregar);
      parar?.();
    };
  }, []);

  return (
    <div ref={caixa} className="relative h-full w-full overflow-hidden">
      <Image src={poster} alt={t.alt} fill priority sizes="(min-width: 1024px) 50vw, 100vw" quality={85} className="object-cover" />
      <canvas ref={tela} aria-hidden className={`absolute inset-0 h-full w-full transition-opacity duration-700 ${viva ? "opacity-100" : "opacity-0"}`} />
      {/* celular com o aviso (aparece quando a pessoa cruza o anel) */}
      <div ref={celular} aria-hidden className="pointer-events-none absolute bottom-[6%] right-[5%] w-[34%] max-w-[13rem] opacity-0" style={{ opacity: 0 }}>
        <div className="rounded-[1.4rem] border border-white/25 bg-[#0b0d10] p-[6%] shadow-[0_20px_50px_rgb(0_0_0/0.7)]">
          <div className="mx-auto mb-[8%] h-[0.3rem] w-[30%] rounded-full bg-white/15" />
          <div className="rounded-[0.8rem] border border-[#ffb03a]/50 bg-[#1a1408] p-[8%]">
            <p className="flex items-center gap-1.5 font-[family-name:var(--sh-mono)] text-[clamp(0.55rem,1.6vw,0.7rem)] uppercase tracking-[0.14em] text-[#ffb03a]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#ffb03a]" />
              {t.alerta}
            </p>
            <p className="mt-1.5 text-[clamp(0.75rem,2.2vw,0.95rem)] font-medium leading-snug text-white">{t.aviso}</p>
          </div>
          <div className="mt-[8%] space-y-1.5">
            <div className="h-1.5 w-[80%] rounded-full bg-white/10" />
            <div className="h-1.5 w-[55%] rounded-full bg-white/10" />
          </div>
        </div>
      </div>
    </div>
  );
}
