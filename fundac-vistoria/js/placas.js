// Placas de sinalização "Feira Monitorada 24H" (só na proposta completa: transversais + verticais).
// Regras: 1 placa grande por portão (junto à câmera de dentro da feira, do lado de quem entra),
// 1 placa grande por acesso de veículos do estacionamento (junto à leitura de placa) e
// 1 placa pequena a cada 2 ruas (01, 03 … 35) no cruzamento com a avenida principal (Transversal 9, central),
// alternando o lado do cruzamento (esquerdo = norte, direito = sul de quem anda pela transversal). A posição guardada é a do ponto de referência; o ícone é
// desenhado um pouco deslocado (rumo `lado`) para não esconder a câmera.
import * as P from './projeto-dados.js';

export const COR_PLACA = '#E30613';
export const PLACA = {
  grande: { medida: '60 × 80 cm' },
  pequena: { medida: '30 × 40 cm' },
  material: 'ACM 3 mm', altura: '2,0 a 2,5 m', texto: 'Feira Monitorada 24H',
};
export const T_PRINCIPAL = 9; // avenida principal: Transversal 9 (central)
const pad2 = (n) => String(n).padStart(2, '0');

/** Placas a partir dos pontos do projeto (câmeras novas dos portões e leituras de placa). */
export function gerarPlacas(pontos) {
  const vivos = pontos.filter((p) => !p.apagado);
  const placas = [];
  // 1. portões: uma por portão, junto à câmera "dentro da feira" (S), voltada para quem entra
  const porPortao = new Map();
  for (const p of vivos.filter((q) => q.tipo === 'substituir')) {
    const n = (p.codigo.match(/^P(\d+)-/) || [])[1];
    if (!n) continue;
    const atual = porPortao.get(n);
    if (!atual || /-S$/.test(p.codigo)) porPortao.set(n, p);
  }
  for (const [n, p] of [...porPortao].sort((a, b) => Number(a[0]) - Number(b[0]))) {
    const d = (p.direcoes || [0])[0] || 0;
    placas.push({ codigo: `P-${pad2(n)}`, grupo: 'portoes', grande: true, plano: p.plano, lado: d + 55, junto: p.codigo, local: `Portão ${pad2(n)}, lado de dentro, voltada para quem entra` });
  }
  // 2. estacionamento: uma por acesso de veículos, junto à leitura de placa
  vivos.filter((q) => q.tipo === 'nova_placa').sort((a, b) => a.codigo.localeCompare(b.codigo)).forEach((p, i) => {
    const d = (p.direcoes || [0])[0] || 0;
    placas.push({ codigo: `E-${pad2(i + 1)}`, grupo: 'estac', grande: true, plano: p.plano, lado: d + 90, junto: p.codigo, local: 'Acesso de veículos do estacionamento (Portão 11)' });
  });
  // 3. transversais: Ruas 01, 03 … 35 no cruzamento com a avenida principal, alternando o lado
  const t = P.TRANSVERSAIS.find((q) => q.n === T_PRINCIPAL);
  const novasT = vivos.filter((q) => q.tipo === 'nova_corredor').map((q) => ({ q, xy: P.px(q.plano) }));
  P.RUAS.filter((r) => r.n <= 35 && r.n % 2 === 1).forEach((r, i) => {
    let junto = '';
    let melhor = Infinity;
    for (const { q, xy: [x, y] } of novasT) { const dd = Math.hypot(x - r.x, y - t.y); if (dd < melhor) { melhor = dd; junto = q.codigo; } }
    placas.push({ codigo: `T-${pad2(i + 1)}`, grupo: 'trans', grande: false, plano: P.uv(r.x, t.y), lado: i % 2 === 0 ? 0 : 180, junto, local: `${r.nome} com a ${t.nome}, lado ${i % 2 === 0 ? 'esquerdo (norte)' : 'direito (sul)'} do cruzamento` });
  });
  return placas;
}

export function contarPlacas(placas) {
  const c = { portoes: 0, estac: 0, trans: 0 };
  for (const p of placas) c[p.grupo]++;
  return { ...c, grandes: c.portoes + c.estac, pequenas: c.trans, total: placas.length };
}

/** Textos da legenda (com as quantidades reais). */
export function legendaPlacas(placas) {
  const c = contarPlacas(placas);
  return [
    `Placa '${PLACA.texto}' – ${PLACA.grande.medida} (portões e estacionamento): ${c.grandes}`,
    `Placa '${PLACA.texto}' – ${PLACA.pequena.medida} (transversais): ${c.pequenas}`,
    `Total de placas: ${c.total} – material ${PLACA.material}, altura de instalação ${PLACA.altura}`,
  ];
}

/** Deslocamento do ícone em pixels de tela (norte para cima). */
export function deslocamento(placa, dist) {
  const a = (placa.lado * Math.PI) / 180;
  return [Math.sin(a) * dist, -Math.cos(a) * dist];
}

/** Ícone no canvas: retângulo vertical vermelho com borda branca e mini câmera branca. `h` = altura em px. */
export function desenharPlaca(ctx, x, y, h) {
  const w = h * 0.75, r = h * 0.1;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.roundRect(x - w / 2 - 1.5, y - h / 2 + 1.5, w + 3, h + 3, r); ctx.fill();
  ctx.fillStyle = COR_PLACA; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, r); ctx.fill();
  ctx.lineWidth = Math.max(1.5, h * 0.09); ctx.strokeStyle = '#fff'; ctx.stroke();
  // câmera: corpo + lente (trapézio) + suporte
  const s = w * 0.62, cx = x - s * 0.08, cy = y - h * 0.04;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.roundRect(cx - s * 0.42, cy - s * 0.2, s * 0.62, s * 0.4, s * 0.06); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx + s * 0.2, cy - s * 0.08); ctx.lineTo(cx + s * 0.5, cy - s * 0.22); ctx.lineTo(cx + s * 0.5, cy + s * 0.22); ctx.lineTo(cx + s * 0.2, cy + s * 0.08); ctx.closePath(); ctx.fill();
  ctx.fillRect(cx - s * 0.16, cy + s * 0.2, s * 0.1, s * 0.22);
  ctx.restore();
}

/** Mesmo ícone em SVG (para o mapa do app). */
export function svgPlaca(h) {
  const w = Math.round(h * 0.75);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 30 40"><rect x="1.5" y="1.5" width="27" height="37" rx="3.5" fill="${COR_PLACA}" stroke="#fff" stroke-width="3"/><rect x="6" y="15.5" width="11.5" height="7.5" rx="1.2" fill="#fff"/><path d="M17.5 17.2 23.2 14.6v10.4l-5.7-2.6z" fill="#fff"/><rect x="9.8" y="23" width="1.9" height="4.2" fill="#fff"/></svg>`;
}
