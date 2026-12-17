import type { CSSProperties, ReactNode } from "react";

// Mini-visuais novos da landing, no mesmo estilo dos de MiniVisuais.tsx (linha
// fina branca, destaque em ciano, animação só em CSS pelas classes .mv-* de
// site-theme.css, disparada quando o card pai ganha a classe "ativo").

const L = "rgb(255 255 255 / 0.7)";
const F = "rgb(255 255 255 / 0.18)";
const C = "#5FD3FF";
const V = "#ff5a5f";
const d = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

function Svg({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 240 120" aria-hidden className="h-full w-full overflow-visible" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}

/** Integração com as forças de segurança: clipe marcado sai para três destinos. */
function Autoridades() {
  const destinos = [
    { y: 22, t: "POLÍCIA" },
    { y: 60, t: "GUARDA" },
    { y: 98, t: "BOMBEIROS" },
  ];
  return (
    <Svg>
      <rect x="10" y="34" width="76" height="52" rx="5" stroke={L} strokeWidth="1" />
      <path d="M10 76 H86" stroke={F} strokeWidth="1" />
      <path d="M41 50 L53 58 L41 66 Z" stroke={L} strokeWidth="1.1" />
      <rect className="mv-ponto" style={d(150)} x="62" y="42" width="16" height="22" rx="2" stroke={C} strokeWidth="1.2" />
      <rect className="mv-largura" style={d(250)} x="10" y="76" width="44" height="2.5" fill={C} />
      {destinos.map((x, i) => (
        <g key={x.t}>
          <path className="mv-linha" style={d(500 + i * 180)} d={`M88 60 C120 60 122 ${x.y} 150 ${x.y}`} stroke={i === 0 ? C : "rgb(255 255 255 / 0.4)"} strokeWidth="1.1" pathLength={1} />
          <g className="mv-ponto" style={d(900 + i * 180)}>
            <rect x="152" y={x.y - 10} width="78" height="20" rx="10" stroke={i === 0 ? C : L} strokeWidth="1" />
            <text x="191" y={x.y + 3.5} textAnchor="middle" fill="rgb(255 255 255 / 0.85)" fontFamily="var(--font-barlow-condensed), sans-serif" fontSize="10" fontWeight="600" letterSpacing="1.2">
              {x.t}
            </text>
          </g>
        </g>
      ))}
    </Svg>
  );
}

/** Fumaça e fogo: chama dentro do quadro, fumaça subindo e alerta vermelho. */
function Fumaca() {
  return (
    <Svg>
      <rect x="30" y="10" width="140" height="100" rx="6" stroke={L} strokeWidth="1" />
      <path d="M30 96 H170" stroke={F} strokeWidth="1" />
      {[0, 1, 2].map((i) => (
        <path key={i} className="mv-linha" style={d(200 + i * 200)} d={`M${92 + i * 8} 72 C${84 + i * 8} 60 ${104 + i * 8} 50 ${94 + i * 8} 36 S${100 + i * 8} 20 ${96 + i * 8} 14`} stroke="rgb(255 255 255 / 0.35)" strokeWidth="1" pathLength={1} />
      ))}
      <path d="M100 94 C86 94 80 84 84 74 C86 80 90 80 90 76 C90 68 96 62 100 56 C102 64 112 68 112 80 C112 88 108 94 100 94 Z" stroke={L} strokeWidth="1.1" />
      <rect className="mv-ponto" style={d(800)} x="76" y="48" width="48" height="50" rx="2" stroke={V} strokeWidth="1.3" />
      <g className="mv-ponto" style={d(1100)}>
        <path d="M190 64 L208 32 L226 64 Z" stroke={V} strokeWidth="1.25" />
        <path d="M208 44 V53 M208 58 V59" stroke={V} strokeWidth="1.5" />
      </g>
      <circle className="mv-pulso" style={d(1100)} cx="100" cy="78" r="5" stroke={V} strokeWidth="1.2" />
    </Svg>
  );
}

/** Veículo parado: carro entra na faixa proibida, relógio corre e alerta. */
function VeiculoParado() {
  return (
    <Svg>
      <path d="M10 92 H230 M10 52 H230" stroke={F} strokeWidth="1" />
      <rect x="70" y="56" width="90" height="32" rx="3" stroke={L} strokeWidth="1" strokeDasharray="4 4" />
      <path d="M78 84 L152 60 M78 60 L152 84" stroke="rgb(255 255 255 / 0.12)" strokeWidth="1" />
      <g className="mv-move" style={{ ...d(100), "--dx": "-90px", "--dy": "0px" } as CSSProperties}>
        <path d="M92 80 V70 L100 62 H128 L136 70 V80 Z" stroke="#fff" strokeWidth="1.2" />
        <circle cx="102" cy="80" r="4" stroke="#fff" strokeWidth="1.2" fill="#111214" />
        <circle cx="126" cy="80" r="4" stroke="#fff" strokeWidth="1.2" fill="#111214" />
      </g>
      <circle cx="196" cy="30" r="16" stroke={F} strokeWidth="3" />
      <circle className="mv-arco" style={{ "--p": "0.15" } as CSSProperties} cx="196" cy="30" r="16" stroke={C} strokeWidth="3" pathLength={1} strokeDasharray="1" transform="rotate(-90 196 30)" />
      <rect className="mv-ponto" style={d(1300)} x="86" y="56" width="56" height="32" rx="2" stroke={C} strokeWidth="1.3" />
    </Svg>
  );
}

/** Câmera offline: três quadros; um perde o sinal e o aviso aparece. */
function CameraOffline() {
  return (
    <Svg>
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x={14 + i * 72} y="24" width="64" height="44" rx="4" stroke={i === 1 ? V : L} strokeWidth="1" />
          {i !== 1 && <circle cx={22 + i * 72} cy="31" r="2" fill={C} />}
        </g>
      ))}
      <path d="M22 60 L40 48 L56 56 L70 44" stroke={F} strokeWidth="1" />
      <path d="M166 60 L184 50 L198 56 L214 46" stroke={F} strokeWidth="1" />
      <g className="mv-ponto" style={d(500)}>
        <path d="M104 38 L124 56 M124 38 L104 56" stroke={V} strokeWidth="1.4" />
      </g>
      <g className="mv-ponto" style={d(900)}>
        <rect x="64" y="84" width="112" height="24" rx="12" stroke={V} strokeWidth="1.1" />
        <circle cx="80" cy="96" r="3" fill={V} />
        <text x="126" y="100" textAnchor="middle" fill="rgb(255 255 255 / 0.85)" fontFamily="var(--font-barlow-condensed), sans-serif" fontSize="11" fontWeight="600" letterSpacing="1.2">
          CAM 02 OFFLINE
        </text>
      </g>
      <circle className="mv-pulso" style={d(900)} cx="80" cy="96" r="3" stroke={V} strokeWidth="1.1" />
    </Svg>
  );
}

/** Câmeras que você já tem: modelos diferentes, todos ligados e confirmados. */
function CamerasExistentes() {
  return (
    <Svg>
      <g stroke={L} strokeWidth="1.1">
        {/* bullet */}
        <rect x="16" y="22" width="44" height="22" rx="4" />
        <path d="M60 28 L70 25 V41 L60 38 M34 44 V54 M26 54 H42" />
        {/* dome */}
        <path d="M96 30 H144 M100 30 A20 20 0 0 0 140 30" />
        <circle cx="120" cy="38" r="5" />
        {/* box */}
        <rect x="176" y="24" width="40" height="26" rx="3" />
        <circle cx="196" cy="37" r="7" />
      </g>
      {[38, 120, 196].map((x, i) => (
        <g key={x}>
          <path className="mv-linha" style={d(200 + i * 150)} d={`M${x} 60 C${x} 80 120 76 120 92`} stroke={i === 1 ? C : "rgb(255 255 255 / 0.4)"} strokeWidth="1.1" pathLength={1} />
          <g className="mv-ponto" style={d(900 + i * 150)}>
            <circle cx={x + 14} cy="62" r="6" stroke={C} strokeWidth="1.1" />
            <path d={`M${x + 11} 62 l2 2 l4 -4`} stroke={C} strokeWidth="1.2" />
          </g>
        </g>
      ))}
      <g className="mv-ponto" style={d(700)}>
        <rect x="96" y="92" width="48" height="22" rx="6" stroke={C} strokeWidth="1.2" />
        <text x="120" y="107" textAnchor="middle" fill="#fff" fontFamily="var(--font-barlow-condensed), sans-serif" fontSize="12" fontWeight="600" letterSpacing="1">AIP</text>
      </g>
    </Svg>
  );
}

/** Alertas no aplicativo e no WhatsApp: celular recebendo dois avisos. */
function AlertaCelular() {
  return (
    <Svg>
      <rect x="84" y="4" width="72" height="112" rx="12" stroke={L} strokeWidth="1.1" />
      <path d="M110 12 H130" stroke={F} strokeWidth="2" />
      <g className="mv-move" style={{ ...d(200), "--dx": "0px", "--dy": "14px" } as CSSProperties}>
        <rect x="90" y="24" width="60" height="34" rx="6" stroke={C} strokeWidth="1.1" fill="#111214" />
        <rect x="96" y="30" width="16" height="12" rx="2" fill={C} opacity="0.35" />
        <path d="M116 33 H142 M116 39 H134 M96 49 H140" stroke="rgb(255 255 255 / 0.6)" strokeWidth="1" />
      </g>
      <g className="mv-move" style={{ ...d(650), "--dx": "0px", "--dy": "14px" } as CSSProperties}>
        <rect x="90" y="64" width="60" height="30" rx="6" stroke="#25D366" strokeWidth="1.1" fill="#111214" />
        <circle cx="100" cy="79" r="5" stroke="#25D366" strokeWidth="1.1" />
        <path d="M110 75 H142 M110 82 H130" stroke="rgb(255 255 255 / 0.6)" strokeWidth="1" />
      </g>
      <circle className="mv-ponto" style={d(1000)} cx="152" cy="10" r="6" fill={V} />
      <circle className="mv-pulso" style={d(1000)} cx="152" cy="10" r="6" stroke={V} strokeWidth="1.1" />
      <path className="mv-linha" style={d(300)} d="M30 60 H76" stroke={C} strokeWidth="1.1" strokeDasharray="1" pathLength={1} />
      <path className="mv-linha" style={d(500)} d="M164 60 H210" stroke="rgb(255 255 255 / 0.35)" strokeWidth="1" pathLength={1} />
      <circle cx="24" cy="60" r="5" stroke={C} strokeWidth="1.1" />
      <circle cx="216" cy="60" r="5" stroke={L} strokeWidth="1.1" />
    </Svg>
  );
}

export type VisualNovo = "autoridades" | "fumaca" | "veiculo" | "offline" | "cameras" | "alerta";

export function VisualNovoSvg({ id }: { id: VisualNovo }) {
  switch (id) {
    case "autoridades":
      return <Autoridades />;
    case "fumaca":
      return <Fumaca />;
    case "veiculo":
      return <VeiculoParado />;
    case "offline":
      return <CameraOffline />;
    case "cameras":
      return <CamerasExistentes />;
    case "alerta":
      return <AlertaCelular />;
  }
}
