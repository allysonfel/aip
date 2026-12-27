import type { CSSProperties, ReactNode } from "react";
import { EMPRESARIAL, RESIDENCIAL, RURAL, URBANA, type Cena, type Pt } from "./dados";
import { COR, Arvore, Caixa, Caminhao, Camera, Carro, CercaArame, CercaChao, CercaCortina, Chao, Cone, Defs, Galpao, LinhaChao, LuzChao, Muro, Poste, enquadrar, p, ret } from "./motor";

/*
 * As quatro cenas de "Para cada ambiente", à noite, com a mesma luz, o mesmo
 * ângulo e as mesmas cores. A cerca digital fecha cada contorno, e as câmeras
 * estão nos pontos conferidos em dados.ts (cobertura de cerca, entradas e áreas).
 */

const cam = (cena: Cena, id: string, rotulo = false) => {
  const c = cena.cameras.find((x) => x.id === id)!;
  return <Camera key={id} cam={c} rotulo={rotulo} />;
};

function Seguranca({ id, cena, fase }: { id: string; cena: Cena; fase: "chao" | "cortina" }) {
  if (fase === "chao")
    return (
      <>
        {cena.cameras.map((c) => (
          <Cone key={c.id} cena={id} cam={c} />
        ))}
        {cena.cercas.map((c, i) => (
          <CercaChao key={i} contorno={c} />
        ))}
      </>
    );
  return (
    <>
      {cena.cercas.map((c, i) => (
        <CercaCortina key={i} id={id} contorno={c} />
      ))}
    </>
  );
}

function Moldura({ id, alt, viewBox, children }: { id: string; alt: string; viewBox: string; children: ReactNode }) {
  const [x, y, w, h] = viewBox.split(" ").map(Number);
  return (
    <svg viewBox={viewBox} role="img" aria-label={alt} className="block h-auto w-full">
      <Defs id={id} />
      <rect x={x} y={y} width={w} height={h} fill={COR.fundo} />
      {children}
    </svg>
  );
}

/** Carro andando numa via (animação em CSS; parado com "menos movimento"). */
function CarroAndando({ id, de, eixo, sentido, cor, dur, atraso }: { id: string; de: Pt; eixo: "x" | "y"; sentido: 1 | -1; cor: number; dur: number; atraso: number }) {
  const dist = 120 * sentido;
  const [dx, dy] = eixo === "x" ? [dist * 0.866, dist * 0.5] : [-dist * 0.866, dist * 0.5];
  return (
    <g className="f3-carro" style={{ "--dx": `${dx}px`, "--dy": `${dy}px`, animationDuration: `${dur}s`, animationDelay: `${-atraso}s` } as CSSProperties}>
      <Carro id={id} x={de[0]} y={de[1]} eixo={eixo} frente={sentido} cor={cor} farol />
    </g>
  );
}

/* ---------- Urbana: praça, prédio público e entrada da cidade ---------- */

const VB_URBANA = enquadrar([[-12, 20], [-12, 36], [8, 58], [36, 60], [74, 58], [78, 2, 20], [40, -2, 22], [10, 0, 14]], 3);

export function CenaUrbana({ id, alt }: { id: string; alt: string }) {
  const c = URBANA;
  const quadras: [number, number, number, number, number, number][] = [
    [-8, 4, 14, 15, 11, 1],
    [8, 2, 13, 17, 19, 2],
    [23, 5, 12, 14, 8, 3],
    [47, 3, 13, 16, 14, 4],
    [62, 4, 12, 15, 9, 5],
  ];
  return (
    <Moldura id={id} alt={alt} viewBox={VB_URBANA}>
      <Chao contorno={ret(-60, -40, 120, 100)} fill={COR.chao} />
      <Chao contorno={ret(38, -40, 44, 100)} fill={COR.rua} />
      <Chao contorno={ret(-60, 22.6, 120, 32.4)} fill={COR.calcada} />
      <Chao contorno={ret(-60, 24, 120, 31)} fill={COR.rua} />
      <LinhaChao de={[-60, 27.5]} ate={[120, 27.5]} tracejado="2 2" cor="rgb(255 255 255 / 0.25)" largura={0.15} />
      <LinhaChao de={[41, -40]} ate={[41, 22.6]} tracejado="2 2" cor="rgb(255 255 255 / 0.2)" largura={0.15} />
      <LinhaChao de={[41, 32.4]} ate={[41, 100]} tracejado="2 2" cor="rgb(255 255 255 / 0.2)" largura={0.15} />
      {/* praça */}
      <Chao contorno={ret(46, 34, 72, 56)} fill={`url(#${id}-grama)`} />
      <LinhaChao de={[46, 34]} ate={[72, 56]} cor={COR.piso} largura={1.4} />
      <LinhaChao de={[72, 34]} ate={[46, 56]} cor={COR.piso} largura={1.4} />
      <LinhaChao de={[59, 34]} ate={[59, 56]} cor={COR.piso} largura={1.4} />
      {/* largo do prédio público */}
      <Chao contorno={ret(5, 35, 35, 56)} fill={COR.piso} />
      {[[10, 23], [24, 23], [52, 23], [66, 23], [10, 32], [30, 32], [52, 32], [66, 32], [59, 45], [20, 53]].map(([x, y], i) => (
        <LuzChao key={i} id={id} x={x} y={y} r={6} />
      ))}

      <Seguranca id={id} cena={c} fase="chao" />

      {quadras.map(([x, y, w, d, h, s]) => (
        <Caixa key={s} x={x} y={y} w={w} d={d} h={h} janelas={{ linhas: 6, colunas: 4, passo: 3, acesas: 0.45, semente: s }} />
      ))}
      {[[4, 22], [30, 22], [56, 22], [70, 22]].map(([x, y], i) => (
        <Arvore key={i} id={id} x={x} y={y} r={1.5} h={4} />
      ))}
      {[[10, 23], [24, 23], [52, 23], [66, 23]].map(([x, y], i) => (
        <Poste key={i} x={x} y={y} />
      ))}

      {/* trânsito na avenida e na transversal */}
      <CarroAndando id={id} de={[-40, 25.8]} eixo="x" sentido={1} cor={0} dur={14} atraso={2} />
      <CarroAndando id={id} de={[-40, 25.8]} eixo="x" sentido={1} cor={3} dur={14} atraso={9} />
      <CarroAndando id={id} de={[90, 29.2]} eixo="x" sentido={-1} cor={2} dur={16} atraso={5} />
      <CarroAndando id={id} de={[90, 29.2]} eixo="x" sentido={-1} cor={5} dur={16} atraso={12.5} />
      <CarroAndando id={id} de={[42.5, -40]} eixo="y" sentido={1} cor={1} dur={13} atraso={4} />

      {/* portal da entrada da cidade */}
      <Caixa x={-1.5} y={21.8} w={1.2} d={1.2} h={6} tons={["#30353d", "#20242a", "#16191d"]} />
      <Caixa x={-1.5} y={21.8} w={1.2} d={11.4} h={0.9} z={6} tons={["#30353d", "#20242a", "#16191d"]} />
      <Caixa x={-1.5} y={32} w={1.2} d={1.2} h={6} tons={["#30353d", "#20242a", "#16191d"]} />
      {cam(c, "09")}
      {cam(c, "10")}
      {cam(c, "11")}

      {/* prédio público com colunata e escadaria */}
      {cam(c, "05")}
      {cam(c, "06")}
      <Caixa x={8} y={37} w={24} d={11} h={9} tons={["#2a2f36", "#1d2026", "#14171a"]} janelas={{ linhas: 2, colunas: 6, base: 1.6, passo: 3.6, acesas: 0.5, semente: 9, faces: ["x"] }} />
      <Caixa x={7.5} y={36.5} w={25} d={12.2} h={0.9} z={9} tons={["#30353d", "#22262c", "#181b1f"]} />
      {Array.from({ length: 8 }, (_, i) => (
        <Caixa key={i} x={9.4 + i * 3} y={48.4} w={0.7} d={0.7} h={7.4} z={1.2} tons={["#3a3f47", "#2b3037", "#1f2328"]} contorno={false} />
      ))}
      <Caixa x={8} y={48} w={24} d={1.6} h={1.2} tons={["#2c3138", "#1f2328", "#16191d"]} />
      <Caixa x={10} y={49.6} w={20} d={1.4} h={0.6} tons={["#2c3138", "#1f2328", "#16191d"]} />
      <Caixa x={18.4} y={48.2} w={3.2} d={0.2} h={2.8} z={1.2} tons={[COR.janela, COR.janela, COR.janela]} contorno={false} />

      {/* praça: árvores, quiosque e bancos */}
      {cam(c, "01")}
      {cam(c, "02")}
      {[[49, 37], [55, 36], [65, 36.5], [70, 40], [48.5, 46], [69.5, 49], [52, 53.5], [66, 53.5]].map(([x, y], i) => (
        <Arvore key={i} id={id} x={x} y={y} r={1.7} h={4.4} />
      ))}
      <ellipse cx={p(59, 45)[0]} cy={p(59, 45)[1]} rx="3" ry="1.7" fill="#0f2632" stroke="rgb(255 255 255 / 0.2)" strokeWidth="0.12" />
      <Caixa x={58.4} y={44.4} w={1.2} d={1.2} h={1.6} tons={["#3a3f47", "#2b3037", "#1f2328"]} contorno={false} />
      <Poste x={59} y={41.5} h={5} />
      {cam(c, "07")}
      {cam(c, "08")}
      {cam(c, "03")}
      {cam(c, "04")}
      {[[12, 32], [30, 32], [52, 32], [66, 32]].map(([x, y], i) => (
        <Poste key={i} x={x} y={y} />
      ))}

      <Seguranca id={id} cena={c} fase="cortina" />
    </Moldura>
  );
}

/* ---------- Empresarial: galpão/loja, estacionamento, doca e portão ---------- */

const VB_EMPRESA = enquadrar([[-4, 50], [62, 52], [62, -2, 6], [-2, -2, 6], [-4, 44], [62, 44], [6, 4, 13]], 1.5);

export function CenaEmpresarial({ id, alt }: { id: string; alt: string }) {
  const c = EMPRESARIAL;
  return (
    <Moldura id={id} alt={alt} viewBox={VB_EMPRESA}>
      <Chao contorno={ret(-40, -40, 100, 100)} fill={COR.chao} />
      <Chao contorno={ret(-40, 46.5, 100, 54)} fill={COR.rua} />
      <LinhaChao de={[-40, 50.2]} ate={[100, 50.2]} tracejado="2 2" cor="rgb(255 255 255 / 0.22)" largura={0.15} />
      <Chao contorno={ret(-40, 44.2, 100, 46.5)} fill={COR.calcada} />
      <Chao contorno={ret(0, 0, 60, 44)} fill={`url(#${id}-grama)`} />
      <Chao contorno={ret(2, 26, 58, 43)} fill={COR.rua} />
      <Chao contorno={ret(36, 3, 58, 26)} fill={COR.rua} />
      <Chao contorno={ret(44, 43, 52, 46.5)} fill={COR.rua} />
      {Array.from({ length: 12 }, (_, i) => (
        <g key={i}>
          <LinhaChao de={[5 + i * 3, 28]} ate={[5 + i * 3, 33]} />
          <LinhaChao de={[5 + i * 3, 36]} ate={[5 + i * 3, 41]} />
        </g>
      ))}
      {[[37, 9], [37, 13.5], [37, 18]].map(([x, y], i) => (
        <LinhaChao key={i} de={[x, y]} ate={[x + 12, y]} cor="rgb(245 181 68 / 0.3)" largura={0.15} />
      ))}
      {[[14, 34], [30, 34], [48, 34], [48, 14], [50, 40]].map(([x, y], i) => (
        <LuzChao key={i} id={id} x={x} y={y} r={7} />
      ))}

      <Seguranca id={id} cena={c} fase="chao" />

      <Muro de={[0, 0]} ate={[60, 0]} />
      <Muro de={[0, 0]} ate={[0, 44]} />
      {cam(c, "01")}
      {cam(c, "02")}

      {/* galpão com loja na frente e doca na lateral */}
      <Caixa x={6} y={4} w={30} d={20} h={9} tons={["#272c33", "#1b1e23", "#121417"]} portas={[{ face: "y", de: 16, ate: 26, altura: 2.8 }]} />
      <Caixa x={14.5} y={24} w={13} d={1.8} h={0.25} z={3.4} tons={["#3a3f47", "#23272d", "#191c20"]} />
      {[[10, 8], [20, 12], [28, 7]].map(([x, y], i) => (
        <Caixa key={i} x={x} y={y} w={2.4} d={2} h={1.1} z={9} tons={["#30353d", "#20242a", "#16191d"]} contorno={false} />
      ))}
      {[8.2, 12.7, 17.2].map((y) => (
        <g key={y}>
          <polygon points={[p(36, y, 0.6), p(36, y + 3, 0.6), p(36, y + 3, 4.2), p(36, y, 4.2)].map((v) => v.join(",")).join(" ")} fill="#0c0e11" stroke="rgb(255 255 255 / 0.15)" strokeWidth="0.08" />
          <circle cx={p(36, y + 1.5, 5)[0]} cy={p(36, y + 1.5, 5)[1]} r="0.3" fill={COR.janela} />
        </g>
      ))}
      <Caminhao x={36.4} y={12.8} />
      {cam(c, "06")}
      {cam(c, "07")}
      {cam(c, "08")}
      {[[8, 31, 0], [17, 31, 2], [26, 31, 4], [11, 39, 1], [23, 39, 3], [32, 39, 5]].map(([x, y, k]) => (
        <Carro key={`${x}-${y}`} id={id} x={x} y={y} eixo="y" cor={k} />
      ))}
      <Poste x={14} y={34} h={5} />
      <Poste x={30} y={34} h={5} />
      <Poste x={48} y={14} h={5} />

      {/* guarita e cancela */}
      <Caixa x={53} y={39} w={4} d={4} h={3} tons={["#2a2f36", "#1d2026", "#14171a"]} portas={[{ face: "x", de: 40, ate: 42, altura: 1.4 }]} />
      {cam(c, "05")}
      <LinhaChao de={[52, 42.5]} ate={[45, 42.5]} cor="#d5d9de" largura={0.3} />

      <Muro de={[0, 44]} ate={[44, 44]} />
      <Muro de={[52, 44]} ate={[60, 44]} />
      <Muro de={[60, 0]} ate={[60, 44]} />
      {cam(c, "03")}
      {cam(c, "04")}
      {[[8, 45.4], [24, 45.4], [40, 45.4]].map(([x, y], i) => (
        <Arvore key={i} id={id} x={x} y={y} r={1.5} h={4} />
      ))}

      <Seguranca id={id} cena={c} fase="cortina" />
    </Moldura>
  );
}

/* ---------- Rural: sede, galpões, porteira, estrada, plantação e cerca longa ---------- */

const VB_RURAL = enquadrar([[0, 8], [66, 0, 4], [116, 14], [126, 70], [112, 96], [22, 88], [0, 62]], 3);

const ESTRADA: Pt[] = [
  [128, 100],
  [103, 78],
  [90, 62],
  [79, 50],
  [71, 45.5],
];

export function CenaRural({ id, alt }: { id: string; alt: string }) {
  const c = RURAL;
  const linha = (lista: Pt[]) => lista.map(([x, y]) => p(x, y).join(",")).join(" ");
  const sitio = c.cercas[0];
  return (
    <Moldura id={id} alt={alt} viewBox={VB_RURAL}>
      <Chao contorno={ret(-60, -60, 200, 180)} fill={`url(#${id}-grama)`} />
      {/* plantação em linhas */}
      <Chao contorno={ret(6, 22, 26, 76)} fill="#0d150f" />
      {Array.from({ length: 13 }, (_, i) => (
        <LinhaChao key={i} de={[7 + i * 1.5, 23]} ate={[7 + i * 1.5, 75]} cor="#1c2a1f" largura={0.45} />
      ))}
      {/* estrada de terra */}
      <polyline points={linha(ESTRADA)} fill="none" stroke="#221d16" strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round" />
      <polyline points={linha([[71, 45.5], [56, 33.5], [30, 31.5]])} fill="none" stroke="#221d16" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      <polyline points={linha(ESTRADA)} fill="none" stroke="#3a3126" strokeWidth="0.25" strokeDasharray="1.5 2" />
      {[[71, 49], [44, 31.5], [96, 70]].map(([x, y], i) => (
        <LuzChao key={i} id={id} x={x} y={y} r={7} />
      ))}

      <Seguranca id={id} cena={c} fase="chao" />
      <CercaArame contorno={sitio} />

      {[[84, 18], [96, 26], [106, 36], [92, 40], [40, 58], [50, 70], [34, 78], [60, 80], [110, 56], [74, 10]].map(([x, y], i) => (
        <Arvore key={i} id={id} x={x} y={y} r={2} h={5} />
      ))}
      {cam(c, "01")}
      {cam(c, "02")}
      {cam(c, "03")}
      {cam(c, "07")}

      <Galpao x={28} y={18} w={26} d={10} h={6} hr={2.5} portas={[{ face: "y", de: 36, ate: 41, altura: 4, acesa: false }, { face: "y", de: 44, ate: 49, altura: 4, acesa: false }]} />
      {cam(c, "10")}
      <Galpao x={28} y={35} w={26} d={8} h={5} hr={2} portas={[{ face: "y", de: 38, ate: 42, altura: 3.4, acesa: false }]} />
      <Galpao x={64} y={34} w={14} d={10} h={4} hr={3} tons={["#262a30", "#1c1f24", "#131518"]} portas={[{ face: "y", de: 70, ate: 72, altura: 2.3 }]} janelas={{ linhas: 1, colunas: 4, base: 1.2, passo: 2.5, acesas: 0.7, semente: 4 }} />
      <Poste x={71} y={49} h={5} />
      <Poste x={44} y={31.5} h={5} />
      {cam(c, "09")}

      {/* porteira */}
      {(() => {
        const [a, b] = [p(100.5, 79.6), p(105.5, 76.6)];
        return (
          <g>
            <line x1={a[0]} y1={a[1]} x2={a[0]} y2={a[1] - 1.9} stroke="#4a3f30" strokeWidth="0.4" />
            <line x1={b[0]} y1={b[1]} x2={b[0]} y2={b[1] - 1.9} stroke="#4a3f30" strokeWidth="0.4" />
            {[0.4, 0.9, 1.4].map((z) => (
              <line key={z} x1={a[0]} y1={a[1] - z} x2={b[0]} y2={b[1] - z} stroke="#8a7a62" strokeWidth="0.18" />
            ))}
            <line x1={a[0]} y1={a[1] - 0.4} x2={b[0]} y2={b[1] - 1.4} stroke="#8a7a62" strokeWidth="0.18" />
          </g>
        );
      })()}
      <Poste x={96} y={70} h={5} />
      {cam(c, "08")}
      {cam(c, "04")}
      {cam(c, "05")}
      {cam(c, "06")}

      <Seguranca id={id} cena={c} fase="cortina" />
    </Moldura>
  );
}

/* ---------- Residencial: portaria, muro, prédios, área comum e piscina ---------- */

const VB_RESID = enquadrar([[-4, 54], [66, 54], [66, -2, 4], [-2, -2, 4], [5, 4, 26], [23, 4, 26], [-4, 48], [66, 48]], 1.5);

export function CenaResidencial({ id, alt }: { id: string; alt: string }) {
  const c = RESIDENCIAL;
  return (
    <Moldura id={id} alt={alt} viewBox={VB_RESID}>
      <Chao contorno={ret(-40, -40, 100, 100)} fill={COR.chao} />
      <Chao contorno={ret(-40, 50.5, 100, 58)} fill={COR.rua} />
      <LinhaChao de={[-40, 54.2]} ate={[100, 54.2]} tracejado="2 2" cor="rgb(255 255 255 / 0.22)" largura={0.15} />
      <Chao contorno={ret(-40, 48.2, 100, 50.5)} fill={COR.calcada} />
      <Chao contorno={ret(0, 0, 64, 48)} fill={`url(#${id}-grama)`} />
      <Chao contorno={ret(25, 22, 31, 48)} fill={COR.piso} />
      <Chao contorno={ret(24, 48, 32, 50.5)} fill={COR.piso} />
      <Chao contorno={ret(3, 15, 38, 22)} fill={COR.rua} />
      {Array.from({ length: 11 }, (_, i) => (
        <LinhaChao key={i} de={[4.5 + i * 3, 17.5]} ate={[4.5 + i * 3, 21.5]} />
      ))}
      {/* piscina com deque */}
      <Chao contorno={ret(40, 4, 60, 18)} fill="#1a1d22" />
      <Chao contorno={ret(42, 6, 58, 16)} fill={`url(#${id}-agua)`} stroke="rgb(255 255 255 / 0.25)" largura={0.12} />
      {[8.5, 11, 13.5].map((y) => (
        <LinhaChao key={y} de={[42.5, y]} ate={[57.5, y]} cor="rgb(255 255 255 / 0.08)" largura={0.1} />
      ))}
      {[[50, 11], [47, 28], [28, 34], [14, 26], [34, 44]].map(([x, y], i) => (
        <LuzChao key={i} id={id} x={x} y={y} r={6} />
      ))}

      <Seguranca id={id} cena={c} fase="chao" />

      <Muro de={[0, 0]} ate={[64, 0]} />
      <Muro de={[0, 0]} ate={[0, 48]} />
      {cam(c, "01")}
      {cam(c, "02")}

      {/* torres */}
      <Caixa x={5} y={4} w={12} d={10} h={21} janelas={{ linhas: 7, colunas: 4, base: 1.4, passo: 2.8, acesas: 0.5, semente: 7 }} portas={[{ face: "y", de: 10, ate: 12, altura: 2.4 }]} />
      <Caixa x={23} y={4} w={12} d={10} h={21} janelas={{ linhas: 7, colunas: 4, base: 1.4, passo: 2.8, acesas: 0.42, semente: 8 }} portas={[{ face: "y", de: 28, ate: 30, altura: 2.4 }]} />
      {[[7, 18.5, 0], [13, 18.5, 2], [22, 18.5, 4], [34, 18.5, 1]].map(([x, y, k]) => (
        <Carro key={x} id={id} x={x} y={y} eixo="y" cor={k} />
      ))}
      {cam(c, "06")}

      {/* área comum: salão e parquinho */}
      <Caixa x={42} y={24} w={10} d={8} h={3.5} tons={["#262a30", "#1c1f24", "#131518"]} janelas={{ linhas: 1, colunas: 3, base: 0.9, passo: 2, acesas: 0.9, semente: 2 }} />
      {[[55, 26], [58, 26], [55, 30], [58, 30]].map(([x, y], i) => (
        <Caixa key={i} x={x} y={y} w={0.25} d={0.25} h={2.4} tons={["#5a616b", "#3a4048", "#2a2f36"]} contorno={false} />
      ))}
      <Caixa x={55} y={26} w={3.25} d={4.25} h={0.2} z={2.4} tons={["#5a616b", "#3a4048", "#2a2f36"]} contorno={false} />
      {[[40, 40], [47, 42], [56, 40], [10, 30], [16, 36], [6, 42], [58, 22], [12, 44]].map(([x, y], i) => (
        <Arvore key={i} id={id} x={x} y={y} r={1.7} h={4.2} />
      ))}
      {cam(c, "07")}
      <Poste x={47} y={28} h={4.5} />
      <Poste x={28} y={34} h={4.5} />

      {/* portaria */}
      <Caixa x={33} y={43} w={5} d={4} h={3} tons={["#2a2f36", "#1d2026", "#14171a"]} janelas={{ linhas: 1, colunas: 2, base: 1, passo: 2, acesas: 1, semente: 1, faces: ["y"] }} />
      {cam(c, "05")}
      <LinhaChao de={[32, 47]} ate={[25, 47]} cor="#d5d9de" largura={0.3} />
      <Muro de={[0, 48]} ate={[24, 48]} />
      <Muro de={[32, 48]} ate={[64, 48]} />
      <Muro de={[64, 0]} ate={[64, 48]} />
      {cam(c, "03")}
      {cam(c, "04")}
      {[[8, 49.4], [44, 49.4], [58, 49.4]].map(([x, y], i) => (
        <Arvore key={i} id={id} x={x} y={y} r={1.5} h={4} />
      ))}
      <Poste x={20} y={49.4} />
      <Poste x={40} y={49.4} />

      <Seguranca id={id} cena={c} fase="cortina" />
    </Moldura>
  );
}

export const CENAS_AMBIENTES = [CenaUrbana, CenaEmpresarial, CenaRural, CenaResidencial];
