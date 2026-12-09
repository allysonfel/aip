// PDF do plano para a equipe de instalação (Plano 1 – Base e Plano 2 – Completo):
// capa com os números · como está hoje · o que vamos instalar (com a visão de cada câmera) · como vai ficar ·
// observações · mapa de calor do que vai ser monitorado.
// Cada página é desenhada num canvas (tipografia da AIP) e vira uma imagem JPEG numa página A4 deitada.
import * as P from './projeto-dados.js';
import * as J from './projeto.js';
import * as PL from './placas.js';
import { mundo, triangulo, carregarImagem } from './exportar.js';
import { imagemTile, urlTile } from './offline.js';
import { Pdf } from './pdf.js';

const CW = 2400, CH = 1697, TOPO = 150, BASE = 92;
const COR = { nova: '#5fd3ff', comp: '#c084fc', ok: '#22c55e', erro: '#ff4d4d', servidor: '#fbbf24' };
const FC = (t, peso = 600) => `${peso} ${t}px "Barlow Condensed", sans-serif`;
const FB = (t, peso = 500) => `${peso} ${t}px Barlow, sans-serif`;
const pad2 = (n) => String(n).padStart(2, '0');
const NOVOS = ['substituir', 'nova_corredor', 'nova_dome', 'nova_portao', 'nova_placa', 'nova_estacionamento'];

// ------------------------------------------------------------------ textos da lista
const RUMO_NOME = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'];
const rumoNome = (d) => RUMO_NOME[Math.round((((d % 360) + 360) % 360) / 45) % 8];
const juntar = (l) => (l.length <= 1 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}`);
const nomeT = (t) => t.nome.replace(/\s*\(.*\)/, '');
const daRua = (nome) => (/^Corredor/.test(nome) ? `do ${nome}` : `da ${nome}`);
function ruaPerto(x) {
  let m = null;
  for (const r of P.RUAS) if (!m || Math.abs(r.x - x) < Math.abs(m.x - x)) m = r;
  return m;
}
function grupoDe(p) {
  if (p.tipo === 'substituir') return 'portoes';
  if (p.tipo === 'nova_placa' || p.tipo === 'nova_estacionamento') return 'estac';
  if (p.tipo === 'complemento') return 'comp';
  return 'trans';
}
export function descrever(p) {
  const [x, y] = P.px(p.plano);
  const dirs = [...new Set((p.direcoes || []).map(rumoNome))];
  const g = grupoDe(p);
  if (g === 'portoes') {
    const n = (p.codigo.match(/^P(\d+)/) || [])[1] || '';
    if (/-S$/.test(p.codigo)) return { local: `Portão ${pad2(n)} – dentro da feira, 5 m do portão`, aponta: 'corredor que leva ao portão' };
    return { local: `Portão ${pad2(n)} – no vão do portão`, aponta: 'o vão do portão (quem entra e sai)' };
  }
  if (g === 'estac') {
    const rua = ruaPerto(x).nome;
    if (p.tipo === 'nova_placa') return { local: 'Portão 11 – entrada de veículos do estacionamento', aponta: 'placas dos veículos que entram e saem' };
    if (/-C\d/.test(p.codigo)) return { local: `Estacionamento – cerca sul, altura ${daRua(rua)}`, aponta: `${juntar(dirs)}, para dentro do estacionamento` };
    return { local: `Estacionamento – pista central, altura ${daRua(rua)}`, aponta: `${juntar(dirs)}, ao longo da pista` };
  }
  if (g === 'comp') {
    const rua = (p.local || '').split(',')[0] || ruaPerto(x).nome;
    const trecho = (p.local || '').split(',').slice(1).join(',').trim().replace(/\b(entre|e) (a|o) /g, '$1 ').replace(/\bcorredor\b/g, 'Corredor');
    return { local: `${rua}${trecho ? `, ${trecho}` : ''}`, aponta: `${juntar(dirs)} da ${rua}`.replace('da Corredor', 'do Corredor') };
  }
  const t = P.TRANSVERSAIS.find((q) => Math.abs(q.y - y) < 30) || P.TRANSVERSAIS.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a));
  const r = ruaPerto(x), tn = nomeT(t), corredor = /^Corredor/.test(tn);
  return {
    local: corredor ? `${tn}, altura ${daRua(r.nome)}` : `${r.nome} com ${tn}`,
    aponta: `${juntar(dirs)} ${corredor ? 'do' : 'da'} ${tn}`,
  };
}
function ordenarNovas(l) {
  const ordemG = { portoes: 0, estac: 1, trans: 2, comp: 3 };
  const chave = (p) => {
    const g = grupoDe(p), [x, y] = P.px(p.plano);
    if (g === 'portoes') return [ordemG[g], Number((p.codigo.match(/^P(\d+)/) || [])[1] || 0), /-S$/.test(p.codigo) ? 0 : 1, 0];
    if (g === 'estac') return [ordemG[g], p.tipo === 'nova_placa' ? 0 : /-P\d/.test(p.codigo) ? 1 : 2, x, 0];
    return [ordemG[g], Math.round(y / 40), x, 0];
  };
  return [...l].sort((a, b) => { const ka = chave(a), kb = chave(b); for (let i = 0; i < 4; i++) if (ka[i] !== kb[i]) return ka[i] - kb[i]; return 0; });
}
const NOME_GRUPO = { portoes: 'Portões', estac: 'Estacionamento', trans: 'Transversais (de norte para sul)', comp: 'Complemento' };

// ------------------------------------------------------------------ desenho
function novoCanvas() {
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
  return [cv, cv.getContext('2d')];
}
function quebrarCv(ctx, txt, max) {
  const out = []; let l = '';
  for (const w of String(txt).split(/\s+/)) { const t = l ? `${l} ${w}` : w; if (ctx.measureText(t).width > max && l) { out.push(l); l = w; } else l = t; }
  if (l) out.push(l);
  return out;
}

/** Fundo comum dos mapas: satélite + planta, ajustados à área do mapa da página. */
async function fazerFundo(base) {
  const zr = 20, zt = base.provedor === 'mapbox' ? 19 : 18, k = 2 ** (zr - zt);
  const cantos = base.encaixe.map((c) => mundo(c, zr));
  // recorte: a feira (sem a parte de baixo da planta, que é o pátio de veículos fora da feira)
  const ref = [[0.04, 0.02], [0.96, 0.02], [0.96, 0.9], [0.04, 0.9]].map((uv) => mundo(base.planoParaLL(uv), zr));
  const xs = ref.map((c) => c[0]), ys = ref.map((c) => c[1]);
  const bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys);
  const mapH = CH - TOPO - BASE;
  const f = Math.min((CW - 60) / bw, (mapH - 30) / bh);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const Pw = ([x, y]) => [(x - cx) * f + CW / 2, (y - cy) * f + TOPO + mapH / 2];
  const Pt = (ll) => Pw(mundo(ll, zr));
  const [cv, ctx] = novoCanvas();
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, CW, CH);
  ctx.save(); ctx.beginPath(); ctx.rect(0, TOPO, CW, mapH); ctx.clip();
  const vx0 = cx - CW / 2 / f, vx1 = cx + CW / 2 / f, vy0 = cy - mapH / 2 / f, vy1 = cy + mapH / 2 / f;
  const modelo = urlTile(base.provedor, base.mapboxToken), tarefas = [];
  for (let x = Math.floor(vx0 / k / 256); x <= Math.floor(vx1 / k / 256); x++) for (let y = Math.floor(vy0 / k / 256); y <= Math.floor(vy1 / k / 256); y++) {
    const u = modelo.replace('{z}', zt).replace('{x}', x).replace('{y}', y);
    tarefas.push(imagemTile(u).then((img) => { if (!img) return; const [a, b] = Pw([x * 256 * k, y * 256 * k]); ctx.drawImage(img, a, b, 256 * k * f + 1, 256 * k * f + 1); }));
  }
  await Promise.all(tarefas);
  const img = await carregarImagem(base.planta);
  if (img) {
    ctx.globalAlpha = Math.min(0.85, base.opacidade ?? 0.8);
    const N = 20, iw = img.naturalWidth, ih = img.naturalHeight;
    const pt = (i, j) => Pt(base.planoParaLL([i / N, j / N]));
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const s00 = [(i / N) * iw, (j / N) * ih], s10 = [((i + 1) / N) * iw, (j / N) * ih], s01 = [(i / N) * iw, ((j + 1) / N) * ih], s11 = [((i + 1) / N) * iw, ((j + 1) / N) * ih];
      triangulo(ctx, img, [s00, s10, s11], [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1)]);
      triangulo(ctx, img, [s00, s11, s01], [pt(i, j), pt(i + 1, j + 1), pt(i, j + 1)]);
    }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(0, TOPO, CW, mapH);
  ctx.restore();
  void cantos;
  const raioPx = (ll, m) => m * f / (40075016.686 * Math.cos((ll[0] * Math.PI) / 180) / (256 * 2 ** zr));
  return { cv, Pt, raioPx };
}

async function cabecalho(ctx, { plano, pagina, sub, chips }) {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, CW, TOPO);
  const logo = await carregarImagem('img/aip-logo.png');
  if (logo) ctx.drawImage(logo, 40, 44, 200, 200 * (586 / 2238));
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.font = FC(58); ctx.fillText(`${plano} · ${pagina}`, 290, 76);
  ctx.font = FB(30, 600); ctx.fillStyle = '#5fd3ff'; ctx.fillText(sub, 290, 122);
  if (chips) {
    let x = CW - 40;
    for (const [n, t, cor] of [...chips].reverse()) {
      ctx.font = FB(24, 600); const wt = ctx.measureText(t).width; ctx.font = FC(64); const wn = ctx.measureText(String(n)).width;
      const w = Math.max(wt, wn) + 44;
      x -= w;
      ctx.fillStyle = '#161616'; ctx.beginPath(); ctx.roundRect(x, 18, w, 114, 14); ctx.fill();
      ctx.strokeStyle = cor; ctx.lineWidth = 3; ctx.stroke();
      ctx.textAlign = 'center'; ctx.fillStyle = cor; ctx.font = FC(64); ctx.fillText(String(n), x + w / 2, 84);
      ctx.fillStyle = '#d4d4d4'; ctx.font = FB(24, 600); ctx.fillText(t, x + w / 2, 118); ctx.textAlign = 'left';
      x -= 18;
    }
  }
}

function rodape(ctx, { itens, n, total, fundoClaro }) {
  ctx.fillStyle = '#000'; ctx.fillRect(0, CH - BASE, CW, BASE);
  const y = CH - BASE / 2;
  let x = 40;
  ctx.textBaseline = 'middle'; ctx.font = FB(27, 600);
  for (const it of itens || []) {
    desenharSimbolo(ctx, it, x + 16, y);
    ctx.fillStyle = '#fff'; ctx.fillText(it.texto, x + 44, y + 1);
    x += 44 + ctx.measureText(it.texto).width + 46;
  }
  ctx.textAlign = 'right'; ctx.fillStyle = '#9a9a9a'; ctx.font = FB(22, 500);
  ctx.fillText(`${fundoClaro ? '' : 'Satélite: Esri, Maxar, Earthstar Geographics · '}página ${n} de ${total}`, CW - 40, y + 1);
  ctx.textAlign = 'left';
}

function seta(ctx, x, y, d, cor, comp = 50) {
  const a = (d * Math.PI) / 180, ux = Math.sin(a), uy = -Math.cos(a);
  const x0 = x + ux * 14, y0 = y + uy * 14, x1 = x + ux * comp, y1 = y + uy * comp;
  const cab = (cx, cy, s) => { ctx.beginPath(); ctx.moveTo(cx + ux * s, cy + uy * s); ctx.lineTo(cx - uy * s * 0.75, cy + ux * s * 0.75); ctx.lineTo(cx + uy * s * 0.75, cy - ux * s * 0.75); ctx.closePath(); };
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#000'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  cab(x1, y1, 16); ctx.fillStyle = '#000'; ctx.fill(); ctx.lineWidth = 4; ctx.stroke();
  ctx.strokeStyle = cor; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  cab(x1, y1, 13); ctx.fillStyle = cor; ctx.fill();
}
function circulo(ctx, x, y, r, cor, { apagado = false } = {}) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  if (apagado) { ctx.fillStyle = 'rgba(229,231,235,0.5)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.stroke(); return; }
  ctx.fillStyle = cor; ctx.fill(); ctx.lineWidth = 3.5; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = '#000'; ctx.beginPath(); ctx.arc(x, y, r + 3, 0, Math.PI * 2); ctx.stroke();
}
function quadrado(ctx, x, y, r, cor) {
  ctx.fillStyle = cor; ctx.strokeStyle = '#000'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(x - r, y - r, r * 2, r * 2, 4); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x - r - 4, y - r - 4, r * 2 + 8, r * 2 + 8, 6); ctx.stroke();
}
function servidor(ctx, x, y, s = 1) {
  const w = 46 * s, h = 58 * s;
  ctx.save();
  ctx.shadowColor = COR.servidor; ctx.shadowBlur = 18 * s;
  ctx.fillStyle = COR.servidor; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 7 * s); ctx.fill();
  ctx.restore();
  ctx.lineWidth = 3.5 * s; ctx.strokeStyle = '#000'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 7 * s); ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const yy = y - h / 2 + 9 * s + i * 14 * s;
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.roundRect(x - w / 2 + 7 * s, yy, w - 14 * s, 10 * s, 2 * s); ctx.fill();
    ctx.fillStyle = '#22c55e'; ctx.beginPath(); ctx.arc(x + w / 2 - 13 * s, yy + 5 * s, 2.6 * s, 0, Math.PI * 2); ctx.fill();
  }
}
function desenharSimbolo(ctx, it, x, y) {
  if (it.forma === 'circulo') circulo(ctx, x, y, 11, it.cor);
  else if (it.forma === 'apagado') circulo(ctx, x, y, 11, '', { apagado: true });
  else if (it.forma === 'quadrado') quadrado(ctx, x, y, 11, it.cor);
  else if (it.forma === 'seta') { quadrado(ctx, x - 6, y, 9, it.cor); seta(ctx, x - 6, y, 90, it.cor, 34); }
  else if (it.forma === 'servidor') servidor(ctx, x, y, 0.6);
  else if (it.forma === 'faixa') { ctx.fillStyle = it.cor; ctx.beginPath(); ctx.roundRect(x - 16, y - 11, 32, 22, 5); ctx.fill(); }
}

/** Quadro que explica como as câmeras ficam apontadas: transversal (horizontal) e, no Plano 2, vertical. */
function desenharQuadroDirecoes(ctx, [x0, y0, x1, y1], completo) {
  ctx.fillStyle = 'rgba(0,0,0,0.82)'; ctx.beginPath(); ctx.roundRect(x0, y0, x1 - x0, y1 - y0, 14); ctx.fill();
  ctx.strokeStyle = '#444'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = FC(30); ctx.textBaseline = 'middle'; ctx.fillText('Como as câmeras ficam apontadas', x0 + 20, y0 + 26);
  const cone = (x, y, d, cor, r) => { const a0 = ((d - 18 - 90) * Math.PI) / 180, a1 = ((d + 18 - 90) * Math.PI) / 180; ctx.fillStyle = cor; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, a0, a1); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1; };
  // transversal (horizontal)
  const cx = x0 + 180, cy = y0 + 78;
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(x0 + 20, cy - 16, 320, 32);
  cone(cx, cy, 90, COR.nova, 155); cone(cx, cy, 270, COR.nova, 155);
  seta(ctx, cx, cy, 90, COR.nova, 70); seta(ctx, cx, cy, 270, COR.nova, 70); quadrado(ctx, cx, cy, 11, COR.nova);
  ctx.fillStyle = '#fff'; ctx.font = FC(26); ctx.textAlign = 'center'; ctx.fillText('Transversal (corredor horizontal)', cx, cy + 46);
  ctx.fillStyle = '#bdbdbd'; ctx.font = FB(22, 500); ctx.fillText('aponta para leste e oeste', cx, cy + 74);
  if (completo) {
    const vx = x0 + 470, vy = y0 + 83;
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(vx - 16, y0 + 46, 32, 64);
    cone(vx, vy - 5, 0, COR.comp, 34); cone(vx, vy - 5, 180, COR.comp, 34);
    seta(ctx, vx, vy - 5, 0, COR.comp, 32); seta(ctx, vx, vy - 5, 180, COR.comp, 32); quadrado(ctx, vx, vy - 5, 11, COR.comp);
    ctx.fillStyle = '#fff'; ctx.font = FC(26); ctx.fillText('Vertical (rua)', vx + 2, y1 - 50);
    ctx.fillStyle = '#bdbdbd'; ctx.font = FB(22, 500); ctx.fillText('aponta para norte e sul', vx + 2, y1 - 22);
  }
  ctx.textAlign = 'left';
}

/** Quadro da legenda das placas "Feira Monitorada 24H". */
function desenharQuadroPlacas(ctx, [x0, y0, x1, y1], placas) {
  ctx.fillStyle = '#161616'; ctx.beginPath(); ctx.roundRect(x0, y0, x1 - x0, y1 - y0, 12); ctx.fill();
  ctx.strokeStyle = PL.COR_PLACA; ctx.lineWidth = 3; ctx.stroke();
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const c = PL.contarPlacas(placas);
  ctx.fillStyle = '#fff'; ctx.font = FC(26); ctx.fillText(`Placas "${PL.PLACA.texto}"`, x0 + 16, y0 + 22);
  const [l1, l2, l3] = PL.legendaPlacas(placas);
  PL.desenharPlaca(ctx, x0 + 30, y0 + 56, 30); ctx.font = FC(23); ctx.fillText(l1, x0 + 54, y0 + 56);
  PL.desenharPlaca(ctx, x0 + 30, y0 + 88, 18); ctx.fillText(l2, x0 + 54, y0 + 88);
  ctx.fillStyle = '#ffb3b8'; ctx.font = FC(22); ctx.fillText(l3, x0 + 16, y0 + 116);
  void c;
}

/** Rótulos dos lugares, portões, ruas e transversais, procurando lugar livre (sem cobrir câmeras). */
function rotulos(ctx, base, Pt, obst, ocupados0 = []) {
  const ocupados = [...ocupados0];
  const folga = 16;
  const livre = ([x0, y0, x1, y1]) => !obst.some(([x, y]) => x > x0 - folga && x < x1 + folga && y > y0 - folga && y < y1 + folga)
    && !ocupados.some(([a, b, c, d]) => x0 < c && x1 > a && y0 < d && y1 > b);
  const escolher = (cands) => { const r = cands.find(livre) || cands[0]; ocupados.push(r); return r; };
  const pilula = (txt, cx, cy, fonte, cor, alto, fundo = 'rgba(0,0,0,0.66)') => {
    ctx.font = fonte; const w = ctx.measureText(txt).width + (alto < 30 ? 10 : 18);
    ctx.fillStyle = fundo; ctx.beginPath(); ctx.roundRect(cx - w / 2, cy - alto / 2, w, alto, 8); ctx.fill();
    ctx.fillStyle = cor; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, cx, cy + 1); ctx.textAlign = 'left';
  };
  const colocar = (txt, x, y, fonte, alto, cor, cands, fundo) => {
    ctx.font = fonte; const w = ctx.measureText(txt).width + (alto < 30 ? 10 : 18);
    const rs = cands.map(([dx, dy]) => [x + dx - w / 2, y + dy - alto / 2, x + dx + w / 2, y + dy + alto / 2]);
    const [a, b, c] = escolher(rs);
    pilula(txt, (a + c) / 2, b + alto / 2, fonte, cor, alto, fundo);
  };
  const perto = (passo, n = 3) => { const l = [[0, 0]]; for (let i = 1; i <= n; i++) for (const [ux, uy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) l.push([ux * passo * i * 1.6, uy * passo * i]); return l; };
  const pl = (x, y) => Pt(base.planoParaLL(P.uv(x, y)));
  // ruas: números numa fileira no alto e outra embaixo
  for (const r of P.RUAS) {
    const t = r.id === 'RLJ' ? 'Lojas' : pad2(r.n);
    const [x1, y1] = pl(r.x, P.Y_NORTE + 42);
    colocar(t, x1, y1, FC(22), 28, '#fde68a', [[0, 0], [0, 20], [0, 40], [0, -14]], 'rgba(0,0,0,0.72)');
    const [x2, y2] = pl(r.x, r.y1 - 40);
    colocar(t, x2, y2, FC(22), 28, '#fde68a', [[0, 0], [0, -20], [0, -40], [0, 14]], 'rgba(0,0,0,0.72)');
  }
  // transversais: no lado oeste de cada uma
  for (const t of P.TRANSVERSAIS) {
    const txt = t.n === 0 ? 'Corredor norte' : t.n === 14 ? 'Corredor sul' : `Transv. ${t.n}`;
    ctx.font = FC(25); const w = ctx.measureText(txt).width + 18;
    const [x, y] = pl(t.x0, t.y);
    colocar(txt, x - w / 2 - 14, y, FC(25), 32, '#bae6fd', [[0, 0], [0, -24], [0, 24], [-30, 0], [-30, -24], [-30, 24]], 'rgba(0,0,0,0.72)');
  }
  // lugares
  for (const r of base.rotulos) {
    const [x, y] = Pt(base.planoParaLL(r.uv));
    colocar(r.t, x, y, FC(r.grande ? 40 : 34), r.grande ? 50 : 44, r.grande ? '#5fd3ff' : '#fff', perto(30, 4));
  }
  // portões
  for (const g of base.portoes) {
    const [x, y] = Pt(g.ll);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 4; ctx.strokeRect(x - 9, y - 9, 18, 18); ctx.fillRect(x - 9, y - 9, 18, 18);
    const txt = `Portão ${pad2(g.n)}`;
    ctx.font = FC(30); const w = ctx.measureText(txt).width + 18;
    const cands = [];
    for (const d of [34, 58, 86, 116]) for (const [ux, uy] of [[0, -1], [0, 1], [1, 0], [-1, 0], [0.8, -0.8], [-0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) cands.push([ux * (d + (ux ? w / 2 - 16 : 0)), uy * d]);
    colocar(txt, x, y, FC(30), 40, '#fff', cands);
  }
}

function legendaCodigo(ctx, txt, x, y, cor = '#fff', tam = 22) {
  ctx.font = FC(tam); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.95)'; ctx.lineJoin = 'round'; ctx.strokeText(txt, x, y);
  ctx.fillStyle = cor; ctx.fillText(txt, x, y); ctx.textAlign = 'left';
}

// ------------------------------------------------------------------ páginas
export async function exportarPlanoPDF({ base, pontos, completo, motor }) {
  await Promise.all([document.fonts.load(FC(30)), document.fonts.load(FB(30, 600)), document.fonts.load(FB(30, 500))]);
  const plano = completo ? 'Plano 2 – Completo' : 'Plano 1 – Base';
  const doPlano = pontos.filter((p) => !p.apagado && (NOVOS.includes(p.tipo) || (completo && p.tipo === 'complemento')));
  const novas = ordenarNovas(doPlano);
  const llDe = (p) => base.planoParaLL(p.plano);
  const repos = new Map(pontos.filter((p) => p.tipo === 'reposicionar' && p.origemId).map((p) => [p.origemId, p]));
  const exist = base.existentes;
  const paradas = exist.filter((e) => e.parada).length;
  const total = exist.length + novas.length;
  const nComp = novas.filter((p) => p.tipo === 'complemento').length;
  const TOTAL_PAG = 6;
  const fundo = await fazerFundo(base);
  const Pt = fundo.Pt;
  const adm = P.PREDIOS.find((r) => r.id === 'adm').r;
  const srv = Pt(base.planoParaLL(P.uv((adm[0] + adm[2]) / 2, (adm[1] + adm[3]) / 2)));
  const srvRet = [srv[0] - 30, srv[1] - 36, srv[0] + 30, srv[1] + 36];
  const paginas = [];
  const novaPagMapa = () => { const [cv, ctx] = novoCanvas(); ctx.drawImage(fundo.cv, 0, 0); return [cv, ctx]; };
  const corNova = (p) => (p.tipo === 'complemento' ? COR.comp : COR.nova);

  // 1 · como está hoje
  {
    const [cv, ctx] = novaPagMapa();
    const pts = exist.map((e) => ({ e, xy: Pt(e.ll) }));
    rotulos(ctx, base, Pt, pts.flatMap(({ xy: [x, y] }) => [[x, y], [x, y + 28]]));
    for (const { e, xy: [x, y] } of pts) circulo(ctx, x, y, 11, e.cor);
    for (const { e, xy: [x, y] } of pts) legendaCodigo(ctx, e.codigo, x, y + 29, '#fff', 21);
    await cabecalho(ctx, { plano, pagina: 'Como está hoje', sub: `Feira da Fundac, Caruaru · câmeras que já existem: ${exist.length}${paradas ? ` (${paradas} paradas, em vermelho)` : ''}` });
    rodape(ctx, { itens: [{ forma: 'circulo', cor: COR.ok, texto: 'Funcionando' }, { forma: 'circulo', cor: COR.erro, texto: 'Parada / sem sinal' }, { forma: 'circulo', cor: '#9ca3af', texto: 'Não sei' }], n: 2, total: TOTAL_PAG });
    paginas.push(cv);
  }
  // 2 · o que vamos instalar
  {
    const [cv, ctx] = novaPagMapa();
    const pn = novas.map((p) => ({ p, xy: Pt(llDe(p)) }));
    const posCod = ({ p, xy: [x, y] }) => { const sul = (p.direcoes || []).some((d) => d > 120 && d < 240); return [x, sul ? y - 34 : y + 34]; };
    const obst = [...exist.map((e) => Pt(e.ll)), ...pn.flatMap((q) => [q.xy, posCod(q), ...(q.p.direcoes || []).map((d) => [q.xy[0] + Math.sin((d * Math.PI) / 180) * 40, q.xy[1] - Math.cos((d * Math.PI) / 180) * 40])])];
    const quadro = [30, CH - BASE - 178, completo ? 640 : 380, CH - BASE - 20];
    // placas "Feira Monitorada 24H": só na proposta completa
    const placas = completo ? PL.gerarPlacas(pontos) : [];
    const pp = placas.map((pl) => { const [x, y] = Pt(llDe(pl)); const h = pl.grande ? 40 : 24; const [dx, dy] = PL.deslocamento(pl, pl.grande ? 34 : 22); return { pl, x: x + dx, y: y + dy, h }; });
    const quadroPl = completo ? [1830, 10, CW - 16, TOPO - 10] : null;
    for (const q of pp) obst.push([q.x, q.y], [q.x, q.y + q.h / 2 + 14]);
    rotulos(ctx, base, Pt, obst, [srvRet, quadro]);
    for (const e of exist) { const [x, y] = Pt(e.ll); circulo(ctx, x, y, 9, '', { apagado: true }); }
    // visão de cada câmera nova: cone com a abertura da lente e o alcance
    for (const { p, xy: [x, y] } of pn) {
      const r = fundo.raioPx(llDe(p), Math.min(Number(p.alcance) || 25, 35)), ab = Number(p.abertura) || 60;
      for (const d of p.direcoes || []) {
        const a0 = ((d - ab / 2 - 90) * Math.PI) / 180, a1 = ((d + ab / 2 - 90) * Math.PI) / 180;
        ctx.save(); ctx.fillStyle = corNova(p); ctx.globalAlpha = 0.28; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, a0, a1); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = 0.9; ctx.strokeStyle = corNova(p); ctx.lineWidth = 2.5; ctx.setLineDash([10, 7]); ctx.stroke(); ctx.restore();
      }
    }
    for (const { p, xy: [x, y] } of pn) for (const d of p.direcoes || []) seta(ctx, x, y, d, corNova(p));
    desenharQuadroDirecoes(ctx, quadro, completo);
    for (const q of pp) { PL.desenharPlaca(ctx, q.x, q.y, q.h); legendaCodigo(ctx, q.pl.codigo, q.x, q.y + q.h / 2 + 14, '#ffb3b8', 20); }
    for (const { p, xy: [x, y] } of pn) quadrado(ctx, x, y, 12, corNova(p));
    for (const q of pn) { const [x, y] = posCod(q); legendaCodigo(ctx, q.p.codigo, x, y, corNova(q.p), 24); }
    servidor(ctx, srv[0], srv[1]);
    legendaCodigo(ctx, 'Servidor de IA', srv[0], srv[1] - 52, COR.servidor, 30);
    await cabecalho(ctx, { plano, pagina: 'O que vamos instalar', sub: `${novas.length} câmeras novas${nComp ? ` (${novas.length - nComp} base + ${nComp} complemento)` : ''} · o cone mostra para onde ${nComp ? 'aponta' : 'cada uma aponta'} e até onde enxerga` });
    if (quadroPl) desenharQuadroPlacas(ctx, quadroPl, placas);
    const itens = [{ forma: 'apagado', texto: 'Câmera que já existe' }, { forma: 'seta', cor: COR.nova, texto: completo ? 'Nova (base)' : 'Câmera nova e direção' }];
    if (completo) itens.push({ forma: 'seta', cor: COR.comp, texto: 'Nova (complemento)' });
    itens.push({ forma: 'servidor', texto: 'Servidor de IA' });
    rodape(ctx, { itens, n: 3, total: TOTAL_PAG });
    paginas.push(cv);
  }
  // 3 · como vai ficar
  {
    const [cv, ctx] = novaPagMapa();
    // Plano 2: as câmeras dos portões que serão substituídas não aparecem (ficariam duplicadas com as novas)
    const substituidas = new Set(completo ? pontos.filter((p) => !p.apagado && p.tipo === 'substituir' && p.origemId).map((p) => p.origemId) : []);
    const pe = exist.filter((e) => !substituidas.has(e.id)).map((e) => { const r = repos.get(e.id); return Pt(r ? llDe(r) : e.ll); });
    const pn = novas.map((p) => Pt(llDe(p)));
    rotulos(ctx, base, Pt, [...pe, ...pn], [srvRet]);
    for (const [x, y] of pe) circulo(ctx, x, y, 11, COR.ok);
    for (const [x, y] of pn) quadrado(ctx, x, y, 11, COR.ok);
    servidor(ctx, srv[0], srv[1]);
    legendaCodigo(ctx, 'Servidor de IA', srv[0], srv[1] - 52, COR.servidor, 30);
    await cabecalho(ctx, { plano, pagina: 'Como vai ficar', sub: 'Todas funcionando: existentes, novas e paradas recuperadas', chips: [[exist.length, 'existentes', '#d4d4d4'], [novas.length, 'novas', COR.nova], [total, 'total', COR.ok]] });
    rodape(ctx, { itens: [{ forma: 'circulo', cor: COR.ok, texto: 'Existente (inclui as recuperadas)' }, { forma: 'quadrado', cor: COR.ok, texto: 'Nova' }, { forma: 'servidor', texto: 'Servidor de IA' }], n: 4, total: TOTAL_PAG });
    paginas.push(cv);
  }
  // 4 · observações
  {
    const [cv, ctx] = novoCanvas();
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, CW, CH);
    const obs = [
      ['Câmeras que já existem', 'Serão aproveitadas e não serão removidas. Algumas podem mudar de posição ou direção durante a instalação.'],
      ['Portões', '2,5 a 3 m de altura, inclinação máxima de 15 a 20° para baixo.'],
      ['Transversais (corredores horizontais)', 'Instalar apontando ao longo da transversal, para os dois lados (leste e oeste), como mostram as setas do mapa.'],
      ...(completo ? [['Complemento (corredores verticais)', 'Instalar apontando ao longo da rua, para os dois lados (norte e sul), como mostram as setas roxas do mapa.']] : []),
      ['Posições pelo satélite', 'Cada câmera já está marcada no mapa sobre a imagem de satélite. No local, o instalador acompanha a localização do próprio celular no mapa para instalar no lugar certo.'],
      ['Servidor de IA', 'Uma CPU dedicada à IA, no escritório da ADM Feira (marcado no mapa). Precisa de local fechado com chave, energia estável com nobreak, ventilação ou ar-condicionado, espaço para um rack pequeno e ser o ponto central da rede, onde chegam os cabos das câmeras e a internet.'],
    ];
    let y = TOPO + 80;
    const xT = 90, xD = 860, wD = CW - xD - 90;
    for (const [t, d] of obs) {
      ctx.font = FB(38, 500); const ls = quebrarCv(ctx, d, wD);
      const h = Math.max(1, ls.length) * 54;
      ctx.fillStyle = t.startsWith('Servidor') ? COR.servidor : t.startsWith('Complemento') ? COR.comp : '#0ea5e9';
      ctx.beginPath(); ctx.roundRect(xT - 30, y - 4, 10, h - 6, 4); ctx.fill();
      ctx.fillStyle = '#111'; ctx.font = FC(44); ctx.textBaseline = 'top'; ctx.fillText(t, xT, y - 4);
      ctx.font = FB(38, 500); ctx.fillStyle = '#222';
      ls.forEach((l, i) => ctx.fillText(l, xD, y + i * 54));
      y += h + 52;
      ctx.strokeStyle = '#e5e5e5'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(xT - 30, y - 26); ctx.lineTo(CW - 80, y - 26); ctx.stroke();
    }
    ctx.textBaseline = 'alphabetic';
    await cabecalho(ctx, { plano, pagina: 'Observações', sub: `${novas.length} câmeras novas + ${exist.length} que já existem = ${total} câmeras` });
    rodape(ctx, { itens: [], n: 5, total: TOTAL_PAG, fundoClaro: true });
    paginas.push(cv);
  }
  // 6 · mapa de calor do que vai ser monitorado (todas funcionando)
  {
    const [cv, ctx] = novaPagMapa();
    const cams = pontos.filter((p) => !p.apagado && p.tipo !== 'feirante_avaliar' && (p.tipo !== 'complemento' || completo) && ((p.abertura || 0) >= 360 || (p.direcoes || []).length))
      .map((p) => { const [x, y] = P.px(p.plano); return { x, y, direcoes: p.direcoes || [], abertura: Number(p.abertura) || 60, ...J.alcancesVisao(p) }; });
    const m = J.mapaVisao(motor, cams);
    const hc = document.createElement('canvas'); hc.width = m.w; hc.height = m.h;
    const h2 = hc.getContext('2d'); const im = h2.createImageData(m.w, m.h);
    for (let n = 0; n < m.w * m.h; n++) {
      const k = n * 4;
      if (m.id[n]) { im.data[k] = 34; im.data[k + 1] = 220; im.data[k + 2] = 94; im.data[k + 3] = Math.round(255 * Math.min(0.9, 0.5 + 0.16 * (m.id[n] - 1))); }
      else if (m.det[n]) { im.data[k] = 250; im.data[k + 1] = 204; im.data[k + 2] = 21; im.data[k + 3] = Math.round(255 * Math.min(0.75, 0.4 + 0.14 * (m.det[n] - 1))); }
    }
    h2.putImageData(im, 0, 0);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, TOPO, CW, CH - TOPO - BASE);
    const N = 24;
    const pt = (i, j) => Pt(base.planoParaLL([(m.x0 + (i / N) * m.w * m.passo) / P.PW, (m.y0 + (j / N) * m.h * m.passo) / P.PH]));
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const s00 = [(i / N) * m.w, (j / N) * m.h], s10 = [((i + 1) / N) * m.w, (j / N) * m.h], s01 = [(i / N) * m.w, ((j + 1) / N) * m.h], s11 = [((i + 1) / N) * m.w, ((j + 1) / N) * m.h];
      triangulo(ctx, hc, [s00, s10, s11], [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1)]);
      triangulo(ctx, hc, [s00, s11, s01], [pt(i, j), pt(i + 1, j + 1), pt(i, j + 1)]);
    }
    const pc = cams.map((c) => Pt(base.planoParaLL(P.uv(c.x, c.y))));
    rotulos(ctx, base, Pt, pc, [srvRet]);
    for (const [x, y] of pc) circulo(ctx, x, y, 7, '#fff');
    servidor(ctx, srv[0], srv[1], 0.8);
    await cabecalho(ctx, { plano, pagina: 'O que vai ser monitorado', sub: `Mapa de calor: verde reconhece a pessoa, amarelo vê o movimento · ${Math.round(m.pctId)}% da área da feira com identificação e ${Math.round(m.pctDet)}% com detecção` });
    rodape(ctx, { itens: [{ forma: 'faixa', cor: 'rgba(34,220,94,0.9)', texto: 'Identificação (até ~25 m)' }, { forma: 'faixa', cor: 'rgba(250,204,21,0.85)', texto: 'Detecção (até ~50 m)' }, { forma: 'circulo', cor: '#fff', texto: 'Câmera' }, { forma: 'servidor', texto: 'Servidor de IA' }], n: 6, total: TOTAL_PAG });
    paginas.push(cv);
  }
  // capa: números em destaque, com o mapa do que vamos instalar ao lado
  {
    const [cv, ctx] = novoCanvas();
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, CW, CH);
    const logo = await carregarImagem('img/aip-logo.png');
    if (logo) ctx.drawImage(logo, 90, 90, 260, 260 * (586 / 2238));
    ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fff'; ctx.font = FC(96); ctx.fillText(plano, 90, 300);
    ctx.font = FB(40, 600); ctx.fillStyle = '#5fd3ff'; ctx.fillText('Projeto de câmeras · Feira da Fundac, Caruaru', 90, 362);
    const g = (k) => novas.filter((p) => grupoDe(p) === k).length;
    const cards = [
      [novas.length, 'câmeras novas serão adicionadas', COR.nova],
      [exist.length, 'câmeras já existem e continuam', '#d4d4d4'],
      [total, 'câmeras no total', COR.ok],
    ];
    let y = 430;
    for (const [n, t, cor] of cards) {
      ctx.fillStyle = '#141414'; ctx.beginPath(); ctx.roundRect(90, y, 900, 250, 22); ctx.fill();
      ctx.strokeStyle = cor; ctx.lineWidth = 5; ctx.stroke();
      ctx.fillStyle = cor; ctx.font = FC(190); ctx.textBaseline = 'middle'; ctx.fillText(String(n), 140, y + 132);
      const wn = ctx.measureText(String(n)).width;
      ctx.fillStyle = '#fff'; ctx.font = FB(46, 600);
      quebrarCv(ctx, t, 900 - wn - 140).forEach((l, i, a) => ctx.fillText(l, 140 + wn + 50, y + 125 + (i - (a.length - 1) / 2) * 58));
      y += 290;
    }
    ctx.textBaseline = 'alphabetic';
    const det = [`${g('portoes')} nos portões`, `${g('estac')} no estacionamento`, `${g('trans')} nas transversais (horizontais)`, ...(completo ? [`${g('comp')} no complemento (verticais)`] : [])];
    ctx.font = FB(34, 500); ctx.fillStyle = '#bdbdbd';
    ctx.fillText(`Novas: ${det.join(' · ')}`, 90, y + 40);
    // miniatura do mapa "o que vamos instalar"
    const mini = paginas[1], mx = 1050, my = 430, mw = CW - mx - 90, mh = mw * ((CH - TOPO - BASE) / CW);
    ctx.drawImage(mini, 0, TOPO, CW, CH - TOPO - BASE, mx, my, mw, mh);
    ctx.strokeStyle = '#333'; ctx.lineWidth = 3; ctx.strokeRect(mx, my, mw, mh);
    ctx.font = FB(30, 600); ctx.fillStyle = '#9a9a9a'; ctx.fillText('Onde entram as câmeras novas (detalhe na página 3)', mx, my + mh + 46);
    rodape(ctx, { itens: [], n: 1, total: TOTAL_PAG, fundoClaro: true });
    paginas.unshift(cv);
  }

  const pdf = new Pdf();
  for (const cv of paginas) {
    const jpg = new Uint8Array(await (await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.9))).arrayBuffer());
    pdf.pagina(); pdf.imagem(jpg, CW, CH, 0, 0, pdf.W, pdf.H);
  }
  const nome = completo ? 'fundac-plano2-completo.pdf' : 'fundac-plano1-base.pdf';
  return new File([pdf.gerar()], nome, { type: 'application/pdf' });
}
