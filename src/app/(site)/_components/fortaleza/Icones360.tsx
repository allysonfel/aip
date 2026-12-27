import type { ReactNode } from "react";

/*
 * Ícones de linha da página Fortaleza 360, no padrão dos visuais do site:
 * traço branco fino e um detalhe ciano (.f3-icone-detalhe cresce no hover).
 */

const C = "#5fd3ff";

function Base({ children, className = "h-12 w-12" }: { children: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}

const Detalhe = ({ children }: { children: ReactNode }) => (
  <g className="f3-icone-detalhe" stroke={C} strokeOpacity="1">
    {children}
  </g>
);

/** Ícones dos recursos, na mesma ordem do dicionário (fortaleza.identifica.itens). */
export const ICONES_RECURSOS: ReactNode[] = [
  // Cerca digital
  <Base key="cerca">
    <path d="M8 10h32v28H8z" strokeDasharray="3 3" />
    <circle cx="24" cy="24" r="2.2" />
    <Detalhe>
      <path d="M8 31h32" strokeWidth="1.6" />
      <circle cx="17" cy="35" r="2.4" fill={C} />
    </Detalhe>
  </Base>,
  // Leitura de placas
  <Base key="placas">
    <path d="M9 30v-7l4-8h22l4 8v7a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2Z" />
    <path d="M9 23h30M12 36v-4M36 36v-4" />
    <Detalhe>
      <rect x="17" y="25" width="14" height="5" fill={C} fillOpacity="0.15" />
    </Detalhe>
  </Base>,
  // Lista de restrição
  <Base key="lista">
    <path d="M11 8h22l4 4v28H11z" />
    <path d="M16 17h14M16 23h14M16 29h8" />
    <Detalhe>
      <circle cx="33" cy="34" r="6" fill="#111214" />
      <path d="M30.5 34l2 2 3.5-4" />
    </Detalhe>
  </Base>,
  // Busca visual
  <Base key="busca">
    <circle cx="16" cy="14" r="3.5" />
    <path d="M10 33v-9a6 6 0 0 1 12 0v9" />
    <Detalhe>
      <circle cx="30" cy="27" r="8" />
      <path d="M36 33l5 5" strokeWidth="1.8" />
    </Detalhe>
  </Base>,
  // Fumaça e fogo
  <Base key="fogo">
    <path d="M14 14c2-3 6-3 7-6M24 12c2-3 6-3 7-6" strokeOpacity="0.5" />
    <Detalhe>
      <path d="M24 40c-6 0-10-4-10-9 0-4 3-7 5-9 0 3 2 5 4 5-1-5 2-9 6-11-1 4 1 6 3 9 1 2 2 4 2 6 0 5-4 9-10 9Z" />
    </Detalhe>
  </Base>,
  // Pessoa caída
  <Base key="caida">
    <path d="M6 38h36" strokeOpacity="0.5" />
    <circle cx="12" cy="32" r="3" />
    <path d="M16 33h16l5-4" />
    <Detalhe>
      <path d="M33 10v8" strokeWidth="1.8" />
      <circle cx="33" cy="22.5" r="1" fill={C} />
    </Detalhe>
  </Base>,
  // Briga e aglomeração
  <Base key="aglomeracao">
    <circle cx="17" cy="20" r="3" />
    <circle cx="31" cy="20" r="3" />
    <circle cx="24" cy="15" r="3" />
    <path d="M12 32a5 5 0 0 1 10 0M26 32a5 5 0 0 1 10 0M19 27a5 5 0 0 1 10 0" />
    <Detalhe>
      <circle cx="24" cy="24" r="17" strokeDasharray="2 4" />
    </Detalhe>
  </Base>,
  // Câmera offline
  <Base key="offline">
    <path d="M8 17h22v14H8zM30 21l9-4v14l-9-4" />
    <Detalhe>
      <path d="M7 38L41 10" strokeWidth="1.6" />
    </Detalhe>
  </Base>,
  // Permanência suspeita
  <Base key="permanencia">
    <path d="M6 38h36M8 38V16h12v22" strokeOpacity="0.6" />
    <path d="M8 22h12M8 28h12" strokeOpacity="0.35" />
    <circle cx="28" cy="20" r="3" />
    <path d="M24 38V29a4 4 0 0 1 8 0v9" />
    <Detalhe>
      <circle cx="37" cy="12" r="5.5" fill="#111214" />
      <path d="M37 9.5V12l1.8 1.5" />
    </Detalhe>
  </Base>,
  // Controle de EPI
  <Base key="epi">
    <path d="M10 30a14 14 0 0 1 28 0" />
    <path d="M7 30h34v4H7zM24 16v6" />
    <Detalhe>
      <circle cx="36" cy="14" r="5.5" fill="#111214" />
      <path d="M33.8 14l1.6 1.6 3-3.2" />
    </Detalhe>
  </Base>,
  // Mapas de calor e rotas
  <Base key="calor">
    <path d="M6 36c8-2 10-12 18-14s12-8 18-12" strokeDasharray="2 3" />
    <Detalhe>
      <circle cx="24" cy="22" r="3" fill={C} fillOpacity="0.5" />
      <circle cx="24" cy="22" r="7" strokeOpacity="0.6" />
      <circle cx="24" cy="22" r="11.5" strokeOpacity="0.3" />
    </Detalhe>
  </Base>,
];

/** Ícones das três situações do problema. */
export const ICONES_PROBLEMA: ReactNode[] = [
  // muitas telas, ninguém olhando
  <Base key="telas" className="h-14 w-14">
    <path d="M6 8h16v11H6zM26 8h16v11H26zM6 23h16v11H6zM26 23h16v11H26z" />
    <path d="M18 41h12" strokeOpacity="0.5" />
    <Detalhe>
      <circle cx="14" cy="13.5" r="1.4" fill={C} />
      <circle cx="34" cy="28.5" r="1.4" fill={C} />
    </Detalhe>
  </Base>,
  // gravação vista depois
  <Base key="depois" className="h-14 w-14">
    <path d="M8 10h32v22H8zM20 40h8M24 32v8" />
    <path d="M21 16v10l8-5z" />
    <Detalhe>
      <circle cx="38" cy="10" r="6" fill="#111214" />
      <path d="M38 7.5V10l-2 1.5" />
    </Detalhe>
  </Base>,
  // informação demora a chegar
  <Base key="demora" className="h-14 w-14">
    <path d="M6 14h18v12H13l-4 4v-4H6z" />
    <path d="M42 34H28V22h14z" strokeOpacity="0.5" />
    <Detalhe>
      <path d="M24 20c6 0 8 4 8 6" strokeDasharray="2 3" />
      <circle cx="33" cy="28" r="1.2" fill={C} />
    </Detalhe>
  </Base>,
];

/** Ícones das partes do sistema (círculo 360). */
export const ICONES_PARTES: ReactNode[] = [
  // Projeto
  <Base key="projeto" className="h-9 w-9">
    <path d="M8 10l10-3 12 4 10-3v30l-10 3-12-4-10 3z" />
    <path d="M18 7v30M30 11v30" strokeOpacity="0.4" />
    <Detalhe>
      <circle cx="24" cy="22" r="3" />
    </Detalhe>
  </Base>,
  // Estrutura
  <Base key="estrutura" className="h-9 w-9">
    <path d="M10 14h20v10H10zM30 17l8-3v10l-8-3M20 24v14M14 38h12" />
    <Detalhe>
      <circle cx="16" cy="19" r="1.6" fill={C} />
    </Detalhe>
  </Base>,
  // Inteligência artificial
  <Base key="ia" className="h-9 w-9">
    <path d="M14 14h20v20H14zM19 8v6M29 8v6M19 34v6M29 34v6M8 19h6M8 29h6M34 19h6M34 29h6" />
    <Detalhe>
      <path d="M20 20h8v8h-8z" />
    </Detalhe>
  </Base>,
  // Painel
  <Base key="painel" className="h-9 w-9">
    <path d="M6 10h36v24H6zM18 40h12M24 34v6" />
    <Detalhe>
      <path d="M11 28l7-7 5 4 9-9" />
    </Detalhe>
  </Base>,
  // Alertas
  <Base key="alertas" className="h-9 w-9">
    <path d="M15 6h18v36H15zM21 37h6" />
    <Detalhe>
      <path d="M19 15h10v8H19z" />
    </Detalhe>
  </Base>,
  // Relatórios
  <Base key="relatorios" className="h-9 w-9">
    <path d="M10 6h20l8 8v28H10z" />
    <Detalhe>
      <path d="M16 34v-6M22 34V22M28 34v-9M34 34V18" />
    </Detalhe>
  </Base>,
  // Central 24h
  <Base key="central" className="h-9 w-9">
    <circle cx="24" cy="24" r="16" />
    <path d="M24 14v10l7 4" />
    <Detalhe>
      <circle cx="24" cy="24" r="20" strokeDasharray="2 4" />
    </Detalhe>
  </Base>,
];

/** Marcador de "ok" (privacidade). */
export function Confere() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0" fill="none" stroke={C} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="12" r="10" strokeOpacity="0.4" />
      <path d="M7.5 12.5l3 3 6-6.5" />
    </svg>
  );
}

/** Ícones genéricos dos órgãos (sem brasão nem símbolo oficial). */
export const ICONES_ORGAOS: ReactNode[] = [
  <Base key="policia" className="h-8 w-8">
    <path d="M24 6l14 5v10c0 9-6 16-14 20-8-4-14-11-14-20V11z" />
    <Detalhe>
      <circle cx="24" cy="22" r="3" />
    </Detalhe>
  </Base>,
  <Base key="guarda" className="h-8 w-8">
    <path d="M24 6l14 5v10c0 9-6 16-14 20-8-4-14-11-14-20V11z" />
    <Detalhe>
      <path d="M18 20h12M18 26h12" />
    </Detalhe>
  </Base>,
  <Base key="bombeiros" className="h-8 w-8">
    <Detalhe>
      <path d="M24 42c-7 0-12-5-12-11 0-5 4-9 6-11 0 4 2 6 5 6-1-6 2-11 7-13-1 5 1 7 3 10 2 3 3 5 3 8 0 6-5 11-12 11Z" />
    </Detalhe>
  </Base>,
  <Base key="outros" className="h-8 w-8">
    <circle cx="14" cy="14" r="4" />
    <circle cx="34" cy="14" r="4" />
    <circle cx="14" cy="34" r="4" />
    <Detalhe>
      <circle cx="34" cy="34" r="4" />
    </Detalhe>
  </Base>,
];
