"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";

/*
 * Quatro abas (Urbana, Empresarial, Rural e Residencial), cada uma com texto e
 * ilustração própria em linha fina, com a cerca digital em ciano.
 * Abas acessíveis: setas esquerda/direita, Home e End.
 */

const C = "#5fd3ff";
const L = "rgb(255 255 255 / 0.5)";
const S = "rgb(255 255 255 / 0.18)";
const F = "#101215";

type Aba = { nome: string; publico: string; texto: string; itens: string[]; alt: string };

function Ponto({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r="7" fill="#08090a" stroke={C} strokeWidth="1" />
      <circle cx={x} cy={y} r="2.4" fill={C} />
    </g>
  );
}

function Moldura({ alt, children }: { alt: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 480 340" role="img" aria-label={alt} className="block h-auto w-full">
      <rect width="480" height="340" fill="#08090a" />
      <g stroke="#fff" strokeOpacity="0.035">
        {Array.from({ length: 20 }, (_, i) => (
          <path key={i} d={`M${i * 24} 0V340`} />
        ))}
        {Array.from({ length: 15 }, (_, i) => (
          <path key={i} d={`M0 ${i * 24}H480`} />
        ))}
      </g>
      {children}
    </svg>
  );
}

function Urbana({ alt }: { alt: string }) {
  const quadras: [number, number, number, number][] = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) quadras.push([96 + i * 50, 70 + j * 52, 40, 42]);
  return (
    <Moldura alt={alt}>
      {/* estradas de entrada */}
      <path d="M0 170H96M384 170H480M240 0V70M240 278V340" stroke={S} strokeWidth="10" />
      {quadras.map(([x, y, w, h], i) => (
        <rect key={i} x={x} y={y} width={w} height={h} fill={F} stroke={S} />
      ))}
      {/* centro e praça */}
      <rect x="196" y="122" width="90" height="94" fill="none" stroke={L} />
      <circle cx="241" cy="169" r="14" fill="#0d1210" stroke={C} strokeOpacity="0.6" />
      {/* prédios públicos */}
      <rect x="146" y="226" width="40" height="42" fill="none" stroke={L} />
      <rect x="346" y="70" width="40" height="42" fill="none" stroke={L} />
      {/* cerco digital em volta da cidade */}
      <rect x="80" y="56" width="320" height="230" fill={C} fillOpacity="0.03" stroke={C} strokeDasharray="7 5" />
      {/* pontos nas entradas */}
      <Ponto x={80} y={170} />
      <Ponto x={400} y={170} />
      <Ponto x={240} y={56} />
      <Ponto x={240} y={286} />
      <Ponto x={241} y={169} />
    </Moldura>
  );
}

function Empresarial({ alt }: { alt: string }) {
  return (
    <Moldura alt={alt}>
      {/* estacionamento */}
      <g stroke={S}>
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M${70 + i * 28} 268v40`} />
        ))}
      </g>
      {/* prédio principal */}
      <rect x="70" y="60" width="270" height="170" fill={F} stroke={L} />
      <path d="M70 120H340M160 60V230M250 60V230" stroke={S} />
      {/* área restrita (estoque) */}
      <rect x="250" y="120" width="90" height="110" fill={C} fillOpacity="0.06" stroke={C} />
      <g stroke={C} strokeOpacity="0.25">
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} d={`M${250 + i * 14} 230L${250 + i * 14 + 40} 120`} />
        ))}
      </g>
      <path d="M289 166h12v10h-12zM291 166v-4a4 4 0 0 1 8 0v4" fill="#08090a" stroke={C} />
      {/* doca e fumaça detectada */}
      <rect x="356" y="90" width="70" height="90" fill={F} stroke={L} />
      <path d="M380 76c4-6 10-4 12-10M396 80c4-6 10-4 12-10" stroke="#fff" strokeOpacity="0.45" />
      <path d="M372 64h44v24h-44z" fill="none" stroke={C} strokeWidth="1.2" />
      {/* perímetro */}
      <rect x="50" y="40" width="396" height="282" fill="none" stroke={C} strokeDasharray="7 5" />
      <Ponto x={50} y={40} />
      <Ponto x={446} y={40} />
      <Ponto x={446} y={322} />
      <Ponto x={50} y={322} />
    </Moldura>
  );
}

function Rural({ alt }: { alt: string }) {
  return (
    <Moldura alt={alt}>
      {/* plantação */}
      <g stroke="#fff" strokeOpacity="0.1">
        {Array.from({ length: 13 }, (_, i) => (
          <path key={i} d={`M${60 + i * 14} 60L${44 + i * 14} 200`} />
        ))}
      </g>
      {/* estrada de terra até a porteira */}
      <path d="M480 300C420 300 380 282 340 270" stroke={S} strokeWidth="10" fill="none" />
      {/* sede e galpões */}
      <rect x="290" y="120" width="70" height="50" fill={F} stroke={L} />
      <path d="M290 120l35-20 35 20" fill="none" stroke={L} />
      <rect x="372" y="110" width="60" height="34" fill={F} stroke={L} />
      <rect x="372" y="156" width="60" height="34" fill={F} stroke={L} />
      {/* árvores */}
      {[[250, 240], [270, 262], [110, 250], [140, 280]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="10" fill="#0d1210" stroke={S} />
      ))}
      {/* grande perímetro, irregular */}
      <path d="M30 40L300 28L452 70L456 250L340 270L200 312L36 300Z" fill={C} fillOpacity="0.025" stroke={C} strokeDasharray="7 5" />
      {/* porteira */}
      <path d="M332 262l16 16M336 276l12-14" stroke="#fff" strokeOpacity="0.7" strokeWidth="1.2" />
      <Ponto x={340} y={270} />
      <Ponto x={30} y={40} />
      <Ponto x={452} y={70} />
      <Ponto x={36} y={300} />
      <Ponto x={325} y={145} />
    </Moldura>
  );
}

function Residencial({ alt }: { alt: string }) {
  return (
    <Moldura alt={alt}>
      {/* torres */}
      {[[80, 60], [180, 60]].map(([x, y], i) => (
        <g key={i}>
          <rect x={x} y={y} width="74" height="110" fill={F} stroke={L} />
          {Array.from({ length: 4 }, (_, k) => (
            <path key={k} d={`M${x} ${y + 22 + k * 22}h74`} stroke={S} />
          ))}
        </g>
      ))}
      {/* piscina e área comum */}
      <rect x="290" y="70" width="110" height="60" fill={C} fillOpacity="0.08" stroke={C} strokeOpacity="0.7" />
      <path d="M300 100c10-6 20 6 30 0s20 6 30 0 20 6 30 0" stroke={C} strokeOpacity="0.45" fill="none" />
      <rect x="290" y="150" width="110" height="60" fill="none" stroke={L} />
      {[[310, 180], [345, 180], [380, 180]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="8" fill="#0d1210" stroke={S} />
      ))}
      {/* garagem */}
      <g stroke={S}>
        {Array.from({ length: 6 }, (_, i) => (
          <path key={i} d={`M${80 + i * 30} 210v40`} />
        ))}
      </g>
      {/* muro e portaria */}
      <path d="M40 30H440V310H262M218 310H40Z" fill="none" stroke={C} strokeDasharray="7 5" />
      <rect x="218" y="284" width="44" height="26" fill={F} stroke={L} />
      <Ponto x={240} y={284} />
      <Ponto x={40} y={30} />
      <Ponto x={440} y={30} />
      <Ponto x={440} y={310} />
      <Ponto x={40} y={310} />
      <Ponto x={345} y={70} />
    </Moldura>
  );
}

const VISUAIS = [Urbana, Empresarial, Rural, Residencial];

export default function Ambientes({ abas, rotulo }: { abas: Aba[]; rotulo: string }) {
  const [ativa, setAtiva] = useState(0);
  const botoes = useRef<(HTMLButtonElement | null)[]>([]);

  const tecla = (e: KeyboardEvent) => {
    let prox = -1;
    if (e.key === "ArrowRight") prox = (ativa + 1) % abas.length;
    else if (e.key === "ArrowLeft") prox = (ativa - 1 + abas.length) % abas.length;
    else if (e.key === "Home") prox = 0;
    else if (e.key === "End") prox = abas.length - 1;
    if (prox < 0) return;
    e.preventDefault();
    setAtiva(prox);
    botoes.current[prox]?.focus();
  };

  const a = abas[ativa];
  const Visual = VISUAIS[ativa];

  return (
    <div>
      <div role="tablist" aria-label={rotulo} onKeyDown={tecla} className="grid grid-cols-2 border-b border-linha sm:flex">
        {abas.map((aba, i) => (
          <button
            key={aba.nome}
            ref={(el) => {
              botoes.current[i] = el;
            }}
            role="tab"
            id={`aba-${i}`}
            aria-selected={i === ativa}
            aria-controls={`painel-aba-${i}`}
            tabIndex={i === ativa ? 0 : -1}
            onClick={() => setAtiva(i)}
            className={`relative shrink-0 px-3 py-4 text-left font-[family-name:var(--sh-mono)] text-[0.75rem] uppercase tracking-[0.16em] transition-colors sm:px-6 sm:text-center ${i === ativa ? "text-white" : "text-white/50 hover:text-white/80"}`}
          >
            {aba.nome}
            <span aria-hidden className={`absolute inset-x-0 -bottom-px h-px transition-colors ${i === ativa ? "bg-[#5fd3ff]" : "bg-transparent"}`} />
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`painel-aba-${ativa}`} aria-labelledby={`aba-${ativa}`} tabIndex={0} className="outline-none">
        <div key={ativa} className="f3-troca grid items-center gap-10 pt-10 lg:grid-cols-[1fr_1.15fr] lg:gap-16 lg:pt-14">
          <div>
            <p className="font-[family-name:var(--sh-mono)] text-[0.75rem] uppercase tracking-[0.14em] text-white/50">{a.publico}</p>
            <p className="mt-4 text-3xl font-light leading-tight tracking-[-0.03em] sm:text-4xl">{a.texto}</p>
            <ul className="mt-8 border-t border-linha">
              {a.itens.map((item) => (
                <li key={item} className="flex items-center gap-3 border-b border-linha py-3.5 text-white/85">
                  <span aria-hidden className="h-1.5 w-1.5 shrink-0 bg-[#5fd3ff]" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="border border-white/10">
            <Visual alt={a.alt} />
          </div>
        </div>
      </div>
    </div>
  );
}
