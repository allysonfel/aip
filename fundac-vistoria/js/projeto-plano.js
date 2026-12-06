// PDF do plano para a equipe de instalação (Plano 1 – Base e Plano 2 – Completo):
// 1 como está hoje · 2 o que vamos instalar · 3 como vai ficar · 4 lista das novas · 5 observações.
// Cada página é desenhada num canvas (tipografia da AIP) e vira uma imagem JPEG numa página A4 deitada.
import * as P from './projeto-dados.js';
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

/** Configuração mínima sugerida do servidor de IA para o número de câmeras. */
function servidorPara(n) {
  if (n <= 135) return `Para ${n} câmeras: processador Intel Core i7 ou AMD Ryzen 7 (8 núcleos ou mais) · 32 GB de memória · placa de vídeo NVIDIA RTX 4070 (12 GB) · SSD de 1 TB para o sistema + 6 HDs de 10 TB para gravação (cerca de 15 dias).`;
  return `Para ${n} câmeras: processador Intel Core i9 ou AMD Ryzen 9 (12 núcleos ou mais) · 64 GB de memória · placa de vídeo NVIDIA RTX 4080 (16 GB) · SSD de 1 TB para o sistema + 8 HDs de 8 TB para gravação (cerca de 15 dias).`;
}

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
  return { cv, Pt };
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
  ctx.fillText(`Posições aproximadas: confirmar em campo · ${fundoClaro ? '' : 'Satélite: Esri, Maxar, Earthstar Geographics · '}página ${n} de ${total}`, CW - 40, y + 1);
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
export async function exportarPlanoPDF({ base, pontos, completo }) {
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
  const TOTAL_PAG = 5;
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
    await cabecalho(ctx, { plano, pagina: '1 · Como está hoje', sub: `Feira da Fundac, Caruaru · câmeras que já existem: ${exist.length}${paradas ? ` (${paradas} paradas, em vermelho)` : ''}` });
    rodape(ctx, { itens: [{ forma: 'circulo', cor: COR.ok, texto: 'Funcionando' }, { forma: 'circulo', cor: COR.erro, texto: 'Parada / sem sinal' }, { forma: 'circulo', cor: '#9ca3af', texto: 'Não sei' }], n: 1, total: TOTAL_PAG });
    paginas.push(cv);
  }
  // 2 · o que vamos instalar
  {
    const [cv, ctx] = novaPagMapa();
    const pn = novas.map((p) => ({ p, xy: Pt(llDe(p)) }));
    const posCod = ({ p, xy: [x, y] }) => { const sul = (p.direcoes || []).some((d) => d > 120 && d < 240); return [x, sul ? y - 34 : y + 34]; };
    const obst = [...exist.map((e) => Pt(e.ll)), ...pn.flatMap((q) => [q.xy, posCod(q), ...(q.p.direcoes || []).map((d) => [q.xy[0] + Math.sin((d * Math.PI) / 180) * 40, q.xy[1] - Math.cos((d * Math.PI) / 180) * 40])])];
    rotulos(ctx, base, Pt, obst, [srvRet]);
    for (const e of exist) { const [x, y] = Pt(e.ll); circulo(ctx, x, y, 9, '', { apagado: true }); }
    for (const { p, xy: [x, y] } of pn) for (const d of p.direcoes || []) seta(ctx, x, y, d, corNova(p));
    for (const { p, xy: [x, y] } of pn) quadrado(ctx, x, y, 12, corNova(p));
    for (const q of pn) { const [x, y] = posCod(q); legendaCodigo(ctx, q.p.codigo, x, y, corNova(q.p), 24); }
    servidor(ctx, srv[0], srv[1]);
    legendaCodigo(ctx, 'Servidor de IA', srv[0], srv[1] - 52, COR.servidor, 30);
    await cabecalho(ctx, { plano, pagina: '2 · O que vamos instalar', sub: `${novas.length} câmeras novas${nComp ? ` (${novas.length - nComp} da base + ${nComp} do complemento)` : ''} · a seta mostra para onde cada uma aponta` });
    const itens = [{ forma: 'apagado', texto: 'Câmera que já existe' }, { forma: 'seta', cor: COR.nova, texto: completo ? 'Nova (base)' : 'Câmera nova e direção' }];
    if (completo) itens.push({ forma: 'seta', cor: COR.comp, texto: 'Nova (complemento)' });
    itens.push({ forma: 'servidor', texto: 'Servidor de IA' });
    rodape(ctx, { itens, n: 2, total: TOTAL_PAG });
    paginas.push(cv);
  }
  // 3 · como vai ficar
  {
    const [cv, ctx] = novaPagMapa();
    const pe = exist.map((e) => { const r = repos.get(e.id); return Pt(r ? llDe(r) : e.ll); });
    const pn = novas.map((p) => Pt(llDe(p)));
    rotulos(ctx, base, Pt, [...pe, ...pn], [srvRet]);
    for (const [x, y] of pe) circulo(ctx, x, y, 11, COR.ok);
    for (const [x, y] of pn) quadrado(ctx, x, y, 11, COR.ok);
    servidor(ctx, srv[0], srv[1]);
    legendaCodigo(ctx, 'Servidor de IA', srv[0], srv[1] - 52, COR.servidor, 30);
    await cabecalho(ctx, { plano, pagina: '3 · Como vai ficar', sub: 'Todas funcionando: existentes, novas e paradas recuperadas', chips: [[exist.length, 'existentes', '#d4d4d4'], [novas.length, 'novas', COR.nova], [total, 'total', COR.ok]] });
    rodape(ctx, { itens: [{ forma: 'circulo', cor: COR.ok, texto: 'Existente (inclui as recuperadas)' }, { forma: 'quadrado', cor: COR.ok, texto: 'Nova' }, { forma: 'servidor', texto: 'Servidor de IA' }], n: 3, total: TOTAL_PAG });
    paginas.push(cv);
  }
  // 4 · lista das câmeras novas
  {
    const [cv, ctx] = novoCanvas();
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, CW, CH);
    const linhas = [];
    let g0 = null;
    for (const p of novas) {
      const g = grupoDe(p);
      if (g !== g0) { linhas.push({ grupo: g, n: novas.filter((q) => grupoDe(q) === g).length }); g0 = g; }
      linhas.push({ p, ...descrever(p) });
    }
    const porCol = Math.ceil(linhas.length / 2);
    const y0 = TOPO + 34, hCab = 44, disp = CH - BASE - 24 - y0 - hCab;
    const rh = Math.min(46, Math.floor(disp / porCol));
    const tam = Math.min(25, Math.round(rh * 0.62));
    const colW = (CW - 80 - 50) / 2;
    const cols = [['Código', 0.13], ['Local', 0.5], ['Aponta para', 0.37]];
    for (let c = 0; c < 2; c++) {
      const x0 = 40 + c * (colW + 50);
      ctx.fillStyle = '#111'; ctx.fillRect(x0, y0, colW, hCab);
      let x = x0; ctx.font = FB(24, 600); ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
      for (const [t, w] of cols) { ctx.fillText(t, x + 12, y0 + hCab / 2 + 1); x += w * colW; }
      let y = y0 + hCab, par = false;
      for (const l of linhas.slice(c * porCol, (c + 1) * porCol)) {
        if (l.grupo) {
          ctx.fillStyle = '#e5e7eb'; ctx.fillRect(x0, y, colW, rh);
          ctx.fillStyle = l.grupo === 'comp' ? COR.comp : '#0ea5e9'; ctx.fillRect(x0, y, 8, rh);
          ctx.fillStyle = '#111'; ctx.font = FC(tam + 2); ctx.fillText(`${NOME_GRUPO[l.grupo]} · ${l.n}`, x0 + 18, y + rh / 2 + 1);
          y += rh; par = false; continue;
        }
        if (par) { ctx.fillStyle = '#f5f5f5'; ctx.fillRect(x0, y, colW, rh); }
        let xx = x0;
        const vals = [l.p.codigo, l.local, l.aponta];
        cols.forEach(([, w], j) => {
          let tt = tam; ctx.font = j === 0 ? FC(tt + 2) : FB(tt, 500);
          while (ctx.measureText(vals[j]).width > w * colW - 20 && tt > 14) { tt--; ctx.font = j === 0 ? FC(tt + 2) : FB(tt, 500); }
          ctx.fillStyle = j === 0 ? (l.p.tipo === 'complemento' ? '#7c3aed' : '#0369a1') : '#111';
          ctx.fillText(vals[j], xx + 12, y + rh / 2 + 1); xx += w * colW;
        });
        ctx.strokeStyle = '#e5e5e5'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y + rh); ctx.lineTo(x0 + colW, y + rh); ctx.stroke();
        y += rh; par = !par;
      }
    }
    await cabecalho(ctx, { plano, pagina: '4 · Lista das câmeras novas', sub: `${novas.length} câmeras · ordem: portões, estacionamento, transversais (norte para sul)${completo ? ', complemento' : ''}` });
    rodape(ctx, { itens: [], n: 4, total: TOTAL_PAG, fundoClaro: true });
    paginas.push(cv);
  }
  // 5 · observações
  {
    const [cv, ctx] = novoCanvas();
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, CW, CH);
    const obs = [
      ['Câmeras que já existem', 'Serão aproveitadas e não serão removidas. Algumas podem mudar de posição ou direção durante a instalação.'],
      ['Paradas (Bloco A e Portão 10)', 'Verificar fonte, switch e cabo antes de trocar.'],
      ['Portões', '2,5 a 3 m de altura, inclinação máxima de 15 a 20° para baixo.'],
      [completo ? 'Transversais e complemento' : 'Transversais', 'Lente 6 a 8 mm, alinhadas com o corredor, acima das lonas.'],
      ['Posições', 'São aproximadas: confirmar em campo antes de instalar.'],
      ['Servidor de IA', 'No escritório da ADM Feira (marcado no mapa). Local fechado com chave, energia estável com nobreak, ventilação ou ar-condicionado, espaço para um rack pequeno e ponto central da rede, onde chegam os cabos das câmeras e a internet.'],
      ['Configuração mínima do servidor', servidorPara(total)],
    ];
    let y = TOPO + 80;
    const xT = 90, xD = 760, wD = CW - xD - 90;
    for (const [t, d] of obs) {
      ctx.font = FB(38, 500); const ls = quebrarCv(ctx, d, wD);
      const h = Math.max(1, ls.length) * 54;
      ctx.fillStyle = t.startsWith('Servidor') || t.startsWith('Configuração') ? COR.servidor : '#0ea5e9';
      ctx.beginPath(); ctx.roundRect(xT - 30, y - 4, 10, h - 6, 4); ctx.fill();
      ctx.fillStyle = '#111'; ctx.font = FC(46); ctx.textBaseline = 'top'; ctx.fillText(t, xT, y - 4);
      ctx.font = FB(38, 500); ctx.fillStyle = '#222';
      ls.forEach((l, i) => ctx.fillText(l, xD, y + i * 54));
      y += h + 52;
      ctx.strokeStyle = '#e5e5e5'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(xT - 30, y - 26); ctx.lineTo(CW - 80, y - 26); ctx.stroke();
    }
    ctx.textBaseline = 'alphabetic';
    await cabecalho(ctx, { plano, pagina: '5 · Observações', sub: `${exist.length} existentes + ${novas.length} novas = ${total} câmeras com IA` });
    rodape(ctx, { itens: [], n: 5, total: TOTAL_PAG, fundoClaro: true });
    paginas.push(cv);
  }

  const pdf = new Pdf();
  for (const cv of paginas) {
    const jpg = new Uint8Array(await (await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.9))).arrayBuffer());
    pdf.pagina(); pdf.imagem(jpg, CW, CH, 0, 0, pdf.W, pdf.H);
  }
  const nome = completo ? 'fundac-plano2-completo.pdf' : 'fundac-plano1-base.pdf';
  return new File([pdf.gerar()], nome, { type: 'application/pdf' });
}
