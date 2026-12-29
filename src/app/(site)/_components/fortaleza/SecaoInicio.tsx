import type { CSSProperties, ReactNode } from "react";
import { Botao } from "../Base";
import Reveal from "../Reveal";
import CampoAbertura from "./CampoAbertura";
import QuandoPerto from "./QuandoPerto";
import "./fortaleza.css";

/*
 * Fortaleza 360 na página inicial: o produto principal, logo depois da
 * abertura. Texto de um lado e o campo de 360 graus do outro (no celular,
 * texto primeiro). A ilustração é SVG + CSS, sem JavaScript próprio; as
 * animações só começam quando a seção chega perto da tela.
 */

const C = "#5fd3ff";

function Icone({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 48 48" className="h-10 w-10 shrink-0" fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}

const ICONES = [
  // Vê: câmera
  <Icone key="ve">
    <path d="M8 16h24v14H8z" />
    <path d="M32 20l8-4v14l-8-4M16 30v8M11 38h10" />
    <g stroke={C} strokeOpacity="1">
      <circle cx="17" cy="23" r="3" />
    </g>
  </Icone>,
  // Entende: chip de inteligência artificial
  <Icone key="entende">
    <path d="M14 14h20v20H14zM19 8v6M29 8v6M19 34v6M29 34v6M8 19h6M8 29h6M34 19h6M34 29h6" />
    <g stroke={C} strokeOpacity="1">
      <path d="M20 20h8v8h-8z" />
    </g>
  </Icone>,
  // Avisa: celular com alerta
  <Icone key="avisa">
    <path d="M15 6h18v36H15zM21 37h6" />
    <g stroke={C} strokeOpacity="1">
      <path d="M24 13v7M24 24v.5" strokeWidth="1.8" />
      <circle cx="24" cy="18.5" r="7.5" strokeOpacity="0.5" />
    </g>
  </Icone>,
];

type Textos = { rotulo: string; titulo: string; texto: string; pontos: { titulo: string; texto: string }[]; publico: string; botao: string; alt: string };

export default function SecaoInicio({ t }: { t: Textos }) {
  return (
    <section className="relative isolate overflow-hidden border-t border-linha py-20 sm:py-24 lg:flex lg:min-h-[calc(var(--vh-fixo,1svh)*100)] lg:items-center">
      <div className="margem grid w-full items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
        <Reveal>
          <p className="f3-marca mb-6" style={{ "--f3-ciano": C } as CSSProperties}>
            {t.rotulo}
          </p>
          <h2 className="titulo-tela">{t.titulo}</h2>
          <p className="mt-6 max-w-[38rem] text-lg leading-relaxed text-white/80">{t.texto}</p>
          <ul className="mt-9 flex max-w-[38rem] flex-col gap-5">
            {t.pontos.map((p, i) => (
              <li key={p.titulo} className="flex items-center gap-4">
                {ICONES[i]}
                <p className="text-lg leading-snug text-white/75">
                  <strong className="font-semibold text-white">{p.titulo}:</strong> {p.texto}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-8 text-sm text-white/55">{t.publico}</p>
          <div className="mt-8">
            <Botao href="/fortaleza-360">{t.botao}</Botao>
          </div>
        </Reveal>
        <QuandoPerto className="relative mx-auto aspect-square w-full max-w-[24rem] sm:max-w-[30rem] lg:max-w-[38rem]">
          <CampoAbertura alt={t.alt} />
        </QuandoPerto>
      </div>
    </section>
  );
}
