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
    <g>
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

      {/* banheiros: uso e limpeza */}
      <Camada ligada={camadas.banheiros}>
        <Uso x={790} y={205} nome="WC 1" />
        <Uso x={705} y={480} nome="WC 2" atraso={-4.5} />
      </Camada>
    </g>
  );
}

/** Indicador de uso do banheiro: barra que enche e aviso de limpeza. */
function Uso({ x, y, nome, atraso = 0 }: { x: number; y: number; nome: string; atraso?: number }) {
  const s = { animationDelay: `${atraso}s` };
  return (
    <g>
      <rect x={x} y={y} width="90" height="34" fill="rgb(5 6 8 / 0.92)" stroke="rgb(255 255 255 / 0.25)" />
      <text x={x + 8} y={y + 13} fontSize="9" letterSpacing="1.4" fill="rgb(255 255 255 / 0.6)">
        {nome} · USO
      </text>
      <rect x={x + 8} y={y + 20} width="74" height="6" fill="rgb(255 255 255 / 0.08)" />
      <rect x={x + 8} y={y + 20} width="74" height="6" fill={C} className="df-enche" style={s} />
      <g className="df-aviso" style={s}>
        <rect x={x} y={y + 38} width="118" height="20" fill={Q} fillOpacity="0.14" stroke={Q} strokeOpacity="0.7" />
        <text x={x + 8} y={y + 52} fontSize="9.5" letterSpacing="1" fill="#fff">
          LIMPEZA ACIONADA
        </text>
      </g>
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
        <Placa x={166} y={626} placa="QYA4F21" texto="ENTRADA 14:32 · LIBERADO" />
        <Placa x={380} y={626} placa="PEX7B09" texto="SAÍDA 14:35 · 2H11 NO LOCAL" />
        <g>
          <rect x="10" y="420" width="134" height="58" fill={Q} fillOpacity="0.1" stroke={Q} strokeOpacity="0.8" className="ap-respira" />
          <text x="18" y="437" fontSize="8.5" letterSpacing="0.8" fill="rgb(255 255 255 / 0.7)">
            LISTA DE RESTRIÇÃO
          </text>
          <text x="18" y="454" fontSize="12.5" fill="#fff">
            KLM2C33
          </text>
          <text x="18" y="469" fontSize="9" fill={Q}>
            ALERTA ENVIADO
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
      { id: "calor", nome: "Mapa de calor", cor: Q },
      { id: "fluxo", nome: "Fluxo de pessoas", cor: C },
      { id: "pouco", nome: "Pouco movimento", cor: "#ffffff" },
      { id: "aglomeracao", nome: "Aglomeração", cor: Q },
      { id: "busca", nome: "Busca visual", cor: C },
      { id: "banheiros", nome: "Uso dos banheiros", cor: C },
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

const TODAS = Object.fromEntries(PISOS.flatMap((p) => p.camadas.map((c) => [c.id, true])));

export function SimulacaoPlantas() {
  const [piso, setPiso] = useState<"piso1" | "subsolo">("piso1");
  const [camadas, setCamadas] = useState<Record<string, boolean>>(TODAS);
  const atual = PISOS.find((p) => p.id === piso)!;
  const alterna = (id: string) => setCamadas((c) => ({ ...c, [id]: !c[id] }));

  return (
    <div className="grid gap-[clamp(1rem,2.4vh,1.75rem)] lg:grid-cols-[minmax(15rem,0.28fr)_1fr] lg:items-start lg:gap-x-[2.5vw]">
      {/* controles */}
      <div className="flex flex-col gap-[clamp(0.9rem,2.2vh,1.5rem)]">
        <div role="tablist" aria-label="Escolha o piso" className="flex gap-2">
          {PISOS.map((p) => (
            <button key={p.id} type="button" role="tab" aria-selected={piso === p.id} aria-controls="df-planta" onClick={() => setPiso(p.id)} className="df-botao flex-1 justify-center">
              {p.nome}
            </button>
          ))}
        </div>
        <div>
          <p className="df-mono mb-2.5 text-[0.68rem] text-white/45">Camadas · toque para ligar e desligar</p>
          <ul className="grid grid-cols-2 gap-2 lg:grid-cols-1">
            {atual.camadas.map((c) => (
              <li key={c.id}>
                <button type="button" aria-pressed={camadas[c.id]} onClick={() => alterna(c.id)} className="df-botao w-full">
                  <span className="df-ponto" style={{ background: c.cor }} />
                  <span className="truncate">{c.nome}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <ul className="hidden gap-2 text-[0.78rem] leading-snug text-white/55 lg:grid">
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

      {/* planta */}
      <div className="min-w-0">
        <div className="relative border border-white/10 bg-[#050607]">
          <div className="df-rolagem" id="df-planta" role="tabpanel" aria-label={`Planta do ${atual.nome} com as camadas da IA`}>
            <svg viewBox="0 0 1000 680" className="df-planta block h-auto w-full min-w-[46rem] lg:max-h-[calc(100svh-19rem)] lg:min-w-0" fill="none" role="img" aria-label={`Simulação ilustrativa da planta do ${atual.nome}`}>
              <Defs />
              {piso === "piso1" ? <Piso1 camadas={camadas} /> : <Subsolo camadas={camadas} />}
            </svg>
          </div>
          {/* cantos do visor */}
          <span aria-hidden className="pointer-events-none absolute left-2 top-2 h-3 w-3 border-l border-t border-white/40" />
          <span aria-hidden className="pointer-events-none absolute right-2 top-2 h-3 w-3 border-r border-t border-white/40" />
          <span aria-hidden className="pointer-events-none absolute bottom-2 left-2 h-3 w-3 border-b border-l border-white/40" />
          <span aria-hidden className="pointer-events-none absolute bottom-2 right-2 h-3 w-3 border-b border-r border-white/40" />
          <span className="df-mono pointer-events-none absolute right-4 top-3 flex items-center gap-2 text-[0.62rem] text-white/70">
            <span className="relative flex h-1.5 w-1.5">
              <span className="ap-onda absolute inset-0 rounded-full bg-[#5FD3FF]" />
              <span className="relative h-1.5 w-1.5 rounded-full bg-[#5FD3FF]" />
            </span>
            {atual.nome}
          </span>
        </div>
        <p className="df-mono mt-2 text-[0.62rem] text-white/40 lg:hidden">← Arraste para ver a planta inteira →</p>
        <p className="mt-3 inline-flex items-center gap-2.5 border border-[#FF6343]/50 bg-[#FF6343]/[0.08] px-3 py-2 text-[clamp(0.78rem,min(0.9vw,1.7vh),0.95rem)] text-white/90">
          <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#FF6343]" />
          Simulação ilustrativa – posições reais definidas após o mapeamento das câmeras
        </p>
      </div>
    </div>
  );
}
