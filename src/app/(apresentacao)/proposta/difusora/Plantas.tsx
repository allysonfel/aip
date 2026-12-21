"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";

/*
 * Plantas do Shopping Difusora redesenhadas em vetor (referência de formato:
 * plantas públicas do 1º piso e do subsolo) com as camadas da IA por cima.
 * Sem câmeras desenhadas: tudo em zonas, porque as posições reais saem do
 * mapeamento. Coordenadas no viewBox 1000 × 680 (a faixa de baixo fica para as
 * etiquetas das entradas).
 */

const C = "#5FD3FF"; // visão da IA
const Q = "#FF6343"; // atenção (alertas, calor alto)
const LOJA = "#101418";
const LINHA = "rgb(255 255 255 / 0.16)";
const PISO = "#07090b";
const ROTULO = "rgb(255 255 255 / 0.38)";

type Ret = [number, number, number, number];

/* ------------------------------ contadores "ao vivo" ------------------------------ */

/** Número que sobe aos poucos (sensação de tempo real), igual no servidor e no navegador. */
function useVivo(base: number, passo: number, intervalo = 2200) {
  const [n, setN] = useState(base);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let k = 0;
    const id = window.setInterval(() => {
      k += 1;
      setN((v) => v + 1 + ((k * 7) % passo));
    }, intervalo);
    return () => window.clearInterval(id);
  }, [passo, intervalo]);
  return n;
}

/* ------------------------------ peças de desenho ------------------------------ */

function Lojas({ ret, rotulos = {} }: { ret: Ret[]; rotulos?: Record<number, string> }) {
  return (
    <g>
      {ret.map(([x, y, w, h], i) => (
        <g key={i}>
          <rect x={x + 1.5} y={y + 1.5} width={w - 3} height={h - 3} fill={LOJA} stroke={LINHA} strokeWidth="1" />
          {rotulos[i] && (
            <text x={x + w / 2} y={y + h / 2 + 4} textAnchor="middle" fontSize="11" letterSpacing="2" fill={ROTULO}>
              {rotulos[i]}
            </text>
          )}
        </g>
      ))}
    </g>
  );
}

function Escada({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const degraus = Math.floor(h / 9);
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="#0d1115" stroke="rgb(255 255 255 / 0.3)" strokeWidth="1" />
      {Array.from({ length: degraus }, (_, i) => (
        <line key={i} x1={x + 4} x2={x + w - 4} y1={y + 6 + i * 9} y2={y + 6 + i * 9} stroke="rgb(255 255 255 / 0.18)" />
      ))}
      <path d={`M${x + w / 2} ${y + h - 10}V${y + 12}m-5 6 5-6 5 6`} stroke="rgb(255 255 255 / 0.55)" strokeWidth="1.2" fill="none" />
    </g>
  );
}

/** Ícone minimalista de banheiro (duas figuras). */
function IconeWC({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke="rgb(255 255 255 / 0.7)" strokeWidth="1.2" fill="none" strokeLinecap="round">
      <circle cx="-6" cy="-6" r="2.2" />
      <path d="M-6 -2v9M-9 1h6" />
      <circle cx="6" cy="-6" r="2.2" />
      <path d="M6 -2l-3.5 7h7z M6 5v3" />
    </g>
  );
}

function IconeEscada({ x, y }: { x: number; y: number }) {
  return (
    <path transform={`translate(${x} ${y})`} d="M-8 6h4v-4h4v-4h4v-4h4" stroke="rgb(255 255 255 / 0.6)" strokeWidth="1.2" fill="none" />
  );
}

function Entrada({ x, y, lado, nome }: { x: number; y: number; lado: "baixo" | "direita" | "cima"; nome: string }) {
  const rot = lado === "baixo" ? 0 : lado === "direita" ? -90 : 180;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <line x1="-22" x2="22" y1="0" y2="0" stroke={PISO} strokeWidth="5" />
      <path d="M-22 0h-6M22 0h6" stroke="rgb(255 255 255 / 0.45)" strokeWidth="2" />
      <path d="M-6 16l6-6 6 6" stroke="rgb(255 255 255 / 0.5)" strokeWidth="1.2" fill="none" />
      <text x="0" y="30" textAnchor="middle" fontSize="9.5" letterSpacing="1.5" fill={ROTULO} transform={lado === "cima" ? "rotate(180 0 26)" : undefined}>
        {nome}
      </text>
    </g>
  );
}

/** Balão de informação das camadas (caixa reta com borda colorida). */
function Etiqueta({ x, y, w, titulo, valor, cor = C, alinhar = "esquerda" }: { x: number; y: number; w: number; titulo: string; valor: ReactNode; cor?: string; alinhar?: "esquerda" | "direita" }) {
  const x0 = alinhar === "direita" ? x - w : x;
  return (
    <g className="df-so-desktop">
      <rect x={x0} y={y} width={w} height="38" fill="rgb(5 6 8 / 0.92)" stroke={cor} strokeOpacity="0.55" />
      <rect x={x0} y={y} width="3" height="38" fill={cor} />
      <text x={x0 + 12} y={y + 15} fontSize="9" letterSpacing="1.6" fill="rgb(255 255 255 / 0.55)">
        {titulo}
      </text>
      <text x={x0 + 12} y={y + 30} fontSize="12.5" fill="#fff">
        {valor}
      </text>
    </g>
  );
}

/** Marcador numerado: no celular substitui as etiquetas (a lista fica embaixo do mapa). */
function Marcador({ x, y, n, cor = C }: { x: number; y: number; n: number; cor?: string }) {
  return (
    <g className="df-so-celular">
      <circle cx={x} cy={y} r="30" fill={cor} stroke="#050607" strokeWidth="5" />
      <text x={x} y={y + 13} textAnchor="middle" fontSize="38" fontWeight="600" fill="#050607">
        {n}
      </text>
    </g>
  );
}

/** Caixa de detecção (cantos). */
function Cantos({ x, y, w, h, cor = C, t = 8 }: { x: number; y: number; w: number; h: number; cor?: string; t?: number }) {
  const r = x + w;
  const b = y + h;
  return <path d={`M${x} ${y + t}V${y}h${t} M${r - t} ${y}h${t}v${t} M${r} ${b - t}v${t}h-${t} M${x + t} ${b}h-${t}v-${t}`} stroke={cor} strokeWidth="1.6" fill="none" />;
}

/** Pessoas (pontos) que se deslocam devagar dentro de uma área. */
function Multidao({ cx, cy, rx, ry, n, cor = "#fff", semente = 1 }: { cx: number; cy: number; rx: number; ry: number; n: number; cor?: string; semente?: number }) {
  const pontos = Array.from({ length: n }, (_, i) => {
    const a = (i * 137.508 + semente * 41) * (Math.PI / 180);
    const r = Math.sqrt(((i * 53 + semente * 17) % 97) / 97);
    return { x: Math.round((cx + Math.cos(a) * rx * r) * 10) / 10, y: Math.round((cy + Math.sin(a) * ry * r) * 10) / 10, dx: ((i * 7) % 9) - 4, dy: ((i * 5) % 7) - 3, dur: 4 + ((i * 3) % 5) };
  });
  return (
    <g>
      {pontos.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="2.3" fill={cor} fillOpacity="0.85" className="ap-deriva" style={{ "--dx": `${p.dx}px`, "--dy": `${p.dy}px`, "--dur": `${p.dur}s`, "--atraso": `${(i % 6) * -0.7}s` } as CSSProperties} />
      ))}
    </g>
  );
}

/** Mancha de calor: gradiente radial que "respira". */
function Calor({ x, y, r, forte = false, atraso = 0 }: { x: number; y: number; r: number; forte?: boolean; atraso?: number }) {
  return <circle cx={x} cy={y} r={r} fill={forte ? "url(#df-calor-forte)" : "url(#df-calor)"} className="ap-respira" style={{ animationDelay: `${atraso}s`, animationDuration: forte ? "3.4s" : "4.6s" }} />;
}

/** Contador de fluxo: seta tracejada andando + rótulo com número ao vivo. */
function Contador({ x, y, d, titulo, base, passo, w = 128, alinhar = "esquerda", ex, ey }: { x: number; y: number; d: string; titulo: string; base: number; passo: number; w?: number; alinhar?: "esquerda" | "direita"; ex: number; ey: number }) {
  const n = useVivo(base, passo);
  return (
    <g>
      <path d={d} stroke={C} strokeWidth="2" fill="none" className="df-fluxo" />
      <circle cx={x} cy={y} r="4" fill={C} />
      <circle cx={x} cy={y} r="4" fill="none" stroke={C} className="ap-onda" />
      <Etiqueta x={ex} y={ey} w={w} titulo={titulo} valor={`${n.toLocaleString("pt-BR")} pessoas hoje`} alinhar={alinhar} />
    </g>
  );
}

function Camada({ ligada, children }: { ligada: boolean; children: ReactNode }) {
  return (
    <g className="df-camada" data-ligada={ligada}>
      {children}
    </g>
  );
}

function Defs() {
  return (
    <defs>
      <radialGradient id="df-calor">
        <stop offset="0" stopColor={C} stopOpacity="0.7" />
        <stop offset="0.55" stopColor={C} stopOpacity="0.22" />
        <stop offset="1" stopColor={C} stopOpacity="0" />
      </radialGradient>
      <radialGradient id="df-calor-forte">
        <stop offset="0" stopColor={Q} stopOpacity="0.9" />
        <stop offset="0.35" stopColor="#FFB547" stopOpacity="0.5" />
        <stop offset="0.7" stopColor={C} stopOpacity="0.2" />
        <stop offset="1" stopColor={C} stopOpacity="0" />
      </radialGradient>
      <pattern id="df-hachura" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="8" stroke="rgb(255 255 255 / 0.22)" strokeWidth="1.4" />
      </pattern>
      <pattern id="df-grade" width="20" height="20" patternUnits="userSpaceOnUse">
        <path d="M20 0H0V20" fill="none" stroke="rgb(95 211 255 / 0.05)" />
      </pattern>
    </defs>
  );
}

/* ------------------------------ 1º piso ------------------------------ */

const P1_LOJAS: Ret[] = [
  // topo
  [40, 80, 110, 70], [150, 80, 100, 70], [250, 80, 110, 70],
  [360, 40, 90, 80], [450, 40, 110, 80], [560, 40, 80, 80], [640, 40, 80, 80], [720, 40, 80, 80], [800, 40, 70, 80], [870, 40, 70, 80],
  // coluna esquerda
  [40, 170, 72, 60], [40, 230, 72, 66],
  // ilha central (8 × 2)
  ...Array.from({ length: 16 }, (_, i): Ret => [180 + (i % 8) * 58.75, 225 + Math.floor(i / 8) * 70, 58.75, 70]),
  // base
  [160, 440, 85, 145], [245, 440, 85, 145], [330, 440, 310, 145], [640, 470, 60, 115],
  // coluna direita
  [880, 262, 88, 68], [880, 330, 88, 70], [880, 400, 88, 60], [880, 460, 88, 60], [880, 520, 88, 65],
];
const P1_ANCORA = 30; // índice da loja âncora
const P1_QUIOSQUES: Ret[] = [
  ...[190, 270, 350, 430, 510, 590].map((x): Ret => [x, 176, 50, 24]),
  ...[210, 300, 390, 480, 570].map((x): Ret => [x, 390, 50, 22]),
  [676, 160, 26, 38], [808, 160, 26, 38], [676, 382, 26, 38], [808, 382, 26, 38],
];

function Piso1({ camadas }: { camadas: Record<string, boolean> }) {
  return (
    <g>
      {/* estrutura */}
      <path d="M40 80H360V40H940V250H968V585H40Z" fill={PISO} stroke="rgb(255 255 255 / 0.55)" strokeWidth="1.6" />
      <path d="M40 80H360V40H940V250H968V585H40Z" fill="url(#df-grade)" />
      <Lojas ret={P1_LOJAS} rotulos={{ [P1_ANCORA]: "LOJA ÂNCORA" }} />
      <Lojas ret={P1_QUIOSQUES} />
      <Escada x={700} y={232} w={28} h={128} />
      <Escada x={752} y={212} w={28} h={128} />
      {/* banheiros */}
      <rect x="860" y="138" width="80" height="54" fill="#0d1115" stroke="rgb(255 255 255 / 0.3)" />
      <IconeWC x={900} y={166} />
      <rect x="705" y="430" width="90" height="46" fill="#0d1115" stroke="rgb(255 255 255 / 0.3)" />
      <IconeWC x={750} y={455} />
      {/* praça de eventos */}
      <rect x="46" y="318" width="92" height="262" fill="none" stroke="rgb(255 255 255 / 0.28)" strokeDasharray="3 5" />
      <text x="70" y="400" textAnchor="middle" fontSize="10.5" letterSpacing="2.4" fill={ROTULO} transform="rotate(-90 70 400)">
        PRAÇA DE EVENTOS
      </text>
      <IconeEscada x={260} y={60} />
      <IconeEscada x={655} y={505} />
      <Entrada x={100} y={585} lado="baixo" nome="ENTRADA 1" />
      <Entrada x={940} y={212} lado="direita" nome="" />
      <text x="934" y="244" textAnchor="end" fontSize="9.5" letterSpacing="1.5" fill={ROTULO}>
        ENTRADA 2
      </text>
      <Entrada x={790} y={585} lado="baixo" nome="ENTRADA 3" />
      <text x="742" y="380" textAnchor="middle" fontSize="9" letterSpacing="1.5" fill={ROTULO}>
        ESCADAS ROLANTES
      </text>

      {/* fumaça e incêndio: bombeiros notificados */}
      <Camada ligada={camadas.incendio}>
        <circle cx="202" cy="512" r="30" fill="url(#df-calor-forte)" className="ap-respira" />
        <circle cx="196" cy="490" r="12" fill="rgb(255 255 255 / 0.16)" className="ap-respira" />
        <circle cx="210" cy="480" r="9" fill="rgb(255 255 255 / 0.12)" className="ap-respira" style={{ animationDelay: "1.2s" }} />
        <path d="M202 530c-12-6-10-16-3-24 0 6 3 8 6 8-2-8 3-14 8-18-2 8 6 12 6 20 0 8-6 12-17 14z" fill={Q} className="df-pisca" style={{ "--dur": "1.4s" } as CSSProperties} />
        <Cantos x={176} y={470} w={52} h={66} cor={Q} />
        <circle cx="202" cy="505" r="34" fill="none" stroke={Q} className="ap-onda" />
        <path d="M228 520H340" stroke={Q} strokeOpacity="0.6" className="df-so-desktop" />
        <Etiqueta x={340} y={540} w={214} titulo="FUMAÇA DETECTADA · 21:08" valor="Bombeiros notificados" cor={Q} />
      </Camada>

      {/* mapa de calor */}
      <Camada ligada={camadas.calor}>
        <Calor x={430} y={150} r={70} forte />
        <Calor x={580} y={148} r={64} forte atraso={0.8} />
        <Calor x={745} y={300} r={78} forte atraso={1.4} />
        <Calor x={290} y={150} r={54} atraso={0.4} />
        <Calor x={665} y={300} r={50} atraso={1.1} />
        <Calor x={430} y={426} r={56} atraso={0.6} />
        <Calor x={840} y={230} r={52} atraso={1.8} />
        <Calor x={830} y={520} r={46} atraso={2.2} />
        <Calor x={120} y={500} r={40} atraso={1.2} />
      </Camada>

      {/* área pouco movimentada */}
      <Camada ligada={camadas.pouco}>
        <rect x="114" y="158" width="64" height="152" fill="url(#df-hachura)" stroke="rgb(255 255 255 / 0.6)" strokeDasharray="4 4" className="ap-respira" />
        <path d="M178 234h30" stroke="rgb(255 255 255 / 0.5)" />
        <Etiqueta x={208} y={215} w={176} titulo="POUCO MOVIMENTO" valor="−38% do que a média" cor="#ffffff" />
      </Camada>

      {/* fluxo nas entradas e escadas */}
      <Camada ligada={camadas.fluxo}>
        <Contador x={100} y={575} d="M100 612V540" titulo="ENTRADA 1" base={1284} passo={4} ex={150} ey={540} w={150} />
        <Contador x={930} y={212} d="M990 212H900" titulo="ENTRADA 2" base={2016} passo={5} ex={930} ey={92} w={150} alinhar="direita" />
        <Contador x={790} y={575} d="M790 612V540" titulo="ENTRADA 3" base={1652} passo={4} ex={820} ey={540} w={150} />
        <Contador x={740} y={226} d="M714 350V240M766 330V222" titulo="ESCADAS ROLANTES" base={3410} passo={6} ex={590} ey={248} w={150} alinhar="direita" />
      </Camada>

      {/* aglomeração na praça de eventos */}
      <Camada ligada={camadas.aglomeracao}>
        <circle cx="92" cy="470" r="52" fill="none" stroke={Q} strokeOpacity="0.6" className="ap-onda" style={{ animationDuration: "3s" }} />
        <circle cx="92" cy="470" r="44" fill={Q} fillOpacity="0.07" stroke={Q} strokeOpacity="0.7" strokeDasharray="3 4" />
        <Multidao cx={92} cy={470} rx={36} ry={40} n={34} semente={3} />
        <Etiqueta x={150} y={340} w={168} titulo="AGLOMERAÇÃO" valor="86 pessoas · praça" cor={Q} />
        <path d="M150 359H130L118 420" stroke={Q} strokeOpacity="0.6" fill="none" />
      </Camada>

      {/* busca visual: criança localizada */}
      <Camada ligada={camadas.busca}>
        <path id="df-rota-busca" d="M240 150H520Q560 150 560 190V205" fill="none" stroke={C} strokeOpacity="0.35" strokeDasharray="2 5" />
        <g>
          <circle cx="560" cy="205" r="18" fill={C} fillOpacity="0.08" />
          <Cantos x={546} y={190} w={28} h={30} />
          <circle cx="560" cy="200" r="3" fill="#fff" />
          <path d="M560 204v8M555 208h10M560 212l-3 5M560 212l3 5" stroke="#fff" strokeWidth="1.4" />
          <circle cx="560" cy="205" r="20" fill="none" stroke={C} className="ap-onda" />
        </g>
        <path d="M546 196L526 166" stroke={C} strokeOpacity="0.6" />
        <Etiqueta x={330} y={128} w={196} titulo="BUSCA VISUAL · CONFIRMADA" valor="Criança localizada · 2 min" />
      </Camada>

      {/* marcadores do celular */}
      <Marcador x={604} y={188} n={1} />
      <Marcador x={236} y={460} n={2} cor={Q} />
      <Marcador x={150} y={420} n={3} cor={Q} />
      <Marcador x={146} y={234} n={4} cor="#ffffff" />
      <Marcador x={740} y={196} n={5} />
      <Marcador x={100} y={540} n={6} />
      <Marcador x={900} y={246} n={6} />
      <Marcador x={790} y={540} n={6} />
    </g>
  );
}

/* ------------------------------ subsolo ------------------------------ */

const COLUNAS = [165, 310, 375, 520];
const FILEIRAS = 17;
const VAGAS = COLUNAS.flatMap((x) => Array.from({ length: FILEIRAS }, (_, i) => ({ x, y: 70 + i * 28 })));

/** Ocupação inicial fixa (mesma no servidor e no navegador). */
const OCUPACAO_INICIAL = VAGAS.map((_, i) => (i * 37 + 11) % 100 < 68);

function useOcupacao() {
  const [ocupadas, setOcupadas] = useState(OCUPACAO_INICIAL);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let k = 0;
    const id = window.setInterval(() => {
      k += 1;
      const i = (k * 29 + 7) % VAGAS.length;
      setOcupadas((o) => o.map((v, j) => (j === i ? !v : v)));
    }, 1400);
    return () => window.clearInterval(id);
  }, []);
  return ocupadas;
}

function Carro({ x, y, cor = "rgb(255 255 255 / 0.55)" }: { x: number; y: number; cor?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-15" y="-8" width="30" height="16" rx="4" fill={cor} />
      <rect x="-6" y="-6" width="11" height="12" rx="2" fill="#07090b" fillOpacity="0.55" />
    </g>
  );
}

function Subsolo({ camadas }: { camadas: Record<string, boolean> }) {
  const ocupadas = useOcupacao();
  const livres = ocupadas.filter((o) => !o).length;
  const publico = useVivo(132, 3, 2600);
  return (
    <g>
      <path d="M150 40H960V590H150V250H120V80H150Z" fill={PISO} stroke="rgb(255 255 255 / 0.55)" strokeWidth="1.6" />
      <path d="M150 40H960V590H150V250H120V80H150Z" fill="url(#df-grade)" />
      {/* parede entre estacionamento e área comercial */}
      <path d="M595 40V300M595 340V590" stroke="rgb(255 255 255 / 0.4)" strokeWidth="1.4" />

      {/* vagas (base) */}
      {VAGAS.map((v, i) => (
        <rect key={i} x={v.x + 2} y={v.y + 2} width="61" height="24" fill="none" stroke="rgb(255 255 255 / 0.14)" />
      ))}
      {/* corredores de circulação */}
      {[270, 480].map((x) => (
        <path key={x} d={`M${x} 556V84`} stroke="rgb(255 255 255 / 0.2)" strokeDasharray="10 10" />
      ))}
      <text x="270" y="60" textAnchor="middle" fontSize="9.5" letterSpacing="1.5" fill={ROTULO}>
        ESTACIONAMENTO
      </text>

      {/* área comercial */}
      <Lojas ret={[[700, 40, 260, 130]]} rotulos={{ 0: "SUPERMERCADO" }} />
      <Lojas ret={[[720, 200, 72, 76], [720, 276, 72, 70], [810, 200, 46, 90]]} />
      <rect x="880" y="200" width="80" height="90" fill="#0d1115" stroke="rgb(255 255 255 / 0.3)" />
      <IconeEscada x={920} y={248} />
      <text x="920" y="282" textAnchor="middle" fontSize="8.5" letterSpacing="1.2" fill={ROTULO}>
        ACESSO
      </text>
      <rect x="810" y="320" width="84" height="44" fill="#0d1115" stroke="rgb(255 255 255 / 0.3)" />
      <IconeWC x={852} y={344} />
      {/* praça de eventos */}
      <rect x="607" y="120" width="88" height="350" fill="none" stroke="rgb(255 255 255 / 0.28)" strokeDasharray="3 5" />
      <text x="651" y="295" textAnchor="middle" fontSize="10.5" letterSpacing="2.4" fill={ROTULO} transform="rotate(-90 651 295)">
        PRAÇA DE EVENTOS
      </text>
      {/* áreas técnicas e de carga */}
      <rect x="607" y="498" width="128" height="88" fill="#0c0f12" stroke="rgb(255 255 255 / 0.3)" />
      <text x="671" y="546" textAnchor="middle" fontSize="9.5" letterSpacing="1.5" fill={ROTULO}>
        ÁREA TÉCNICA
      </text>
      <rect x="770" y="470" width="190" height="116" fill="#0c0f12" stroke="rgb(255 255 255 / 0.3)" />
      <text x="865" y="532" textAnchor="middle" fontSize="9.5" letterSpacing="1.5" fill={ROTULO}>
        CARGA E DESCARGA
      </text>
      {/* entradas do estacionamento */}
      <Entrada x={270} y={590} lado="baixo" nome="ENTRADA" />
      <Entrada x={480} y={590} lado="baixo" nome="SAÍDA" />

      {/* ocupação das vagas */}
      <Camada ligada={camadas.vagas}>
        {VAGAS.map((v, i) =>
          ocupadas[i] ? (
            <Carro key={i} x={v.x + 32} y={v.y + 14} />
          ) : (
            <rect key={i} x={v.x + 4} y={v.y + 4} width="57" height="20" fill={C} fillOpacity="0.12" stroke={C} strokeOpacity="0.8" />
          ),
        )}
        <Etiqueta x={36} y={268} w={110} titulo="VAGAS LIVRES" valor={`${livres} de ${VAGAS.length}`} />
      </Camada>

      {/* leitura de placas na entrada e na saída */}
      <Camada ligada={camadas.placas}>
        <g className="df-carro-entra">
          <Carro x={270} y={560} cor={C} />
        </g>
        <g className="df-carro-sai">
          <Carro x={480} y={560} cor="#ffffff" />
        </g>
        <line x1="240" y1="575" x2="300" y2="575" stroke="#fff" strokeWidth="3" className="df-cancela" />
        <line x1="450" y1="575" x2="510" y2="575" stroke="#fff" strokeWidth="3" className="df-cancela df-cancela-sai" />
        <g className="df-so-desktop">
          <Placa x={166} y={626} placa="QYA4F21" texto="ENTRADA 14:32 · LIBERADO" />
          <Placa x={380} y={626} placa="PEX7B09" texto="SAÍDA 14:35 · 2H11 NO LOCAL" />
        </g>
        <g className="df-so-desktop">
          <rect x="6" y="404" width="140" height="92" fill={Q} fillOpacity="0.1" stroke={Q} strokeOpacity="0.8" className="ap-respira" />
          <text x="14" y="421" fontSize="8.5" letterSpacing="0.8" fill="rgb(255 255 255 / 0.7)">
            LISTA DE RESTRIÇÃO
          </text>
          <text x="14" y="438" fontSize="12.5" fill="#fff">
            KLM2C33
          </text>
          <text x="14" y="455" fontSize="8.5" letterSpacing="0.6" fill={Q}>
            ALERTA ENVIADO
          </text>
          <text x="14" y="472" fontSize="8.5" letterSpacing="0.6" fill="#fff">
            ÓRGÃOS DE SEGURANÇA
          </text>
          <text x="14" y="485" fontSize="8.5" letterSpacing="0.6" fill="#fff">
            NOTIFICADOS
          </text>
        </g>
      </Camada>

      {/* cerca digital fora do horário */}
      <Camada ligada={camadas.cerca}>
        <path d="M602 492H965V594H602Z" fill={Q} fillOpacity="0.06" stroke={Q} strokeWidth="1.8" className="df-cerca" />
        <circle cx="830" cy="520" r="5" fill={Q} />
        <circle cx="830" cy="520" r="5" fill="none" stroke={Q} className="ap-onda" />
        <Etiqueta x={958} y={420} w={198} titulo="CERCA DIGITAL · 22H ÀS 6H" valor="Movimento na doca · 02:14" cor={Q} alinhar="direita" />
      </Camada>

      {/* contagem de público na praça */}
      <Camada ligada={camadas.publico}>
        <Multidao cx={651} cy={300} rx={34} ry={150} n={46} semente={7} cor={C} />
        <Etiqueta x={706} y={372} w={150} titulo="PRAÇA DE EVENTOS" valor={`${publico} pessoas agora`} />
      </Camada>
      {/* marcadores do celular */}
      <Marcador x={214} y={598} n={1} />
      <Marcador x={424} y={598} n={1} />
      <Marcador x={70} y={450} n={2} cor={Q} />
      <Marcador x={440} y={300} n={3} />
      <Marcador x={880} y={505} n={4} cor={Q} />
      <Marcador x={651} y={160} n={5} />
    </g>
  );
}

/** Leitura de placa: placa no padrão Mercosul, linha de leitura e resultado. */
function Placa({ x, y, placa, texto }: { x: number; y: number; placa: string; texto: string }) {
  return (
    <g>
      <rect x={x} y={y} width="200" height="44" fill="rgb(5 6 8 / 0.92)" stroke={C} strokeOpacity="0.55" />
      <rect x={x + 8} y={y + 8} width="84" height="28" fill="#f4f6f8" />
      <rect x={x + 8} y={y + 8} width="84" height="6" fill="#1f4fa3" />
      <text x={x + 50} y={y + 31} textAnchor="middle" fontSize="12" fontWeight="600" fill="#0a0c0e" letterSpacing="1">
        {placa}
      </text>
      <rect x={x + 8} y={y + 8} width="2" height="28" fill={C} className="df-le" style={{ "--df-le": "82px" } as CSSProperties} />
      <text x={x + 100} y={y + 19} fontSize="8.5" letterSpacing="1.2" fill="rgb(255 255 255 / 0.55)">
        {texto.split(" · ")[0]}
      </text>
      <text x={x + 100} y={y + 33} fontSize="9.5" letterSpacing="0.8" fill={C}>
        {texto.split(" · ")[1]}
      </text>
    </g>
  );
}

/* ------------------------------ simulação interativa ------------------------------ */

type DefCamada = { id: string; nome: string; cor: string };

const PISOS: { id: "piso1" | "subsolo"; nome: string; camadas: DefCamada[] }[] = [
  {
    id: "piso1",
    nome: "1º Piso",
    camadas: [
      { id: "incendio", nome: "Fumaça e incêndio", cor: Q },
      { id: "calor", nome: "Mapa de calor", cor: Q },
      { id: "fluxo", nome: "Fluxo de pessoas", cor: C },
      { id: "pouco", nome: "Pouco movimento", cor: "#ffffff" },
      { id: "aglomeracao", nome: "Aglomeração", cor: Q },
      { id: "busca", nome: "Busca visual", cor: C },
    ],
  },
  {
    id: "subsolo",
    nome: "Subsolo",
    camadas: [
      { id: "placas", nome: "Leitura de placas", cor: C },
      { id: "vagas", nome: "Vagas livres", cor: C },
      { id: "cerca", nome: "Cerca digital", cor: Q },
      { id: "publico", nome: "Público na praça", cor: C },
    ],
  },
];

/** Lista dos marcadores (celular): o que cada número mostra na planta. */
const LISTAS: Record<"piso1" | "subsolo", { n: number; cor: string; texto: string }[]> = {
  piso1: [
    { n: 1, cor: C, texto: "Busca visual: criança localizada no corredor em 2 minutos" },
    { n: 2, cor: Q, texto: "Fumaça detectada às 21:08: bombeiros notificados" },
    { n: 3, cor: Q, texto: "Aglomeração na Praça de Eventos: 86 pessoas" },
    { n: 4, cor: "#ffffff", texto: "Área pouco movimentada: 38% abaixo da média" },
    { n: 5, cor: C, texto: "Escadas rolantes: contagem de quem sobe e desce" },
    { n: 6, cor: C, texto: "Entradas 1, 2 e 3: contagem de pessoas hora a hora" },
  ],
  subsolo: [
    { n: 1, cor: C, texto: "Leitura de placas na entrada e na saída do estacionamento" },
    { n: 2, cor: Q, texto: "Placa KLM2C33 em lista de restrição: órgãos de segurança notificados" },
    { n: 3, cor: C, texto: "Vagas livres e ocupadas em tempo real" },
    { n: 4, cor: Q, texto: "Cerca digital das 22h às 6h: movimento na doca às 02:14" },
    { n: 5, cor: C, texto: "Praça de Eventos: contagem de público ao vivo" },
  ],
};

const TODAS = Object.fromEntries(PISOS.flatMap((p) => p.camadas.map((c) => [c.id, true])));

/**
 * Uma planta com todas as camadas ligadas e a legenda fixa ao lado (sem
 * cliques: a proposta também vira PDF). Um slide por piso.
 */
export function PlantaPiso({ piso }: { piso: "piso1" | "subsolo" }) {
  const atual = PISOS.find((p) => p.id === piso)!;
  return (
    <div className="grid gap-[clamp(1rem,2.4vh,1.75rem)] lg:grid-cols-[minmax(14rem,0.26fr)_1fr] lg:items-start lg:gap-x-[2.5vw]">
      <div className="flex flex-col gap-[clamp(0.9rem,2.2vh,1.5rem)]">
        <p className="df-mono border border-white/55 bg-[#1c1f22] px-4 py-2.5 text-center text-[0.75rem] text-white">{atual.nome}</p>
        <div>
          <p className="df-mono mb-2.5 text-[0.68rem] text-white/45">Camadas da IA</p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2.5 lg:grid-cols-1">
            {atual.camadas.map((c) => (
              <li key={c.id} className="df-mono flex items-center gap-2.5 text-[0.7rem] text-white/85">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: c.cor }} />
                {c.nome}
              </li>
            ))}
          </ul>
        </div>
        <ul className="grid gap-2 border-t border-white/10 pt-4 text-[0.78rem] leading-snug text-white/55">
          <li className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 shrink-0" style={{ background: C }} />
            Leitura da IA (fluxo, contagem, busca)
          </li>
          <li className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 shrink-0" style={{ background: Q }} />
            Atenção (alerta, calor alto, cerca)
          </li>
        </ul>
      </div>

      <div className="min-w-0">
        <div className="relative border border-white/10 bg-[#050607]">
          <div>
            <svg viewBox="0 0 1000 680" className="df-planta block h-auto w-full lg:max-h-[calc(100svh-19rem)]" fill="none" role="img" aria-label={`Simulação ilustrativa da planta do ${atual.nome} com as camadas da IA`}>
              <Defs />
              {piso === "piso1" ? <Piso1 camadas={TODAS} /> : <Subsolo camadas={TODAS} />}
            </svg>
          </div>
          <span aria-hidden className="pointer-events-none absolute left-2 top-2 h-3 w-3 border-l border-t border-white/40" />
          <span aria-hidden className="pointer-events-none absolute right-2 top-2 h-3 w-3 border-r border-t border-white/40" />
          <span aria-hidden className="pointer-events-none absolute bottom-2 left-2 h-3 w-3 border-b border-l border-white/40" />
          <span aria-hidden className="pointer-events-none absolute bottom-2 right-2 h-3 w-3 border-b border-r border-white/40" />
          <span className="df-mono pointer-events-none absolute right-4 top-3 hidden items-center gap-2 text-[0.62rem] text-white/70 md:flex">
            <span className="relative flex h-1.5 w-1.5">
              <span className="ap-onda absolute inset-0 rounded-full bg-[#5FD3FF]" />
              <span className="relative h-1.5 w-1.5 rounded-full bg-[#5FD3FF]" />
            </span>
            {atual.nome}
          </span>
        </div>
        <ol className="mt-3 grid gap-2 md:hidden">
          {LISTAS[piso].map((l) => (
            <li key={l.n} className="flex items-start gap-3 text-[0.9rem] leading-snug text-white/85">
              <span className="df-mono flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[0.75rem] font-semibold text-[#050607]" style={{ background: l.cor }}>
                {l.n}
              </span>
              {l.texto}
            </li>
          ))}
          {piso === "piso1" && (
            <li className="flex items-start gap-3 text-[0.9rem] leading-snug text-white/85">
              <span aria-hidden className="h-6 w-6 shrink-0 rounded-full" style={{ background: "radial-gradient(circle, #FF6343 0%, #FFB547 45%, rgb(95 211 255 / 0.3) 100%)" }} />
              Mapa de calor: onde o público circula e para
            </li>
          )}
        </ol>
        <p className="mt-3 inline-flex items-center gap-2.5 border border-[#FF6343]/50 bg-[#FF6343]/[0.08] px-3 py-2 text-[clamp(0.78rem,min(0.9vw,1.7vh),0.95rem)] text-white/90">
          <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF6343]" />
          Simulação ilustrativa – posições reais definidas após o mapeamento das câmeras
        </p>
      </div>
    </div>
  );
}
