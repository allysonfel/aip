// Placas de sinalização "Feira Monitorada 24H" (só na proposta completa: transversais + verticais).
// Regras: 1 placa grande por portão (junto à câmera de dentro da feira, do lado de quem entra),
// 1 placa grande por acesso de veículos do estacionamento (junto à leitura de placa) e
// 2 placas pequenas por quadra (A a D), uma na metade norte e outra na metade sul, junto a câmeras novas.
// A posição guardada é a do ponto de referência; o ícone é
// desenhado um pouco deslocado (rumo `lado`) para não esconder a câmera.
import * as P from './projeto-dados.js';

export const COR_PLACA = '#E30613';
export const PLACA = {
  grande: { medida: '60 × 80 cm' },
  pequena: { medida: '30 × 40 cm' },
  material: 'ACM 3 mm', altura: '2,0 a 2,5 m', texto: 'Feira Monitorada 24H',
};
// Quadras (x na planta, de oeste para leste) e onde termina cada uma ao sul.
// `alvos`: altura (fração de norte a sul da quadra) procurada para a placa da metade norte e da sul.
const QUADRAS = [
  { id: 'A', x0: 300, x1: 778, ySul: P.Y_SUL_OESTE, alvos: [0.22, 0.52] },
  { id: 'B', x0: 778, x1: 1208, ySul: P.Y_SUL_OESTE, alvos: [0.4, 0.85] },
  { id: 'C', x0: 1208, x1: 1642, ySul: P.Y_SUL_LESTE, alvos: [0.22, 0.7] },
  { id: 'D', x0: 1642, x1: 2040, ySul: P.Y_SUL_LESTE, alvos: [0.4, 0.55] },
];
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
  // 3. quadras: 2 placas pequenas por quadra (metade norte e metade sul), junto a uma câmera nova.
  //    Cada placa procura a câmera mais perto de um ponto-alvo; os alvos mudam de altura de uma quadra
  //    para a outra, para as placas não ficarem na mesma faixa. Preferência: câmera de cruzamento
  //    (rua × transversal); a vertical do complemento entra quando fica bem mais perto do alvo.
  const cams = vivos.filter((q) => q.tipo === 'nova_corredor' || q.tipo === 'complemento').map((q) => ({ q, xy: P.px(q.plano), t: Number((q.codigo.match(/^T(\d+)-/) || [])[1]) }))
    .filter((c) => c.q.tipo === 'complemento' || (c.t !== 0 && c.t !== 14)); // fora os corredores do perímetro
  const usadas = new Set();
  for (const qd of QUADRAS) {
    const yMeio = (P.Y_NORTE + qd.ySul) / 2, cx = (qd.x0 + qd.x1) / 2;
    qd.alvos.forEach((f, k) => {
      const ty = P.Y_NORTE + f * (qd.ySul - P.Y_NORTE);
      const custo = ({ q, xy: [x, y] }) => Math.abs(y - ty) + 0.5 * Math.abs(x - cx) + (q.tipo === 'complemento' ? 40 : 0);
      const c = cams.filter(({ q, xy: [x, y] }) => !usadas.has(q.id) && x >= qd.x0 && x < qd.x1 && (k === 0 ? y < yMeio : y >= yMeio)).sort((a, b) => custo(a) - custo(b))[0];
      if (!c) return;
      usadas.add(c.q.id);
      placas.push({ codigo: `Q-${qd.id}${k + 1}`, grupo: 'quadras', grande: false, plano: c.q.plano, lado: c.q.tipo === 'complemento' ? 60 : 330, junto: c.q.codigo, local: `Quadra ${qd.id}, metade ${k === 0 ? 'norte' : 'sul'}: ${c.q.local || ''}`.trim() });
    });
  }
  return placas;
}

export function contarPlacas(placas) {
  const c = { portoes: 0, estac: 0, quadras: 0 };
  for (const p of placas) c[p.grupo]++;
  return { ...c, grandes: c.portoes + c.estac, pequenas: c.quadras, total: placas.length };
}

/** Textos da legenda (com as quantidades reais). */
export function legendaPlacas(placas) {
  const c = contarPlacas(placas);
  return [
    `${PLACA.grande.medida} · portões e estacionamento: ${c.grandes}`,
    `${PLACA.pequena.medida} · quadras: ${c.pequenas}`,
    `Total: ${c.total} · ${PLACA.material} · altura ${PLACA.altura}`,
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
