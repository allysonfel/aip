// Ícones de linha fina, monocromáticos (traço no estilo lucide), desenhados aqui para não
// acrescentar dependência ao site. Tamanho padrão 16 px, cor = currentColor.
import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { tamanho?: number };

function Base({ tamanho = 16, children, ...resto }: P & { children: React.ReactNode }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...resto}>
      {children}
    </svg>
  );
}

export const IcMapa = (p: P) => (
  <Base {...p}>
    <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" />
    <path d="M9 4v14M15 6v14" />
  </Base>
);
export const IcAlerta = (p: P) => (
  <Base {...p}>
    <path d="M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
    <path d="M12 9v4M12 17h.01" />
  </Base>
);
export const IcBusca = (p: P) => (
  <Base {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </Base>
);
export const IcCamera = (p: P) => (
  <Base {...p}>
    <rect x="2" y="7" width="14" height="10" rx="1" />
    <path d="m16 10.5 6-3.5v10l-6-3.5" />
  </Base>
);
export const IcLista = (p: P) => (
  <Base {...p}>
    <rect x="4" y="3" width="16" height="18" rx="1" />
    <path d="M8 8h8M8 12h8M8 16h5" />
  </Base>
);
export const IcCadeado = (p: P) => (
  <Base {...p}>
    <rect x="5" y="11" width="14" height="10" rx="1" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </Base>
);
export const IcVeiculo = (p: P) => (
  <Base {...p}>
    <path d="M5 16H3v-4l2-5h14l2 5v4h-2" />
    <path d="M3 12h18" />
    <circle cx="7.5" cy="16.5" r="1.8" />
    <circle cx="16.5" cy="16.5" r="1.8" />
    <path d="M9.3 16.5h5.4" />
  </Base>
);
export const IcMovimento = (p: P) => (
  <Base {...p}>
    <path d="M3 12h4l3-8 4 16 3-8h4" />
  </Base>
);
export const IcBoletim = (p: P) => (
  <Base {...p}>
    <rect x="3" y="4" width="18" height="16" rx="1" />
    <path d="M7 8h10M7 12h10M7 16h6" />
  </Base>
);
export const IcFeirante = (p: P) => (
  <Base {...p}>
    <path d="M3 9h18l-1.5-5h-15L3 9Z" />
    <path d="M5 9v11h14V9" />
    <path d="M10 20v-6h4v6" />
  </Base>
);
export const IcOcorrencia = (p: P) => (
  <Base {...p}>
    <path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8l-5-5Z" />
    <path d="M14 3v5h5M9 13h6M9 17h4" />
  </Base>
);
export const IcUsuarios = (p: P) => (
  <Base {...p}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
    <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 20a6.5 6.5 0 0 0-3-5.5" />
  </Base>
);
export const IcSair = (p: P) => (
  <Base {...p}>
    <path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4" />
    <path d="M10 16l-4-4 4-4M6 12h11" />
  </Base>
);
export const IcSeta = (p: P) => (
  <Base {...p}>
    <path d="m6 9 6 6 6-6" />
  </Base>
);
export const IcExportar = (p: P) => (
  <Base {...p}>
    <path d="M12 3v12M7 10l5 5 5-5" />
    <path d="M4 17v3h16v-3" />
  </Base>
);
export const IcImagem = (p: P) => (
  <Base {...p}>
    <rect x="3" y="4" width="18" height="16" rx="1" />
    <circle cx="9" cy="10" r="1.8" />
    <path d="m21 16-5-5-9 9" />
  </Base>
);
export const IcLua = (p: P) => (
  <Base {...p}>
    <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
  </Base>
);
export const IcSol = (p: P) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
  </Base>
);
export const IcRecolher = (p: P) => (
  <Base {...p}>
    <path d="M11 17l-5-5 5-5M18 17l-5-5 5-5" />
  </Base>
);
export const IcExpandir = (p: P) => (
  <Base {...p}>
    <path d="M13 17l5-5-5-5M6 17l5-5-5-5" />
  </Base>
);
export const IcPerfil = (p: P) => (
  <Base {...p}>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />
  </Base>
);
export const IcSino = (p: P) => (
  <Base {...p}>
    <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16z" />
    <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
  </Base>
);
export const IcMais = (p: P) => (<Base {...p}><path d="M12 5v14M5 12h14" /></Base>);
export const IcMenos = (p: P) => (<Base {...p}><path d="M5 12h14" /></Base>);
export const IcCentralizar = (p: P) => (
  <Base {...p}>
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    <circle cx="12" cy="12" r="2.5" />
  </Base>
);
export const IcBussola = (p: P) => (
  <Base {...p}>
    <path d="M12 3l3.5 9H8.5L12 3z" fill="currentColor" />
    <path d="M8.5 12h7L12 21l-3.5-9z" />
  </Base>
);
export const IcGirarEsq = (p: P) => (<Base {...p}><path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4" /></Base>);
export const IcGirarDir = (p: P) => (<Base {...p}><path d="M20 12a8 8 0 1 1-2.5-5.8M20 4v4h-4" /></Base>);
export const IcCamadas = (p: P) => (
  <Base {...p}>
    <path d="M12 4l9 5-9 5-9-5 9-5z" />
    <path d="M3 14l9 5 9-5" />
  </Base>
);
export const IcFixar = (p: P) => (
  <Base {...p}>
    <path d="M9 4h6l-1 6 3 3H7l3-3-1-6zM12 13v7" />
  </Base>
);
export const IcTelaCheia = (p: P) => (<Base {...p}><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" /></Base>);
export const IcFechar = (p: P) => (<Base {...p}><path d="M6 6l12 12M18 6L6 18" /></Base>);
