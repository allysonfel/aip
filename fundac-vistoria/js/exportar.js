// Exportar (arquivo completo, CSV e PNG), compartilhar e importar.
import * as D from './dados.js';
import { fotos as dbFotos } from './db.js';
import { imagemTile, urlTile } from './offline.js';
import { baixarFoto } from './sync.js';
import { desenharPlaca, deslocamento, COR_PLACA } from './placas.js';

const carimbo = () => { const d = new Date(), z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}`; };
const dataBR = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR').replace(',', '') : '');
const num = (v, casas = 7) => (v == null || Number.isNaN(v) ? '' : Number(v).toFixed(casas));

// ------------------------------------------------------------------ JSON completo
function blobParaBase64(blob) {
  return new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = erro; r.readAsDataURL(blob); });
}
export async function exportarJSON(est) {
  const fotos = [];
  const quais = new Set(est.pontos.flatMap((p) => p.fotos || []));
  for (const f of await dbFotos.todas()) if (quais.has(f.id) && f.blob) fotos.push({ id: f.id, pontoId: f.pontoId, criadoEm: f.criadoEm, gps: f.gps, tipo: f.blob.type || 'image/jpeg', base64: await blobParaBase64(f.blob) });
  // fotos tiradas em outro aparelho e ainda não abertas neste: busca no sistema
  const tem = new Set(fotos.map((f) => f.id));
  for (const p of est.pontos) for (const id of p.fotos || []) {
    if (tem.has(id)) continue;
    try { const blob = await baixarFoto(id, p.id); fotos.push({ id, pontoId: p.id, criadoEm: p.atualizadoEm, gps: null, tipo: 'image/jpeg', base64: await blobParaBase64(blob) }); tem.add(id); } catch { /* sem internet ou foto ainda não enviada */ }
  }
  const pontos = est.pontos.map(({ _pos, _plano, enviadoEm, ...p }) => { delete p._t; return { ...p, latitude: _pos[0], longitude: _pos[1], plantaX: Math.round(_plano[0] * D.PLANTA.largura), plantaY: Math.round(_plano[1] * D.PLANTA.altura) }; });
  const ids = new Set(pontos.map((p) => p.vistoriaId));
  const vistorias = [...est.vistorias.values()].filter((v) => ids.has(v.id)).map(({ enviadoEm, ...v }) => v);
  const trajeto = est.trajeto.filter((t) => ids.has(t.vistoriaId)).map(({ enviado, ...t }) => t);
  const dados = { app: 'fundac-vistoria', versao: 2, exportadoEm: new Date().toISOString(), vistorias, encaixe: est.encaixe, trajeto, pontos, fotos };
  return new File([JSON.stringify(dados)], `fundac-vistoria-${carimbo()}.json`, { type: 'application/json' });
}

export async function importarArquivo(arq) {
  const d = JSON.parse(await arq.text());
  if (d.app !== 'fundac-vistoria' || !Array.isArray(d.pontos)) throw new Error('arquivo de outro app');
  const fotos = (d.fotos || []).map((f) => {
    const bin = atob(f.base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { id: f.id, pontoId: f.pontoId, criadoEm: f.criadoEm, gps: f.gps, blob: new Blob([bytes], { type: f.tipo || 'image/jpeg' }) };
  });
  const pontos = d.pontos.map(({ latitude, longitude, plantaX, plantaY, ...p }) => p);
  return { pontos, fotos, trajeto: d.trajeto || [], vistorias: d.vistorias || [], encaixe: d.encaixe, conf: d.conferencia, vistoria: d.vistoria };
}

// ------------------------------------------------------------------ CSV
export function exportarCSV(est) {
  const cab = ['vistoria', 'data da vistoria', 'código', 'tipo', 'grupo', 'local', 'rua', 'situação', 'tipo de câmera', 'direção (graus)', 'abertura', 'abertura (graus)', 'alcance (m)', 'altura', 'pega rosto', 'cobertura', 'prioridade IA', 'latitude', 'longitude', 'planta x (px)', 'planta y (px)', 'marcado por', 'ajustado à mão', 'precisão GPS (m)', 'fotos', 'observações', 'criado em', 'alterado em'];
  const linhas = est.pontos.map((p) => {
    const cam = p.tipo === 'camera';
    const fei = p.tipo === 'feirante';
    const ab = D.ABERTURAS.find((a) => a.id === p.abertura);
    const outro = D.OUTROS.find((x) => x.id === p.categoria);
    const v = est.vistorias.get(p.vistoriaId);
    return [
      v ? v.nome : '', v && v.data ? v.data.split('-').reverse().join('/') : '',
      cam || fei ? p.codigo : '', cam ? 'câmera' : fei ? 'câmera de feirante' : (outro ? outro.nome : 'outro ponto'), cam ? p.grupo : '', cam ? p.local : '', cam ? (p.rua ?? '') : '',
      cam ? p.situacao : '', cam ? p.tipoCam : fei ? p.tipoCamF || '' : '', (cam || fei) && p.direcao != null ? Math.round(p.direcao) : '', cam && ab ? ab.nome : '', cam && ab ? ab.graus : '', cam ? p.alcance : '',
      cam ? (D.ALTURAS.find((a) => a.id === p.altura)?.nome || '') : '', cam ? p.rosto : '', cam ? (p.cobre || []).join(', ') : '', cam ? (p.prioridadeIA || '') : '',
      num(p._pos[0]), num(p._pos[1]), Math.round(p._plano[0] * D.PLANTA.largura), Math.round(p._plano[1] * D.PLANTA.altura),
      p.origem === 'gps' ? 'GPS' : 'toque no mapa', p.manual ? 'sim' : 'não', p.gps ? Math.round(p.gps.acc) : '', (p.fotos || []).length, [fei ? [p.box && `box ${p.box}`, p.nomeFeirante, p.marcaModelo, p.acesso && `RTSP/ONVIF: ${p.acesso}`, p.resolucao, p.corredor && `pega o corredor: ${p.corredor}`, p.autoriza && `dono autoriza: ${p.autoriza}`].filter(Boolean).join(' · ') : '', (p.obs || '').replace(/\s+/g, ' ').trim()].filter(Boolean).join(' · '),
      dataBR(p.criadoEm), dataBR(p.atualizadoEm),
    ];
  });
  const cel = (v) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const csv = '﻿' + [cab, ...linhas].map((l) => l.map(cel).join(';')).join('\r\n');
  return new File([csv], `fundac-vistoria-${carimbo()}.csv`, { type: 'text/csv' });
}

// ------------------------------------------------------------------ PNG do mapa
export function mundo([lat, lng], z) {
  const n = 256 * 2 ** z;
  const s = Math.sin((lat * Math.PI) / 180);
  return [((lng + 180) / 360) * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n];
}
export function carregarImagem(src) { return new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }); }
export function triangulo(ctx, img, s, d) {
  const [[x0, y0], [x1, y1], [x2, y2]] = s, [[u0, v0], [u1, v1], [u2, v2]] = d;
  const det = x0 * (y1 - y2) + x1 * (y2 - y0) + x2 * (y0 - y1);
  if (!det) return;
  const lin = (w0, w1, w2) => [
    (w0 * (y1 - y2) + w1 * (y2 - y0) + w2 * (y0 - y1)) / det,
    (w0 * (x2 - x1) + w1 * (x0 - x2) + w2 * (x1 - x0)) / det,
    (w0 * (x1 * y2 - x2 * y1) + w1 * (x2 * y0 - x0 * y2) + w2 * (x0 * y1 - x1 * y0)) / det,
  ];
  const [a, c, e] = lin(u0, u1, u2), [b, dd, f] = lin(v0, v1, v2);
  const cx = (u0 + u1 + u2) / 3, cy = (v0 + v1 + v2) / 3;
  const ex = (u, v) => [u + (u - cx) * 0.02 + Math.sign(u - cx) * 0.6, v + (v - cy) * 0.02 + Math.sign(v - cy) * 0.6];
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...ex(u0, v0)); ctx.lineTo(...ex(u1, v1)); ctx.lineTo(...ex(u2, v2)); ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, dd, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

export async function exportarPNG(est) {
  const zt = est.provedor === 'mapbox' ? 19 : 18;
  const zr = 19; // escala de desenho
  const k = 2 ** (zr - zt);
  const cantos = est.encaixe.map((c) => mundo(c, zr));
  const novas = est.novas || [];
  const extraPlacas = est.legendaPlacas ? 92 : 0;
  const margem = 70, topo = 96, base = (novas.length ? (est.notaLegenda ? 150 : 116) : 70) + extraPlacas;
  const minx = Math.floor(Math.min(...cantos.map((c) => c[0])) - margem), maxx = Math.ceil(Math.max(...cantos.map((c) => c[0])) + margem);
  const miny = Math.floor(Math.min(...cantos.map((c) => c[1])) - margem), maxy = Math.ceil(Math.max(...cantos.map((c) => c[1])) + margem);
  const W = Math.ceil(maxx - minx), H = Math.ceil(maxy - miny) + topo + base;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const P = (ll) => { const [x, y] = mundo(ll, zr); return [x - minx, y - miny + topo]; };

  // satélite
  ctx.save();
  ctx.beginPath(); ctx.rect(0, topo, W, H - topo - base); ctx.clip();
  const t0 = [Math.floor(minx / k / 256), Math.floor(miny / k / 256)], t1 = [Math.floor(maxx / k / 256), Math.floor(maxy / k / 256)];
  const base_ = urlTile(est.provedor, est.mapboxToken);
  const tarefas = [];
  for (let x = t0[0]; x <= t1[0]; x++) for (let y = t0[1]; y <= t1[1]; y++) {
    const u = base_.replace('{z}', zt).replace('{x}', x).replace('{y}', y);
    tarefas.push(imagemTile(u).then((img) => { if (img) ctx.drawImage(img, x * 256 * k - minx, y * 256 * k - miny + topo, 256 * k + 1, 256 * k + 1); }));
  }
  await Promise.all(tarefas);
  ctx.restore();

  // planta (perspectiva por malha de triângulos)
  if (est.camadas.planta) {
    const img = await carregarImagem(D.PLANTA.arquivo);
    if (img) {
      ctx.save();
      ctx.globalAlpha = est.opacidade;
      const N = 20, iw = img.naturalWidth, ih = img.naturalHeight;
      const pt = (i, j) => P(est.planoParaLL([i / N, j / N]));
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const s00 = [(i / N) * iw, (j / N) * ih], s10 = [((i + 1) / N) * iw, (j / N) * ih], s01 = [(i / N) * iw, ((j + 1) / N) * ih], s11 = [((i + 1) / N) * iw, ((j + 1) / N) * ih];
        const d00 = pt(i, j), d10 = pt(i + 1, j), d01 = pt(i, j + 1), d11 = pt(i + 1, j + 1);
        triangulo(ctx, img, [s00, s10, s11], [d00, d10, d11]);
        triangulo(ctx, img, [s00, s11, s01], [d00, d11, d01]);
      }
      ctx.restore();
    }
  }

  // visão: sombreia o satélite e pinta o mapa de calor (canvas na grade da planta, deformado pela malha)
  if (est.visao) {
    ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.fillRect(0, topo, W, H - topo - base);
    const v = est.visao, N = 24;
    const uv = (i, j) => [(v.x0 + (i / N) * v.w * v.passo) / D.PLANTA.largura, (v.y0 + (j / N) * v.h * v.passo) / D.PLANTA.altura];
    const pt = (i, j) => P(est.planoParaLL(uv(i, j)));
    ctx.save(); ctx.imageSmoothingEnabled = true;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const s00 = [(i / N) * v.w, (j / N) * v.h], s10 = [((i + 1) / N) * v.w, (j / N) * v.h], s01 = [(i / N) * v.w, ((j + 1) / N) * v.h], s11 = [((i + 1) / N) * v.w, ((j + 1) / N) * v.h];
      triangulo(ctx, v.img, [s00, s10, s11], [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1)]);
      triangulo(ctx, v.img, [s00, s11, s01], [pt(i, j), pt(i + 1, j + 1), pt(i, j + 1)]);
    }
    ctx.restore();
  }

  const sombra = (f) => { ctx.save(); ctx.shadowColor = '#000'; ctx.shadowBlur = 5; f(); ctx.restore(); };
  const oculta = (p) => est.ocultarIds && est.ocultarIds.has(p.id);
  const cinza = (p) => est.cinzaIds && est.cinzaIds.has(p.id);
  const dirDe = (p) => (est.direcaoNova && est.direcaoNova.has(p.id) ? est.direcaoNova.get(p.id) : p.direcao);
  const corDe = (p) => (cinza(p) ? '#6b7280' : est.corPino(p));
  const rCam = est.iconesPequenos ? 6 : 10;
  // nomes dos lugares e dos portões: sem cobrir as câmeras (procura um lugar livre por perto)
  const obst = [...est.pontos.filter((p) => !oculta(p)).map((p) => P(p._pos)), ...novas.map((n) => P(n.ll))];
  if (!est.iconesPequenos) obst.push(...obst.map(([x, y]) => [x, y + 22])); // códigos embaixo das câmeras
  const folga = rCam + 5, ocupados = [];
  const livre = ([x0, y0, x1, y1]) => !obst.some(([x, y]) => x > x0 - folga && x < x1 + folga && y > y0 - folga && y < y1 + folga)
    && !ocupados.some(([a, b, c, d]) => x0 < c && x1 > a && y0 < d && y1 > b);
  const escolher = (cands) => { const r = cands.find(livre) || cands[0]; ocupados.push(r); return r; };
  const pilula = (txt, cx, cy, fonte, cor) => {
    ctx.font = fonte; const w = ctx.measureText(txt).width + 14;
    ctx.fillStyle = 'rgba(0,0,0,0.62)'; ctx.beginPath(); ctx.roundRect(cx - w / 2, cy - 12, w, 24, 6); ctx.fill();
    ctx.fillStyle = cor; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, cx, cy + 1); ctx.textAlign = 'left';
  };
  if (est.rotulosLugares) {
    for (const r of est.rotulosLugares) {
      const [x, y] = P(est.planoParaLL(r.uv));
      const fonte = r.grande ? '700 22px "Barlow Condensed", sans-serif' : '700 18px "Barlow Condensed", sans-serif';
      ctx.font = fonte; const w = ctx.measureText(r.t).width + 14;
      const cands = [];
      for (const dy of [0, -26, 26, -50, 50, -76, 76]) for (const dx of [0, -50, 50, -100, 100]) cands.push([x + dx - w / 2, y + dy - 12, x + dx + w / 2, y + dy + 12]);
      const [a, b, c] = escolher(cands);
      pilula(r.t, (a + c) / 2, b + 12, fonte, r.cor || '#fff');
    }
  }
  // portões
  const fonteP = '700 16px "Barlow Condensed", sans-serif';
  for (const g of est.portoes) {
    const [x, y] = P(g.ll);
    ctx.fillStyle = g.inicio ? '#5fd3ff' : '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
    ctx.strokeRect(x - 7, y - 7, 14, 14); ctx.fillRect(x - 7, y - 7, 14, 14);
    if (!est.rotulosLugares) { ctx.font = '700 15px "Barlow Condensed", sans-serif'; ctx.textBaseline = 'middle'; sombra(() => { ctx.fillStyle = g.inicio ? '#5fd3ff' : '#fff'; ctx.fillText(g.inicio ? `Portão ${g.n} · Entrada` : `Portão ${g.n}`, x + 11, y); }); continue; }
    const txt = g.inicio ? `Portão ${String(g.n).padStart(2, '0')} · Entrada` : `Portão ${String(g.n).padStart(2, '0')}`;
    ctx.font = fonteP; const w = ctx.measureText(txt).width + 14;
    const cands = [];
    for (const d of [24, 44, 66, 90]) for (const [ux, uy] of [[0, -1], [0, 1], [1, 0], [-1, 0], [0.8, -0.8], [-0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) {
      const cx = x + ux * (d + (ux ? w / 2 - 12 : 0)), cy = y + uy * d;
      cands.push([cx - w / 2, cy - 12, cx + w / 2, cy + 12]);
    }
    const [a, b, c] = escolher(cands);
    pilula(txt, (a + c) / 2, b + 12, fonteP, g.inicio ? '#5fd3ff' : '#fff');
  }
  // trajeto
  if (est.camadas.trajeto && est.trajetoCorrigido.length > 1) {
    ctx.save(); ctx.strokeStyle = 'rgba(95,211,255,0.9)'; ctx.lineWidth = 3; ctx.setLineDash([3, 7]); ctx.lineCap = 'round';
    ctx.beginPath(); est.trajetoCorrigido.forEach((ll, i) => { const [x, y] = P(ll); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke(); ctx.restore();
  }
  // cones
  const raioPx = (ll, m) => m / (40075016.686 * Math.cos((ll[0] * Math.PI) / 180) / (256 * 2 ** zr));
  for (const p of est.pontos) {
    if (p.tipo !== 'camera' || dirDe(p) == null || !est.camadas.cones || est.semCones || oculta(p) || cinza(p)) continue;
    const [x, y] = P(p._pos);
    const ab = (D.ABERTURAS.find((a) => a.id === p.abertura) || D.ABERTURAS[1]).graus;
    const r = raioPx(p._pos, Number(p.alcance) || 25);
    const a0 = ((dirDe(p) - ab / 2 - 90) * Math.PI) / 180, a1 = ((dirDe(p) + ab / 2 - 90) * Math.PI) / 180;
    ctx.save(); ctx.fillStyle = corDe(p); ctx.globalAlpha = 0.25;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, a0, a1); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 0.9; ctx.strokeStyle = corDe(p); ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
  }
  // outros pontos
  for (const p of est.pontos) {
    if (p.tipo === 'camera') continue;
    const [x, y] = P(p._pos);
    const o = D.OUTROS.find((q) => q.id === p.categoria);
    ctx.fillStyle = p.tipo === 'feirante' ? '#a855f7' : o ? o.cor : '#888'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(x - 10, y - 10, 20, 20, 4); ctx.fill(); ctx.stroke();
  }
  // câmeras
  ctx.font = '700 14px "Barlow Condensed", sans-serif';
  for (const p of est.pontos) {
    if (p.tipo !== 'camera' || oculta(p)) continue;
    const [x, y] = P(p._pos);
    ctx.beginPath(); ctx.arc(x, y, rCam, 0, Math.PI * 2);
    ctx.fillStyle = corDe(p); ctx.fill();
    ctx.lineWidth = est.iconesPequenos ? 2 : 4; ctx.strokeStyle = est.iconesPequenos ? '#fff' : est.bordaGrupo(p.grupo); ctx.stroke();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#000'; ctx.beginPath(); ctx.arc(x, y, rCam + 2.5, 0, Math.PI * 2); ctx.stroke();
    if (!est.iconesPequenos) sombra(() => { ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText(p.codigo, x, y + 22); ctx.textAlign = 'left'; });
  }

  // câmeras novas do projeto (por cima): quadrado colorido e cone tracejado
  if (novas.length) {
    for (const n of novas) {
      if (est.semCones) break;
      const [x, y] = P(n.ll);
      const r = raioPx(n.ll, Number(n.alcance) || 25);
      ctx.save(); ctx.fillStyle = n.cor; ctx.strokeStyle = n.cor; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      for (const d of n.direcoes || []) {
        const ab = Number(n.abertura) || 60;
        const a0 = ((d - ab / 2 - 90) * Math.PI) / 180, a1 = ((d + ab / 2 - 90) * Math.PI) / 180;
        ctx.globalAlpha = n.pequeno ? 0.12 : 0.22; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, a0, a1); ctx.closePath(); ctx.fill();
        ctx.globalAlpha = n.pequeno ? 0.5 : 0.95; ctx.stroke();
      }
      ctx.restore();
    }
    ctx.font = '700 13px "Barlow Condensed", sans-serif';
    ctx.font = '700 14px "Barlow Condensed", sans-serif';
    for (const n of novas.filter((q) => q.forma === 'circulo')) {
      const [x, y] = P(n.ll);
      ctx.beginPath(); ctx.arc(x, y, rCam, 0, Math.PI * 2); ctx.fillStyle = n.cor; ctx.fill();
      ctx.lineWidth = est.iconesPequenos ? 2 : 3; ctx.strokeStyle = '#fff'; ctx.stroke();
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#000'; ctx.beginPath(); ctx.arc(x, y, rCam + 2.5, 0, Math.PI * 2); ctx.stroke();
      if (!n.pequeno) sombra(() => { ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n.codigo, x, y + 21); ctx.textAlign = 'left'; });
    }
    ctx.font = '700 13px "Barlow Condensed", sans-serif';
    for (const n of novas.filter((q) => q.pequeno && q.forma !== 'circulo')) {
      const [x, y] = P(n.ll);
      ctx.fillStyle = n.cor; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(x - 5.5, y - 5.5, 11, 11, 2); ctx.fill(); ctx.stroke();
    }
    for (const n of novas.filter((q) => !q.pequeno && q.forma !== 'circulo')) {
      const [x, y] = P(n.ll);
      ctx.save(); ctx.shadowColor = n.cor; ctx.shadowBlur = 10;
      ctx.fillStyle = n.cor; ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(x - 9, y - 9, 18, 18, 3); ctx.fill(); ctx.restore();
      ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.beginPath(); ctx.roundRect(x - 9, y - 9, 18, 18, 3); ctx.stroke();
      ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x - 11.5, y - 11.5, 23, 23, 4); ctx.stroke();
      sombra(() => { ctx.fillStyle = n.cor; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(n.codigo, x, y + 21); ctx.textAlign = 'left'; });
    }
  }

  // placas "Feira Monitorada 24H" (por cima, um pouco deslocadas para não esconder as câmeras)
  if (est.placas) {
    for (const pl of est.placas) {
      const [x0, y0] = P(pl.ll), h = pl.grande ? 26 : 16;
      const [dx, dy] = deslocamento(pl, pl.grande ? 22 : 14);
      desenharPlaca(ctx, x0 + dx, y0 + dy, h);
      sombra(() => { ctx.font = '700 12px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffb3b8'; ctx.fillText(pl.codigo, x0 + dx, y0 + dy + h / 2 + 8); ctx.textAlign = 'left'; });
    }
  }

  // cabeçalho e legenda
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, topo); ctx.fillRect(0, H - base, W, base);
  const logo = await carregarImagem('img/aip-logo.png');
  if (logo) ctx.drawImage(logo, 24, 26, 150, 150 * (586 / 2238));
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'alphabetic';
  ctx.font = '700 30px "Barlow Condensed", sans-serif';
  ctx.fillText(est.titulo || 'Vistoria de câmeras · Feira da Fundac, Caruaru', 200, 48);
  const cams = est.pontos.filter((p) => p.tipo === 'camera');
  ctx.font = est.subtitulo ? '700 18px Barlow, sans-serif' : '500 17px Barlow, sans-serif'; ctx.fillStyle = est.subtitulo ? '#5fd3ff' : '#bdbdbd';
  ctx.fillText(est.subtitulo || `${new Date().toLocaleString('pt-BR')} · ${cams.length} câmeras · ${est.pontos.length - cams.length} outros pontos${est.erroMedio != null ? ` · conferência com erro médio de ${est.erroMedio.toFixed(1).replace('.', ',')} m` : ''}`, 200, 76);
  const leg = [['#22c55e', 'Funcionando'], ['#ff4d4d', 'Parada / sem sinal'], ['#9ca3af', 'Não sei'], [D.COR_NOVA, 'Nova sugerida']];
  if (novas.length) leg.pop(); // "Nova sugerida" da vistoria dá lugar às novas do projeto
  if (est.legendaExistentes) leg.splice(0, leg.length, ...est.legendaExistentes);
  let lx = 24; const ly = novas.length ? H - base + 30 : H - base / 2;
  ctx.font = '600 16px Barlow, sans-serif'; ctx.textBaseline = 'middle';
  if (novas.length) { const rot = est.rotuloExistentes || 'Existentes:'; ctx.fillStyle = '#9a9a9a'; ctx.fillText(rot, lx, ly); lx += 12 + ctx.measureText(rot).width; }
  for (const [c, t, forma] of leg) {
    if (forma === 'faixa') { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(lx, ly - 7, 22, 14, 3); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(t, lx + 30, ly); lx += 42 + ctx.measureText(t).width; continue; }
    ctx.beginPath(); ctx.arc(lx + 9, ly, 8, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillText(t, lx + 24, ly); lx += 34 + ctx.measureText(t).width;
  }
  if (novas.length) {
    let nx = 24; const ny = ly + 40;
    ctx.fillStyle = '#9a9a9a'; ctx.fillText('Novas:', nx, ny); nx += 12 + ctx.measureText('Novas:').width;
    for (const [c, t] of est.legendaNovas || []) {
      ctx.fillStyle = c; ctx.strokeStyle = '#000'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(nx + 1, ny - 8, 16, 16, 3); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillText(t, nx + 24, ny); nx += 36 + ctx.measureText(t).width;
    }
  }
  if (est.legendaPlacas) {
    ctx.font = '600 16px Barlow, sans-serif'; ctx.textBaseline = 'middle';
    est.legendaPlacas.forEach((t, i) => {
      const yy = ly + 74 + i * 28;
      if (i < 2) desenharPlaca(ctx, 36, yy, i === 0 ? 24 : 15);
      ctx.fillStyle = i < 2 ? '#fff' : '#ffb3b8'; ctx.fillText(t, i < 2 ? 56 : 24, yy);
    });
    void COR_PLACA;
  }
  ctx.fillStyle = '#9a9a9a'; ctx.font = '500 13px Barlow, sans-serif'; ctx.textAlign = 'right';
  if (est.notaLegenda) { ctx.textAlign = 'left'; ctx.fillStyle = '#fbbf24'; ctx.font = '600 15px Barlow, sans-serif'; ctx.fillText(est.notaLegenda, 24, ly + 76 + extraPlacas); ctx.textAlign = 'right'; ctx.fillStyle = '#9a9a9a'; ctx.font = '500 13px Barlow, sans-serif'; }
  ctx.fillText(est.provedor === 'mapbox' ? 'Satélite: © Mapbox © Maxar' : 'Satélite: Esri, Maxar, Earthstar Geographics', W - 20, est.notaLegenda ? H - 12 : ly);
  ctx.textAlign = 'left';

  const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
  return new File([blob], `${est.nomeArquivo || 'fundac-vistoria-mapa'}-${carimbo()}.png`, { type: 'image/png' });
}

// ------------------------------------------------------------------ compartilhar ou baixar
export async function compartilharOuBaixar(arq, compartilhar) {
  if (compartilhar && navigator.canShare && navigator.canShare({ files: [arq] })) {
    try { await navigator.share({ files: [arq], title: 'Vistoria de câmeras · Fundac' }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const u = URL.createObjectURL(arq);
  const a = document.createElement('a');
  a.href = u; a.download = arq.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
}
