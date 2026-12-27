"use client";

import { useEffect, useRef, useState } from "react";
import CenaLote, { VIEWBOX_LOTE } from "./iso/CenaLote";
import { LOTE, veem, type Pt } from "./iso/dados";
import { Defs } from "./iso/motor";

/*
 * Cerca digital em perspectiva isométrica. Conforme a página rola, a pessoa
 * vem da rua, passa pelo portão e segue até a porta do prédio. As câmeras que
 * a veem se destacam; o alerta dispara só quando ela cruza a cerca (o portão).
 * O progresso vem da rolagem. Antes de medir (ou sem JavaScript) a cena
 * aparece no fim, com o alerta.
 */

type Textos = { cerca: string; monitorando: string; pessoa: string; alerta: string; alertaTitulo: string; alertaLocal: string; rolar: string; legendaAntes: string; legendaDepois: string };

const CAMINHO = LOTE.caminho!;
const LINHA_Y = 32; // a cerca no portão

// Comprimento acumulado do caminho, para a pessoa andar em velocidade constante.
const TRECHOS = CAMINHO.slice(1).map((b, i) => Math.hypot(b[0] - CAMINHO[i][0], b[1] - CAMINHO[i][1]));
const TOTAL = TRECHOS.reduce((a, b) => a + b, 0);

function ponto(t: number): Pt {
  let resto = Math.min(Math.max(t, 0), 1) * TOTAL;
  for (let i = 0; i < TRECHOS.length; i++) {
    if (resto <= TRECHOS[i] || i === TRECHOS.length - 1) {
      const f = Math.min(resto / TRECHOS[i], 1);
      const [x1, y1] = CAMINHO[i];
      const [x2, y2] = CAMINHO[i + 1];
      return [x1 + (x2 - x1) * f, y1 + (y2 - y1) * f];
    }
    resto -= TRECHOS[i];
  }
  return CAMINHO[CAMINHO.length - 1];
}

export default function CercaDigital({ textos, alt }: { textos: Textos; alt: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(1);
  const [medido, setMedido] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let quadro = 0;
    const medir = () => {
      quadro = 0;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      const v = total > 0 ? -r.top / total : 1;
      setP(Math.min(Math.max(v, 0), 1));
      setMedido(true);
    };
    const pedir = () => {
      if (!quadro) quadro = requestAnimationFrame(medir);
    };
    medir();
    window.addEventListener("scroll", pedir, { passive: true });
    window.addEventListener("resize", pedir);
    return () => {
      window.removeEventListener("scroll", pedir);
      window.removeEventListener("resize", pedir);
      if (quadro) cancelAnimationFrame(quadro);
    };
  }, []);

  // A pessoa anda nos primeiros 80% da rolagem; o resto mostra o alerta parado.
  const t = Math.min(p / 0.8, 1);
  const pessoa = ponto(t);
  const dentro = pessoa[1] < LINHA_Y;
  const ativos = veem(LOTE.cameras, pessoa[0], pessoa[1]).map((c) => c.id);
  const camerasTxt = ativos.join(" · ");

  return (
    <div ref={ref} className="relative h-[170vh] lg:h-[230vh]">
      <div className="sticky top-[max(5.5rem,calc(50svh-min(36vw,15rem)-2rem))] lg:top-[max(6rem,calc(50vh-19rem))]">
        <div className="relative mx-auto w-full max-w-[44rem] overflow-hidden border border-white/10 bg-[#050607]">
          <svg viewBox={VIEWBOX_LOTE} role="img" aria-label={alt} className="block h-auto w-full">
            <Defs id="cerca" />
            <CenaLote id="cerca" camadas={{ cameras: true, cones: true, cerca: true }} pessoa={pessoa} pessoaRotulo={textos.pessoa} ativos={ativos} alerta={dentro} />
          </svg>

          {/* status das câmeras */}
          <p aria-hidden className="pointer-events-none absolute bottom-3 left-3 font-[family-name:var(--sh-mono)] text-[0.625rem] uppercase tracking-[0.14em] text-white/55 sm:bottom-4 sm:left-4">
            <span className={`mr-2 inline-block h-1.5 w-1.5 align-middle ${dentro ? "bg-[#f5b544]" : "bg-[#5fd3ff]"}`} />
            {textos.cerca} · {dentro ? textos.alerta : textos.monitorando}
            {camerasTxt && <span className="text-[#5fd3ff]"> · CAM {camerasTxt}</span>}
          </p>

          {/* alerta */}
          <div
            aria-live="polite"
            className={`f3-transicao absolute right-3 top-3 w-[min(15rem,58%)] border border-[#f5b544]/50 bg-[#0d0d0d]/95 p-3 transition-[opacity,transform] duration-500 sm:right-4 sm:top-4 sm:p-4 ${dentro ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-2 opacity-0"}`}
          >
            {dentro && (
              <>
                <p className="flex items-center gap-2 font-[family-name:var(--sh-mono)] text-[0.625rem] uppercase tracking-[0.16em] text-[#f5b544]">
                  <span aria-hidden className="f3-pisca h-1.5 w-1.5 rounded-full bg-[#f5b544]" />
                  {textos.alerta}
                </p>
                <p className="mt-1.5 text-sm font-medium leading-snug text-white sm:text-[0.9375rem]">{textos.alertaTitulo}</p>
                <p className="mt-1 font-[family-name:var(--sh-mono)] text-[0.625rem] tracking-[0.08em] text-white/60">{textos.alertaLocal}</p>
              </>
            )}
          </div>

          {/* dica de rolagem, só no começo */}
          <p aria-hidden className={`f3-transicao pointer-events-none absolute right-3 top-3 font-[family-name:var(--sh-mono)] text-[0.625rem] uppercase tracking-[0.18em] text-white/45 transition-opacity duration-500 sm:right-4 sm:top-4 ${medido && p < 0.06 ? "opacity-100" : "opacity-0"}`}>
            {textos.rolar} ↓
          </p>
        </div>
        <p aria-live="polite" className="mx-auto mt-5 max-w-[44rem] text-lg leading-snug text-white/80">
          <span className={`mr-2.5 inline-block h-2 w-2 align-middle ${dentro ? "bg-[#f5b544]" : "bg-[#5fd3ff]"}`} aria-hidden />
          {dentro ? textos.legendaDepois : textos.legendaAntes}
        </p>
      </div>
    </div>
  );
}
