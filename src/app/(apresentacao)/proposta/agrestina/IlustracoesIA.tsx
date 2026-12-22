"use client";

import { useId, type CSSProperties, type ReactNode } from "react";

/* Ilustrações dos cards "O que a IA faz pela cidade" (Agrestina).
   Estilo "visão de câmera": silhuetas humanas sólidas sem rosto, textura de
   pontos, caixa de detecção, esqueleto de pose fino e rótulo da IA. Traços
   finos, azul AIP, vermelho só para alerta. Animações em agrestina.css (ag-ia-*). */

const C = "#5FD3FF";
const Q = "#FF6343";
const G = "rgb(255 255 255 / 0.28)";
const T = "rgb(255 255 255 / 0.5)";
const MONO = "var(--df-mono)";
const v = (o: Record<string, string | number>) => o as CSSProperties;

export type NomeIA = "fogo" | "placas" | "busca" | "briga" | "cerca" | "caida" | "restricao" | "offline" | "relatorio";

/* silhueta em pé, frente, altura 100, pés em y=100, centro em x=0 */
const CORPO =
  "M-3 14.5L3 14.5L4 17C10 18 14.5 20.5 15.6 26.5L18 50C18.4 53 15.4 54 14.9 51L12.4 32L12.2 52L11 56.5L10.2 97.5C10.2 100.4 4.4 100.4 4.2 97.5L1.6 60L-1.6 60L-4.2 97.5C-4.4 100.4 -10.2 100.4 -10.2 97.5L-11 56.5L-12.2 52L-12.4 32L-14.9 51C-15.4 54 -18.4 53 -18 50L-15.6 26.5C-14.5 20.5 -10 18 -4 17Z";
/* articulações do esqueleto de pose (mesma escala) */
const JUNTAS: [number, number][] = [
  [0, 7], // cabeça
  [0, 16], // pescoço
  [-13, 24], [13, 24], // ombros
  [-15.5, 37], [15.5, 37], // cotovelos
  [-16.5, 50], [16.5, 50], // mãos
  [-7, 56], [7, 56], // quadril
  [-6, 77], [6, 77], // joelhos
  [-7, 97], [7, 97], // pés
];
const OSSOS: [number, number][] = [
  [0, 1], [1, 2], [1, 3], [2, 4], [4, 6], [3, 5], [5, 7], [2, 8], [3, 9], [8, 9], [8, 10], [10, 12], [9, 11], [11, 13],
];

function Silhueta({ x, y, h, fill, stroke, rot = 0, opacidade = 1 }: { x: number; y: number; h: number; fill: string; stroke?: string; rot?: number; opacidade?: number }) {
  const e = h / 100;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${e}) translate(0 -100)`} opacity={opacidade}>
      <ellipse cx="0" cy="7" rx="6" ry="7.3" fill={fill} stroke={stroke} strokeWidth={stroke ? 1.2 / e : 0} />
      <path d={CORPO} fill={fill} stroke={stroke} strokeWidth={stroke ? 1.2 / e : 0} />
    </g>
  );
}

function Esqueleto({ x, y, h, cor = C, rot = 0, atraso = 0 }: { x: number; y: number; h: number; cor?: string; rot?: number; atraso?: number }) {
  const e = h / 100;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${e}) translate(0 -100)`}>
      {OSSOS.map(([a, b]) => (
        <path key={`${a}-${b}`} d={`M${JUNTAS[a][0]} ${JUNTAS[a][1]}L${JUNTAS[b][0]} ${JUNTAS[b][1]}`} stroke={cor} strokeOpacity="0.55" strokeWidth={0.5 / e} />
      ))}
      {JUNTAS.map(([jx, jy], i) => (
        <circle key={i} cx={jx} cy={jy} r={0.9 / e} fill={cor} className="ag-ia-junta" style={v({ animationDelay: `${atraso + i * 0.12}s` })} />
      ))}
    </g>
  );
}

/** Caixa de detecção com cantos e rótulo (opcionalmente "travando"). */
function Deteccao({ x, y, w, h, cor = C, rotulo, trava = true, lado = "cima" }: { x: number; y: number; w: number; h: number; cor?: string; rotulo?: string; trava?: boolean; lado?: "cima" | "baixo" }) {
  const k = Math.min(5, w / 4, h / 4);
  const cantos = `M${x} ${y + k}V${y}H${x + k}M${x + w - k} ${y}H${x + w}V${y + k}M${x + w} ${y + h - k}V${y + h}H${x + w - k}M${x + k} ${y + h}H${x}V${y + h - k}`;
  const ly = lado === "cima" ? y - 6.5 : y + h + 1;
  const lw = rotulo ? rotulo.length * 2.85 + 4 : 0;
  return (
    <g className={trava ? "ag-ia-trava" : undefined}>
      <rect x={x} y={y} width={w} height={h} stroke={cor} strokeOpacity="0.35" strokeWidth="0.5" />
      <path d={cantos} stroke={cor} strokeWidth="1" />
      {rotulo && (
        <g>
          <rect x={x} y={ly} width={lw} height="5.5" fill={cor} />
          <text x={x + 2} y={ly + 4.1} fontSize="4.2" fill="#050607" fontFamily={MONO} fontWeight="600" letterSpacing="0.3">
            {rotulo}
          </text>
        </g>
      )}
    </g>
  );
}

/** Moldura de câmera: grade, cantos, id da câmera e REC. */
function Quadro({ id, hora, alerta = false, children, scan = true }: { id: string; hora: string; alerta?: boolean; children: (p: string) => ReactNode; scan?: boolean }) {
  const p = useId().replace(/:/g, "");
  return (
    <div className="relative overflow-hidden border border-white/[0.08] bg-[#050607]">
      <svg viewBox="0 0 160 90" aria-hidden className="block h-auto w-full" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <defs>
          <pattern id={`${p}-pt`} width="2.2" height="2.2" patternUnits="userSpaceOnUse">
            <circle cx="1.1" cy="1.1" r="0.55" fill={C} fillOpacity="0.9" />
          </pattern>
          <pattern id={`${p}-pc`} width="2.2" height="2.2" patternUnits="userSpaceOnUse">
            <circle cx="1.1" cy="1.1" r="0.55" fill="#fff" fillOpacity="0.55" />
          </pattern>
          <pattern id={`${p}-pq`} width="2.2" height="2.2" patternUnits="userSpaceOnUse">
            <circle cx="1.1" cy="1.1" r="0.55" fill={Q} />
          </pattern>
          <linearGradient id={`${p}-scan`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={C} stopOpacity="0" />
            <stop offset="1" stopColor={C} stopOpacity="0.16" />
          </linearGradient>
          <radialGradient id={`${p}-calor`}>
            <stop offset="0" stopColor={Q} stopOpacity="0.75" />
            <stop offset="0.45" stopColor="#FFB547" stopOpacity="0.3" />
            <stop offset="1" stopColor={Q} stopOpacity="0" />
          </radialGradient>
        </defs>
        <path d="M0 30H160M0 60H160M40 0V90M80 0V90M120 0V90" stroke="rgb(95 211 255 / 0.045)" />
        {children(p)}
        {scan && (
          <g className="ag-ia-scan">
            <rect x="0" y="-14" width="160" height="14" fill={`url(#${p}-scan)`} />
            <path d="M0 0H160" stroke={C} strokeOpacity="0.35" strokeWidth="0.4" />
          </g>
        )}
        {/* cabeçalho da câmera */}
        <text x="6" y="8" fontSize="4" fill="rgb(255 255 255 / 0.45)" fontFamily={MONO} letterSpacing="0.5">
          {id}
        </text>
        <circle cx="137" cy="6.6" r="1.3" fill={alerta ? Q : C} className="df-pisca" style={v({ "--dur": "1.6s" })} />
        <text x="154" y="8" textAnchor="end" fontSize="4" fill="rgb(255 255 255 / 0.45)" fontFamily={MONO} letterSpacing="0.4">
          {hora}
        </text>
      </svg>
    </div>
  );
}

/* ------------------------------ cenas ------------------------------ */

function Busca() {
  const quadros = [0, 1, 2, 3, 4, 5, 6, 7];
  const ALVO = 5;
  return (
    <Quadro id="BUSCA · 1.284 IMAGENS" hora="14:32">
      {(p) => (
        <>
          {quadros.map((i) => {
            const x = 8 + (i % 4) * 36.5;
            const y = 13 + Math.floor(i / 4) * 29;
            const alvo = i === ALVO;
            return (
              <g key={i}>
                <rect x={x} y={y} width="33" height="26" fill={alvo ? "rgb(95 211 255 / 0.08)" : "rgb(255 255 255 / 0.025)"} stroke={alvo ? C : "rgb(255 255 255 / 0.12)"} strokeWidth={alvo ? 0.9 : 0.5} />
                <Silhueta x={x + 16.5} y={y + 24.5} h={21} fill={alvo ? `url(#${p}-pt)` : G} opacidade={alvo ? 1 : 0.55 + ((i * 7) % 3) * 0.12} />
                {alvo && (
                  <>
                    <clipPath id={`${p}-tronco`}>
                      <rect x={x + 12.5} y={y + 7.3} width="8" height="8.5" />
                    </clipPath>
                    <g clipPath={`url(#${p}-tronco)`}>
                      <Silhueta x={x + 16.5} y={y + 24.5} h={21} fill={Q} />
                    </g>
                    <Deteccao x={x + 10} y={y + 1.8} w={13} h={23.5} />
                  </>
                )}
              </g>
            );
          })}
          <g className="ag-ia-surge">
            <rect x="8" y="73" width="144" height="10" fill="rgb(95 211 255 / 0.1)" stroke={C} strokeWidth="0.6" />
            <text x="80" y="79.6" textAnchor="middle" fontSize="4.6" fill={C} fontFamily={MONO} letterSpacing="0.4">
              CORRESPONDÊNCIA 96% · camisa vermelha
            </text>
          </g>
        </>
      )}
    </Quadro>
  );
}

function Briga() {
  // pessoas vistas de cima: deslocamento inicial (dx, dy) até o ponto de encontro
  const P: [number, number, number, number][] = [
    [62, 40, -26, -14], [72, 50, -30, 10], [80, 38, 6, -20], [88, 52, 22, 16], [96, 42, 30, -12], [70, 34, -16, -22],
    [84, 46, 10, 24], [92, 36, 26, -20], [76, 56, -12, 22], [100, 50, 34, 10], [66, 48, -34, 4], [86, 40, 2, -26],
  ];
  return (
    <Quadro id="PRAÇA PADRE CÍCERO · VISTA SUPERIOR" hora="21:46" alerta>
      {(p) => (
        <>
          {/* praça vista de cima */}
          <circle cx="81" cy="46" r="34" stroke="rgb(255 255 255 / 0.12)" strokeDasharray="1.5 2.5" />
          <path d="M20 46H48M114 46H142M81 12V14M81 78V84" stroke="rgb(255 255 255 / 0.12)" />
          {[[28, 22], [134, 24], [30, 72], [132, 70]].map(([x, y]) => (
            <circle key={`${x}`} cx={x} cy={y} r="5" fill="rgb(61 220 151 / 0.08)" stroke="rgb(61 220 151 / 0.3)" strokeWidth="0.5" />
          ))}
          <circle cx="81" cy="46" r="30" fill={`url(#${p}-calor)`} className="ag-ia-calor" />
          {P.map(([x, y, dx, dy], i) => (
            <g key={i} className="ag-ia-junta-se" style={v({ "--dx": `${dx * 0.75}px`, "--dy": `${dy * 0.55}px`, animationDelay: `${(i % 4) * 0.05}s` })}>
              <ellipse cx={x} cy={y} rx="3.4" ry="2" fill="rgb(255 255 255 / 0.75)" transform={`rotate(${(i * 37) % 180} ${x} ${y})`} />
              <circle cx={x} cy={y} r="1.35" fill="#050607" stroke="rgb(255 255 255 / 0.9)" strokeWidth="0.5" />
            </g>
          ))}
          <g className="ag-ia-alerta">
            <rect x="56" y="22" width="52" height="42" stroke={Q} strokeWidth="0.9" strokeDasharray="3 2" />
            <rect x="56" y="70" width="80" height="10" fill={Q} />
            <text x="96" y="76.7" textAnchor="middle" fontSize="4.6" fill="#050607" fontWeight="600" fontFamily={MONO} letterSpacing="0.4">
              AGLOMERAÇÃO · 23 PESSOAS
            </text>
          </g>
        </>
      )}
    </Quadro>
  );
}

function Cerca() {
  return (
    <Quadro id="ESCOLA MUNICIPAL · CERCA DIGITAL" hora="23:04" alerta>
      {(p) => (
        <>
          {/* prédio em perspectiva */}
          <g transform="translate(9 1)">
          <path d="M70 44L102 34L128 42L96 53Z" fill="rgb(255 255 255 / 0.1)" stroke={T} strokeWidth="0.6" />
          <path d="M70 44V64L96 73V53Z" fill="rgb(255 255 255 / 0.05)" stroke={T} strokeWidth="0.6" />
          <path d="M96 53V73L128 62V42Z" fill="rgb(255 255 255 / 0.08)" stroke={T} strokeWidth="0.6" />
          {[0, 1, 2].map((i) => (
            <path key={i} d={`M${101 + i * 8.5} ${53.5 - i * 2.8}l5 -1.7v5l-5 1.7z`} fill="rgb(95 211 255 / 0.25)" />
          ))}
          <path d="M80 60.5v8l6 2v-8z" fill="rgb(255 255 255 / 0.2)" />
          <text x="115" y="33" textAnchor="middle" fontSize="3.6" fill="rgb(255 255 255 / 0.5)" fontFamily={MONO} letterSpacing="0.6">
            ESCOLA
          </text>
          </g>
          {/* perímetro no chão: azul, piscando em vermelho após a invasão */}
          <path d="M50 58L101 40L150 54L99 76Z" stroke={C} strokeOpacity="0.6" strokeWidth="0.8" strokeDasharray="2.5 2" fill="rgb(95 211 255 / 0.03)" />
          <path d="M50 58L101 40L150 54L99 76Z" stroke={Q} strokeWidth="1.1" strokeDasharray="2.5 2" fill="rgb(255 99 67 / 0.06)" className="ag-ia-perimetro" />
          {/* silhueta cruzando a linha */}
          <g className="ag-ia-entra" style={v({ "--dx": "40px", "--dy": "-4px" })}>
            <Silhueta x={24} y={65} h={26} fill={`url(#${p}-pc)`} />
            <Esqueleto x={24} y={65} h={26} cor="#fff" />
            <Deteccao x={15} y={37} w={18} h={29} rotulo="PESSOA · 94%" trava={false} />
          </g>
          <g className="ag-ia-perimetro">
            <rect x="6" y="13" width="54" height="9" fill={Q} />
            <text x="33" y="19" textAnchor="middle" fontSize="4.3" fill="#050607" fontWeight="600" fontFamily={MONO} letterSpacing="0.3">
              INVASÃO · 23:04
            </text>
          </g>
          <text x="6" y="86" fontSize="3.8" fill="rgb(255 255 255 / 0.42)" fontFamily={MONO} letterSpacing="0.4">
            PERÍMETRO ATIVO 22H–6H
          </text>
        </>
      )}
    </Quadro>
  );
}

function Caida() {
  return (
    <Quadro id="CAM 23 · RUA DA FEIRA" hora="06:18" alerta>
      {(p) => (
        <>
          <path d="M6 72H154" stroke="rgb(255 255 255 / 0.14)" />
          <path d="M14 78H146" stroke="rgb(255 255 255 / 0.06)" />
          {/* deitada: silhueta girada, levemente encolhida */}
          <ellipse cx="80" cy="72.5" rx="30" ry="2.2" fill="rgb(0 0 0 / 0.5)" />
          <Silhueta x={110} y={64} h={56} rot={-90} fill={`url(#${p}-pc)`} />
          <Esqueleto x={110} y={64} h={56} rot={-90} cor={Q} />
          <Deteccao x={48} y={46} w={66} h={26} cor={Q} rotulo="PESSOA CAÍDA · 91%" />
          <g>
            <rect x="88" y="14" width="66" height="12" fill="rgb(255 99 67 / 0.08)" stroke={Q} strokeWidth="0.6" />
            <circle cx="93.5" cy="20" r="1.4" fill={Q} className="df-pisca" style={v({ "--dur": "1s" })} />
            <text x="97" y="21.6" fontSize="4.2" fill="#fff" fontFamily={MONO}>
              <tspan fill={Q} fontWeight="600">00:12</tspan> sem levantar
            </text>
          </g>
        </>
      )}
    </Quadro>
  );
}

function Restricao() {
  return (
    <Quadro id="CAM 02 · ENTRADA BR-104 NORTE" hora="20:47" alerta scan={false}>
      {(p) => (
        <>
          {/* ficha */}
          <rect x="8" y="13" width="144" height="58" fill="rgb(255 255 255 / 0.03)" stroke="rgb(255 255 255 / 0.18)" strokeWidth="0.6" />
          <rect x="13" y="18" width="38" height="48" fill="rgb(95 211 255 / 0.05)" stroke="rgb(255 255 255 / 0.14)" strokeWidth="0.5" />
          <clipPath id={`${p}-foto`}>
            <rect x="13" y="18" width="38" height="48" />
          </clipPath>
          <g clipPath={`url(#${p}-foto)`}>
            <Silhueta x={32} y={112} h={98} fill={`url(#${p}-pc)`} />
          </g>
          <Deteccao x={20} y={21} w={24} h={34} trava />
          <rect x="13" y="59.5" width="38" height="6.5" fill="#050607" fillOpacity="0.85" />
          <text x="32" y="64" textAnchor="middle" fontSize="3.1" fill="rgb(255 255 255 / 0.5)" fontFamily={MONO} letterSpacing="0.4">
            IDENTIDADE PROTEGIDA
          </text>
          {/* dados */}
          <text x="58" y="24" fontSize="3.8" fill="rgb(255 255 255 / 0.45)" fontFamily={MONO} letterSpacing="0.5">
            VEÍCULO ASSOCIADO
          </text>
          <rect x="58" y="27" width="42" height="13" fill="#f4f6f8" />
          <rect x="58" y="27" width="42" height="3" fill="#1f4fa3" />
          <text x="79" y="38" textAnchor="middle" fontSize="7.2" fontWeight="600" fill="#0a0c0e" fontFamily={MONO}>
            KLM2C33
          </text>
          <path d="M58 46H118M58 51H106" stroke="rgb(255 255 255 / 0.16)" strokeWidth="2" />
          <g className="ag-ia-selo">
            <rect x="104" y="27" width="44" height="13" stroke={Q} strokeWidth="0.9" transform="rotate(-6 126 33.5)" />
            <text x="126" y="32.4" textAnchor="middle" fontSize="3.7" fontWeight="700" fill={Q} fontFamily={MONO} letterSpacing="0.3" transform="rotate(-6 126 33.5)">
              LISTA DE
            </text>
            <text x="126" y="37.4" textAnchor="middle" fontSize="3.7" fontWeight="700" fill={Q} fontFamily={MONO} letterSpacing="0.3" transform="rotate(-6 126 33.5)">
              RESTRIÇÃO
            </text>
          </g>
          <g className="ag-ia-surge">
            <rect x="58" y="57" width="89" height="9" fill="rgb(95 211 255 / 0.1)" stroke={C} strokeWidth="0.5" />
            <path d="M61.5 61.5l1.6 1.6 3-3.2" stroke={C} strokeWidth="0.8" />
            <text x="69" y="63" fontSize="3.9" fill={C} fontFamily={MONO} letterSpacing="0.3">
              ALERTA ENVIADO À POLÍCIA
            </text>
          </g>
          <text x="8" y="81" fontSize="3.8" fill="rgb(255 255 255 / 0.42)" fontFamily={MONO} letterSpacing="0.4">
            CADASTRO INDICADO PELAS AUTORIDADES
          </text>
        </>
      )}
    </Quadro>
  );
}

function Fogo() {
  return (
    <Quadro id="CAM 11 · FEIRA LIVRE" hora="21:08" alerta>
      {() => (
        <>
          <path d="M10 78H150" stroke="rgb(255 255 255 / 0.16)" />
          <path d="M28 78V56L44 48L60 56V78M104 78V52L122 44L140 52V78" stroke="rgb(255 255 255 / 0.22)" strokeWidth="0.6" />
          <circle cx="74" cy="34" r="14" fill="rgb(255 255 255 / 0.14)" className="ap-respira" />
          <circle cx="90" cy="24" r="10" fill="rgb(255 255 255 / 0.1)" className="ap-respira" style={{ animationDelay: "1.2s" }} />
          <circle cx="62" cy="22" r="8" fill="rgb(255 255 255 / 0.08)" className="ap-respira" style={{ animationDelay: "2.2s" }} />
          <path d="M80 78c-14-8-12-20-4-30 0 8 4 10 7 10-2-10 4-18 10-22-2 10 8 16 8 26 0 10-8 14-21 16z" fill={Q} fillOpacity="0.9" className="df-pisca" style={v({ "--dur": "1.4s" })} />
          <path d="M82 78c-6-4-5-10-1-14 1 4 3 5 5 5 0-4 2-7 4-8 0 6 4 8 2 12-1 3-4 5-10 5z" fill="#FFB547" />
          <Deteccao x={54} y={18} w={56} h={62} cor={Q} rotulo="FUMAÇA E FOGO · 97%" />
        </>
      )}
    </Quadro>
  );
}

function Placas() {
  return (
    <Quadro id="CAM 01 · ENTRADA BR-104" hora="20:47">
      {() => (
        <>
          <rect x="44" y="30" width="72" height="34" fill="#f4f6f8" />
          <rect x="44" y="30" width="72" height="8" fill="#1f4fa3" />
          <text x="80" y="58" textAnchor="middle" fontSize="13" fontWeight="600" fill="#0a0c0e" fontFamily={MONO}>
            QYA4F21
          </text>
          <rect x="44" y="30" width="2" height="34" fill={C} className="df-le" style={v({ "--df-le": "70px" })} />
          <Deteccao x={38} y={24} w={84} h={46} rotulo="PLACA LIDA · 99%" />
          <text x="80" y="82" textAnchor="middle" fontSize="4" fill="rgb(255 255 255 / 0.45)" fontFamily={MONO} letterSpacing="0.5">
            ENTRADA · 20:47:12 · CONFERIDA NA LISTA
          </text>
        </>
      )}
    </Quadro>
  );
}

function Offline() {
  return (
    <Quadro id="SAÚDE DAS CÂMERAS" hora="60/60" alerta scan={false}>
      {() => (
        <>
          {[0, 1, 2, 3].map((i) => (
            <g key={i} transform={`translate(${10 + (i % 2) * 72} ${13 + Math.floor(i / 2) * 37})`}>
              <rect width="68" height="33" fill={i === 3 ? "rgb(255 99 67 / 0.06)" : "rgb(95 211 255 / 0.04)"} stroke={i === 3 ? Q : "rgb(255 255 255 / 0.18)"} strokeOpacity={i === 3 ? 0.7 : 1} strokeWidth="0.6" />
              {i === 3 ? (
                <g className="df-pisca" style={v({ "--dur": "1.2s" })}>
                  <path d="M28 9l12 11M40 9L28 20" stroke={Q} strokeWidth="1.3" />
                  <text x="34" y="28.5" textAnchor="middle" fontSize="4.6" fill={Q} fontFamily={MONO} letterSpacing="0.8">
                    OFFLINE · 0:41
                  </text>
                </g>
              ) : (
                <>
                  <path d="M6 27l12-9 10 5 12-11 20 13" stroke="rgb(95 211 255 / 0.5)" strokeWidth="0.7" />
                  <circle cx="61" cy="6" r="1.4" fill={C} />
                  <text x="5" y="8" fontSize="3.4" fill="rgb(255 255 255 / 0.4)" fontFamily={MONO}>{`CAM 0${i + 1}`}</text>
                </>
              )}
            </g>
          ))}
        </>
      )}
    </Quadro>
  );
}

function Relatorio() {
  return (
    <Quadro id="RELATÓRIO SEMANAL" hora="SEG–DOM" scan={false}>
      {() => (
        <>
          <rect x="40" y="13" width="80" height="70" stroke="rgb(255 255 255 / 0.4)" strokeWidth="0.6" />
          <rect x="48" y="20" width="40" height="4" fill="#fff" fillOpacity="0.6" />
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i}>
              <rect x="48" y={33 + i * 9} width="16" height="3.5" fill="rgb(255 255 255 / 0.16)" />
              <rect x="68" y={33 + i * 9} width={[44, 30, 38, 18, 26][i]} height="3.5" fill={i === 0 ? C : "rgb(255 255 255 / 0.3)"} className="ap-linha-x" />
            </g>
          ))}
        </>
      )}
    </Quadro>
  );
}

const CENAS: Record<NomeIA, () => ReactNode> = { fogo: Fogo, placas: Placas, busca: Busca, briga: Briga, cerca: Cerca, caida: Caida, restricao: Restricao, offline: Offline, relatorio: Relatorio };

export function IlustraIA({ nome }: { nome: NomeIA }) {
  const Cena = CENAS[nome];
  return <Cena />;
}
