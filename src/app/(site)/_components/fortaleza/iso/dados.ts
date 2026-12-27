/*
 * Dados das cenas isométricas do Fortaleza 360 (em metros, na planta).
 * x cresce para a direita-baixo da tela, y para a esquerda-baixo; z para cima.
 * Câmeras: posição, direção (graus na planta, 0 = +x, 90 = +y), abertura e
 * alcance do campo de visão. A cobertura de cada cena (cerca inteira,
 * entradas, caminho e áreas importantes) é conferida por scripts/cobertura.
 * Sem imports: este arquivo também roda direto no Node para a conferência.
 */

export type Pt = [number, number];
export type Cam = { id: string; x: number; y: number; dir: number; ab: number; r: number };
export type Cena = {
  /** Contornos da cerca digital (cada um fechado). */
  cercas: Pt[][];
  cameras: Cam[];
  /** Portões, portas e porteiras que precisam estar no campo de visão. */
  entradas: Pt[];
  /** Áreas importantes (retângulos x0, y0, x1, y1) que também precisam de cobertura. */
  areas: [number, number, number, number][];
  /** Caminho da pessoa (só na cena da cerca). */
  caminho?: Pt[];
};

const graus = (rad: number) => (rad * 180) / Math.PI;

/**
 * Uma câmera em cada vértice do contorno (convexo), na quina do muro (recuo
 * negativo = um pouco para fora, para os dois lados ficarem à frente dela), virada para dentro pela
 * bissetriz, com abertura um pouco maior que o ângulo do canto e alcance para
 * passar da metade dos lados vizinhos (as câmeras vizinhas se encontram).
 */
export function camerasNosCantos(contorno: Pt[], prefixo: number, recuo = -1, fator = 0.62, minimo = 0): Cam[] {
  return contorno.map((v, i) => {
    const a = contorno[(i - 1 + contorno.length) % contorno.length];
    const b = contorno[(i + 1) % contorno.length];
    const ua = [a[0] - v[0], a[1] - v[1]];
    const ub = [b[0] - v[0], b[1] - v[1]];
    const la = Math.hypot(ua[0], ua[1]);
    const lb = Math.hypot(ub[0], ub[1]);
    const na = [ua[0] / la, ua[1] / la];
    const nb = [ub[0] / lb, ub[1] / lb];
    const bis = [na[0] + nb[0], na[1] + nb[1]];
    const lbis = Math.hypot(bis[0], bis[1]);
    const angulo = graus(Math.acos(na[0] * nb[0] + na[1] * nb[1]));
    return {
      id: String(prefixo + i).padStart(2, "0"),
      x: v[0] + (bis[0] / lbis) * recuo,
      y: v[1] + (bis[1] / lbis) * recuo,
      dir: graus(Math.atan2(bis[1], bis[0])),
      ab: angulo + 14,
      r: Math.max(minimo, Math.max(la, lb) * fator),
    };
  });
}

/* ---------- Cerca digital (seção "O papel das câmeras") e montagem do sistema ---------- */

export const LOTE: Cena = {
  cercas: [
    [
      [0, 0],
      [44, 0],
      [44, 32],
      [0, 32],
    ],
  ],
  cameras: [
    ...camerasNosCantos(
      [
        [0, 0],
        [44, 0],
        [44, 32],
        [0, 32],
      ],
      1,
    ).map((c, i) => ({ ...c, id: ["01", "02", "05", "04"][i] })),
    { id: "03", x: 17.5, y: 28.6, dir: 142, ab: 80, r: 19 },
    { id: "06", x: 28, y: 18.8, dir: 150, ab: 84, r: 20 },
    { id: "07", x: 43, y: 20.5, dir: 128, ab: 100, r: 17 },
  ],
  entradas: [
    [11, 32],
    [25, 18.4],
  ],
  areas: [[30, 22, 42, 30]],
  caminho: [
    [3.5, 40.2],
    [8, 38.6],
    [10.6, 35.2],
    [11, 31],
    [12.6, 27.2],
    [17.5, 23.4],
    [24.6, 19.6],
  ],
};

/** Câmera do portão: o nome dela vai no alerta. */
export const CAMERA_PORTAO = "03";

/* ---------- Ambientes ---------- */

const PRACA: Pt[] = [
  [46, 34],
  [72, 34],
  [72, 56],
  [46, 56],
];
const PREDIO: Pt[] = [
  [5, 35],
  [35, 35],
  [35, 56],
  [5, 56],
];
const ENTRADA: Pt[] = [
  [-10, 20],
  [8, 20],
  [8, 35],
  [-10, 35],
];

export const URBANA: Cena = {
  cercas: [PRACA, PREDIO, ENTRADA],
  cameras: [
    ...camerasNosCantos(PRACA, 1, -1, 0.62, 19.5),
    ...camerasNosCantos(PREDIO, 5),
    ...camerasNosCantos(ENTRADA, 9).filter((_, i) => i === 0 || i === 2).map((c, i) => ({ ...c, id: String(9 + i).padStart(2, "0"), r: 26 })),
    { id: "11", x: 9.5, y: 21, dir: 165, ab: 70, r: 20 },
  ],
  entradas: [
    [-10, 27.5],
    [8, 27.5],
    [20, 56],
    [46, 45],
    [59, 56],
  ],
  areas: [
    [52, 40, 66, 50],
    [10, 50, 30, 55],
  ],
};

const LOTE_EMPRESA: Pt[] = [
  [0, 0],
  [60, 0],
  [60, 44],
  [0, 44],
];

export const EMPRESARIAL: Cena = {
  cercas: [LOTE_EMPRESA],
  cameras: [
    ...camerasNosCantos(LOTE_EMPRESA, 1),
    { id: "05", x: 55, y: 38, dir: 135, ab: 80, r: 14 },
    { id: "06", x: 54, y: 5, dir: 150, ab: 80, r: 22 },
    { id: "07", x: 8, y: 25, dir: 55, ab: 100, r: 24 },
    { id: "08", x: 36.5, y: 25.5, dir: 125, ab: 100, r: 24 },
  ],
  entradas: [
    [48, 44],
    [21, 24.4],
    [36.4, 14],
  ],
  areas: [
    [4, 29, 40, 41],
    [37, 8, 50, 20],
  ],
};

const SITIO: Pt[] = [
  [0, 8],
  [66, 0],
  [116, 14],
  [120, 68],
  [86, 88],
  [22, 86],
  [2, 62],
];

export const RURAL: Cena = {
  cercas: [SITIO],
  cameras: [
    ...camerasNosCantos(SITIO, 1),
    { id: "08", x: 97, y: 71, dir: 55, ab: 70, r: 16 },
    { id: "09", x: 71, y: 58, dir: -90, ab: 100, r: 17 },
    { id: "10", x: 57, y: 31, dir: 180, ab: 100, r: 31 },
  ],
  entradas: [
    [103, 78],
    [71, 44.4],
  ],
  areas: [
    [62, 45, 80, 50],
    [27, 29, 55, 33],
  ],
};

const CONDOMINIO: Pt[] = [
  [0, 0],
  [64, 0],
  [64, 48],
  [0, 48],
];

export const RESIDENCIAL: Cena = {
  cercas: [CONDOMINIO],
  cameras: [
    ...camerasNosCantos(CONDOMINIO, 1),
    { id: "05", x: 37, y: 41.5, dir: 140, ab: 80, r: 14 },
    { id: "06", x: 61, y: 20, dir: 220, ab: 80, r: 18 },
    { id: "07", x: 39, y: 37, dir: -35, ab: 80, r: 20 },
  ],
  entradas: [
    [28, 48],
    [28, 14.4],
  ],
  areas: [
    [42, 6, 58, 16],
    [42, 24, 58, 32],
  ],
};

/* ---------- conferência de cobertura ---------- */

const dentro = (c: Cam, x: number, y: number) => {
  const dx = x - c.x;
  const dy = y - c.y;
  const d = Math.hypot(dx, dy);
  if (d < 1.2) return true;
  if (d > c.r) return false;
  let dif = Math.abs(graus(Math.atan2(dy, dx)) - c.dir) % 360;
  if (dif > 180) dif = 360 - dif;
  return dif <= c.ab / 2;
};

/** Câmeras que veem um ponto da planta. */
export const veem = (cams: Cam[], x: number, y: number) => cams.filter((c) => dentro(c, x, y));

/** Pontos sem cobertura: cercas (a cada 0,5 m), entradas, caminho e áreas (grade de 1 m). */
export function semCobertura(cena: Cena) {
  const falhas: string[] = [];
  const conferir = (x: number, y: number, oque: string) => {
    if (!veem(cena.cameras, x, y).length) falhas.push(`${oque} (${x.toFixed(1)}, ${y.toFixed(1)})`);
  };
  cena.cercas.forEach((poly, k) =>
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length];
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.5);
      for (let s = 0; s <= n; s++) conferir(a[0] + ((b[0] - a[0]) * s) / n, a[1] + ((b[1] - a[1]) * s) / n, `cerca ${k + 1}, lado ${i + 1}`);
    }),
  );
  cena.entradas.forEach(([x, y]) => conferir(x, y, "entrada"));
  cena.caminho?.forEach((a, i) => {
    const b = cena.caminho![i + 1];
    if (!b) return;
    for (let s = 0; s <= 10; s++) conferir(a[0] + ((b[0] - a[0]) * s) / 10, a[1] + ((b[1] - a[1]) * s) / 10, "caminho");
  });
  cena.areas.forEach(([x0, y0, x1, y1]) => {
    for (let x = x0; x <= x1; x += 1) for (let y = y0; y <= y1; y += 1) conferir(x, y, "área");
  });
  return falhas;
}
