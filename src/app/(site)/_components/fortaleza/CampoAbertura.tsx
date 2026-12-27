import type { CSSProperties } from "react";

/*
 * Abertura do Fortaleza 360: um local visto de cima, à noite, e o campo de
 * proteção se formando em volta dele até fechar 360 graus. Tudo em SVG e CSS
 * (ver fortaleza.css: .f3-anel, .f3-no, .f3-gira...). Sem JavaScript.
 */

const C = "#5fd3ff";
const CX = 300;
const R = 212;

// Quadras da vizinhança (x, y, largura, altura), fora e dentro do campo.
const QUADRAS: [number, number, number, number][] = [
  [20, 20, 120, 110], [160, 20, 130, 70], [310, 20, 130, 70], [460, 20, 120, 110],
  [20, 150, 120, 130], [460, 150, 120, 130],
  [20, 320, 120, 130], [460, 320, 120, 130],
  [20, 470, 120, 110], [160, 510, 130, 70], [310, 510, 130, 70], [460, 470, 120, 110],
  [160, 110, 60, 70], [380, 110, 60, 70], [160, 420, 60, 70], [380, 420, 60, 70],
];

// Janelas acesas (pequenos pontos quentes) espalhadas pelas quadras.
const JANELAS: [number, number][] = [
  [40, 50], [70, 90], [110, 60], [190, 40], [250, 60], [340, 45], [400, 70], [490, 60], [540, 95],
  [45, 190], [100, 240], [500, 200], [550, 250], [60, 360], [110, 410], [490, 380], [545, 420],
  [50, 520], [115, 545], [200, 540], [270, 555], [350, 530], [420, 560], [500, 510], [550, 545],
  [180, 140], [405, 150], [185, 450], [410, 455],
];

// Pontos de câmera no anel (ângulo a partir do topo, sentido horário).
const NOS = [0, 45, 90, 135, 180, 225, 270, 315];

const pos = (graus: number, r = R) => {
  const a = ((graus - 90) * Math.PI) / 180;
  return { x: Math.round((CX + Math.cos(a) * r) * 100) / 100, y: Math.round((CX + Math.sin(a) * r) * 100) / 100 };
};

export default function CampoAbertura({ alt }: { alt: string }) {
  return (
    <svg viewBox="0 0 600 600" role="img" aria-label={alt} className="h-full w-full">
      <defs>
        <radialGradient id="f3-fade" cx="50%" cy="50%" r="50%">
          <stop offset="55%" stopColor="#fff" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <mask id="f3-mascara">
          <rect width="600" height="600" fill="url(#f3-fade)" />
        </mask>
        <radialGradient id="f3-cupula" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={C} stopOpacity="0.02" />
          <stop offset="78%" stopColor={C} stopOpacity="0.06" />
          <stop offset="100%" stopColor={C} stopOpacity="0.16" />
        </radialGradient>
        <linearGradient id="f3-varredura" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={C} stopOpacity="0" />
          <stop offset="100%" stopColor={C} stopOpacity="0.2" />
        </linearGradient>
      </defs>

      {/* Vizinhança à noite, apagando nas bordas */}
      <g mask="url(#f3-mascara)">
        <rect width="600" height="600" fill="#050607" />
        {/* ruas */}
        <g stroke="rgb(255 255 255 / 0.07)" strokeWidth="14">
          <path d="M0 140h600M0 300h600M0 460h600M150 0v600M450 0v600" />
        </g>
        <g stroke="rgb(255 255 255 / 0.12)" strokeWidth="0.8" strokeDasharray="6 8">
          <path d="M0 140h600M0 300h600M0 460h600M150 0v600M450 0v600" />
        </g>
        {QUADRAS.map(([x, y, w, h], i) => (
          <rect key={i} x={x} y={y} width={w} height={h} fill="#0c0e10" stroke="rgb(255 255 255 / 0.08)" strokeWidth="0.8" />
        ))}
        {JANELAS.map(([x, y], i) => (
          <rect key={i} className={i % 3 === 0 ? "f3-janela" : undefined} style={{ "--d": `${(i * 530) % 7000}ms` } as CSSProperties} x={x} y={y} width="3" height="3" fill="#f3d9a4" opacity="0.7" />
        ))}
        {/* árvores */}
        {[[175, 300], [425, 300], [300, 120], [300, 480]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r="9" fill="#0d1210" stroke="rgb(255 255 255 / 0.08)" strokeWidth="0.8" />
        ))}
      </g>

      {/* Cúpula do campo (aparece quando o anel fecha) */}
      <circle className="f3-cupula" cx={CX} cy={CX} r={R} fill="url(#f3-cupula)" />

      {/* O local protegido: lote, prédio principal, galpão e portão */}
      <g>
        <rect x="205" y="205" width="190" height="190" fill="#0a0c0e" stroke="rgb(255 255 255 / 0.35)" strokeWidth="1" />
        <rect x="226" y="226" width="148" height="78" fill="#121519" stroke="rgb(255 255 255 / 0.6)" strokeWidth="1" />
        <path d="M226 265h148M300 226v78" stroke="rgb(255 255 255 / 0.18)" strokeWidth="0.8" />
        <rect x="238" y="322" width="72" height="50" fill="#121519" stroke="rgb(255 255 255 / 0.5)" strokeWidth="1" />
        <path d="M325 330h50M325 345h50M325 360h50" stroke="rgb(255 255 255 / 0.18)" strokeWidth="0.8" />
        <path d="M285 395h30" stroke="#050607" strokeWidth="3" />
        <path d="M285 395h30" stroke="rgb(255 255 255 / 0.5)" strokeWidth="1" strokeDasharray="3 3" />
      </g>

      {/* Escala fina externa */}
      <circle className="f3-anel-fino" cx={CX} cy={CX} r={R + 24} fill="none" stroke="rgb(255 255 255 / 0.22)" strokeWidth="0.8" pathLength={1} transform={`rotate(-90 ${CX} ${CX})`} />
      <g stroke="rgb(255 255 255 / 0.18)" strokeWidth="0.8" className="f3-fechado">
        {Array.from({ length: 72 }, (_, i) => {
          const a = pos(i * 5, R + 24);
          const b = pos(i * 5, R + (i % 9 === 0 ? 34 : 29));
          return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
        })}
      </g>

      {/* Varredura girando dentro do campo */}
      <g className="f3-gira">
        <path d={`M${CX} ${CX}L${pos(0).x} ${pos(0).y}A${R} ${R} 0 0 1 ${pos(38).x} ${pos(38).y}Z`} fill="url(#f3-varredura)" transform={`rotate(-38 ${CX} ${CX})`} />
      </g>

      {/* O anel que se fecha */}
      <circle className="f3-anel" cx={CX} cy={CX} r={R} fill="none" stroke={C} strokeWidth="1.6" strokeLinecap="round" pathLength={1} transform={`rotate(-90 ${CX} ${CX})`} />
      <circle className="f3-pulso-anel" cx={CX} cy={CX} r={R} fill="none" stroke={C} strokeWidth="1" />

      {/* Pontos estratégicos acendendo conforme o anel passa */}
      {NOS.map((g) => {
        const p = pos(g);
        const atraso = 500 + (g / 360) * 3000;
        return (
          <g key={g} className="f3-no" style={{ "--d": `${atraso}ms`, transformOrigin: `${p.x}px ${p.y}px` } as CSSProperties}>
            <circle cx={p.x} cy={p.y} r="9" fill="#050607" stroke={C} strokeWidth="1" />
            <circle cx={p.x} cy={p.y} r="3" fill={C} />
          </g>
        );
      })}

      {/* Marca de campo fechado */}
      <g className="f3-fechado" fontFamily="var(--sh-mono)" fill="rgb(255 255 255 / 0.75)" fontSize="13" letterSpacing="2.5" textAnchor="middle">
        <text x={CX} y={CX + R + 58}>360°</text>
      </g>
    </svg>
  );
}
