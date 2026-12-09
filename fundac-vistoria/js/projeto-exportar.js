// Exportação do projeto de cobertura para o instalador: imagem do mapa (PNG),
// planilha (CSV) e PDF com resumo, mapa e todos os pontos.
import * as P from './projeto-dados.js';
import { mundo, triangulo, carregarImagem } from './exportar.js';
import { imagemTile, urlTile } from './offline.js';
import { Pdf, quebrar } from './pdf.js';
import * as PL from './placas.js';

const carimbo = () => { const d = new Date(), z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}`; };
const agoraBR = () => new Date().toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const nomeArq = (est, ext) => `fundac-projeto-${est.cenario}${est.mostrarComplemento ? "-complemento" : ""}-${carimbo()}.${ext}`;
const faseTxt = (f) => (f ? String(f) : '');
const pct = (v) => `${Math.round(v)}%`;

function linhaResumo(est) {
  const r = est.resumo.porTipo;
  return `Base: ${est.resumo.novas} câmeras novas (+${r.substituir} substituídas) · ${r.recuperar} recuperar · ${r.reposicionar} reposicionar${est.mostrarComplemento ? ` · Complemento: ${est.resumo.complemento} pontos (feirante ou nova)` : ''}`;
}

// ------------------------------------------------------------------ mapa (canvas)
const iconesCache = new Map();
async function iconeTipo(t, lado) {
  const k = `${t.id}-${lado}`;
  if (iconesCache.has(k)) return iconesCache.get(k);
  const svg = t.icone.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}" `);
  const img = await carregarImagem(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  iconesCache.set(k, img);
  return img;
}
function formaTipo(ctx, t, x, y, r) {
  ctx.beginPath();
  if (t.forma === 'circulo') ctx.arc(x, y, r, 0, Math.PI * 2);
  else if (t.forma === 'losango') { ctx.moveTo(x, y - r * 1.25); ctx.lineTo(x + r * 1.25, y); ctx.lineTo(x, y + r * 1.25); ctx.lineTo(x - r * 1.25, y); ctx.closePath(); }
  else ctx.roundRect(x - r, y - r, r * 2, r * 2, r * 0.3);
}
async function desenharMarcador(ctx, t, x, y, r) {
  ctx.save();
  formaTipo(ctx, t, x, y, r + 2.2); ctx.fillStyle = '#fff'; ctx.fill();
  formaTipo(ctx, t, x, y, r); ctx.fillStyle = t.cor; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#000'; ctx.stroke();
  const ic = await iconeTipo(t, Math.round(r * 1.35));
  if (ic) ctx.drawImage(ic, x - r * 0.675, y - r * 0.675, r * 1.35, r * 1.35);
  ctx.restore();
}

export async function desenharMapaProjeto(est0) {
  // o mapa mostra só as camadas ligadas no app (feirante a avaliar e cones são opcionais)
  const est = { ...est0, pontos: est0.pontos.filter((p) => (p.tipo !== 'feirante_avaliar' || est0.mostrarFeirantes) && (p.tipo !== 'complemento' || est0.mostrarComplemento)) };
  const zt = est.provedor === 'mapbox' ? 19 : 18;
  const zr = 20;
  const k = 2 ** (zr - zt);
  const cantos = est.encaixe.map((c) => mundo(c, zr));
  const margem = 60, topo = 150, base = est0.mostrarComplemento ? 240 : 150;
  const minx = Math.floor(Math.min(...cantos.map((c) => c[0])) - margem), maxx = Math.ceil(Math.max(...cantos.map((c) => c[0])) + margem);
  const miny = Math.floor(Math.min(...cantos.map((c) => c[1])) - margem), maxy = Math.ceil(Math.max(...cantos.map((c) => c[1])) + margem);
  const W = Math.ceil(maxx - minx), H = Math.ceil(maxy - miny) + topo + base;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const Pt = (ll) => { const [x, y] = mundo(ll, zr); return [x - minx, y - miny + topo]; };
  const metroPx = (ll) => 1 / (40075016.686 * Math.cos((ll[0] * Math.PI) / 180) / (256 * 2 ** zr));

  // satélite
  ctx.save(); ctx.beginPath(); ctx.rect(0, topo, W, H - topo - base); ctx.clip();
  const t0 = [Math.floor(minx / k / 256), Math.floor(miny / k / 256)], t1 = [Math.floor(maxx / k / 256), Math.floor(maxy / k / 256)];
  const modelo = urlTile(est.provedor, est.mapboxToken);
  const tarefas = [];
  for (let x = t0[0]; x <= t1[0]; x++) for (let y = t0[1]; y <= t1[1]; y++) {
    const u = modelo.replace('{z}', zt).replace('{x}', x).replace('{y}', y);
    tarefas.push(imagemTile(u).then((img) => { if (img) ctx.drawImage(img, x * 256 * k - minx, y * 256 * k - miny + topo, 256 * k + 1, 256 * k + 1); }));
  }
  await Promise.all(tarefas);
  // planta
  const img = await carregarImagem('img/planta-transparente.webp');
  if (img) {
    ctx.globalAlpha = Math.min(0.85, est.opacidade ?? 0.8);
    const N = 20, iw = img.naturalWidth, ih = img.naturalHeight;
    const pt = (i, j) => Pt(est.planoParaLL([i / N, j / N]));
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const s00 = [(i / N) * iw, (j / N) * ih], s10 = [((i + 1) / N) * iw, (j / N) * ih], s01 = [(i / N) * iw, ((j + 1) / N) * ih], s11 = [((i + 1) / N) * iw, ((j + 1) / N) * ih];
      const d00 = pt(i, j), d10 = pt(i + 1, j), d01 = pt(i, j + 1), d11 = pt(i + 1, j + 1);
      triangulo(ctx, img, [s00, s10, s11], [d00, d10, d11]);
      triangulo(ctx, img, [s00, s11, s01], [d00, d11, d01]);
    }
    ctx.globalAlpha = 1;
  }
  // escurece um pouco para os pontos aparecerem
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(0, topo, W, H - topo - base);
  // ruas e transversais
  ctx.lineCap = 'round';
  for (const r of est.ruas) { const [a, b] = [Pt(r.a), Pt(r.b)]; ctx.strokeStyle = 'rgba(95,211,255,0.45)'; ctx.lineWidth = r.larga ? 3 : 2; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
  for (const t of est.transversais) { const [a, b] = [Pt(t.a), Pt(t.b)]; ctx.strokeStyle = t.exige ? 'rgba(251,191,36,0.55)' : 'rgba(251,191,36,0.3)'; ctx.lineWidth = t.exige ? 3 : 2; ctx.setLineDash(t.exige ? [] : [6, 6]); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); }
  ctx.setLineDash([]);
  // trechos sem cobertura
  if (est.mostrarCegos) {
    ctx.strokeStyle = 'rgba(255,45,45,0.95)'; ctx.fillStyle = 'rgba(255,45,45,0.85)'; ctx.lineWidth = 6;
    for (const l of est.cob.lacunas) {
      const pts = l.pts.map((q) => Pt(est.llPx(q)));
      if (l.tipo === 'linha') { ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q))); ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(pts[0][0], pts[0][1], 4, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  // cones (camada opcional) e linha da posição antiga
  for (const p of est.pontos) {
    const t = P.tipoPJ(p.tipo);
    const [x, y] = Pt(p._ll);
    const r = (Number(p.alcance) || 25) * metroPx(p._ll);
    ctx.save(); ctx.fillStyle = t.cor; ctx.strokeStyle = t.cor; ctx.lineWidth = 1.2;
    if (!est.mostrarCones) { /* sem cones */ } else if ((p.abertura || 0) >= 360) { ctx.globalAlpha = 0.14; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 0.7; ctx.stroke(); }
    else for (const d of p.direcoes || []) {
      const ab = Number(p.abertura) || 60;
      const a0 = ((d - ab / 2 - 90) * Math.PI) / 180, a1 = ((d + ab / 2 - 90) * Math.PI) / 180;
      ctx.globalAlpha = 0.2; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, a0, a1); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 0.75; ctx.stroke();
    }
    ctx.restore();
    if (p.origemPlano && (p.tipo === 'reposicionar' || p.tipo === 'substituir')) {
      const [ox, oy] = Pt(est.planoParaLL(p.origemPlano));
      ctx.save(); ctx.strokeStyle = t.cor; ctx.lineWidth = 2; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(x, y); ctx.stroke();
      ctx.setLineDash([]); ctx.fillStyle = t.cor; ctx.beginPath(); ctx.arc(ox, oy, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }
  // marcadores (feirantes a avaliar por baixo)
  const ordem = [...est.pontos].sort((a, b) => (a.tipo === 'feirante_avaliar' ? 0 : 1) - (b.tipo === 'feirante_avaliar' ? 0 : 1));
  for (const p of ordem) { const [x, y] = Pt(p._ll); await desenharMarcador(ctx, P.tipoPJ(p.tipo), x, y, p.tipo === 'feirante_avaliar' ? 6.5 : 10); }
  ctx.font = '600 11px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  for (const p of ordem) {
    if (p.tipo === 'feirante_avaliar') continue;
    const [x, y] = Pt(p._ll);
    ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.strokeText(p.codigo, x, y + 12); ctx.fillStyle = '#fff'; ctx.fillText(p.codigo, x, y + 12);
  }
  ctx.textAlign = 'left';
  // placas "Feira Monitorada 24H": só na proposta completa (com o complemento)
  const placas = est.mostrarComplemento ? PL.gerarPlacas(est0.pontos) : [];
  for (const pl of placas) {
    const [x0, y0] = Pt(est.planoParaLL(pl.plano)), h = pl.grande ? 34 : 20;
    const [dx, dy] = PL.deslocamento(pl, pl.grande ? 30 : 19);
    PL.desenharPlaca(ctx, x0 + dx, y0 + dy, h);
    ctx.font = '600 13px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.strokeText(pl.codigo, x0 + dx, y0 + dy + h / 2 + 3); ctx.fillStyle = '#ffb3b8'; ctx.fillText(pl.codigo, x0 + dx, y0 + dy + h / 2 + 3);
    ctx.textAlign = 'left';
  }
  ctx.restore(); // fim do recorte da área do mapa

  // cabeçalho
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, topo); ctx.fillRect(0, H - base, W, base);
  const logo = await carregarImagem('img/aip-logo.png');
  if (logo) ctx.drawImage(logo, 28, 30, 170, 170 * (586 / 2238));
  ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fff';
  ctx.font = '700 38px "Barlow Condensed", sans-serif';
  ctx.fillText(`Projeto de cobertura · Feira da Fundac, Caruaru · ${est.mostrarComplemento ? 'Enxuto + Complemento' : `Cenário ${est.cenarioNome}`}`, 230, 58);
  ctx.font = '700 26px Barlow, sans-serif'; ctx.fillStyle = '#5fd3ff';
  ctx.fillText(linhaResumo(est), 230, 94);
  // aviso
  ctx.font = '700 22px Barlow, sans-serif';
  const av = P.AVISO, wav = ctx.measureText(av).width + 36;
  ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.roundRect(230, 106, wav, 34, 8); ctx.fill();
  ctx.fillStyle = '#000'; ctx.fillText(av, 248, 131);
  // legenda
  const cont = est.resumo.porTipo;
  ctx.font = '600 19px Barlow, sans-serif'; ctx.textBaseline = 'middle';
  let lx = 28, ly = H - base + 32;
  const mostrados = new Set(est.pontos.map((p) => p.tipo));
  const itens = P.TIPOS_PJ.filter((t) => mostrados.has(t.id)).map((t) => ({ t, txt: `${t.nome} (${cont[t.id] || 0})` }));
  for (const { t, txt } of itens) {
    const w = 34 + ctx.measureText(txt).width + 26;
    if (lx + w > W - 20) { lx = 28; ly += 38; }
    await desenharMarcador(ctx, t, lx + 11, ly, 10);
    ctx.fillStyle = '#fff'; ctx.fillText(txt, lx + 30, ly + 1);
    lx += w;
  }
  if (lx + 330 > W - 20) { lx = 28; ly += 38; }
  ctx.strokeStyle = '#ff2d2d'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 24, ly); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.fillText('Trecho da malha sem cobertura', lx + 34, ly + 1);
  if (placas.length) {
    PL.legendaPlacas(placas).forEach((t, i) => {
      ctx.font = '600 19px Barlow, sans-serif';
      const w = 34 + ctx.measureText(t).width + 26;
      if (lx + w > W - 20) { lx = 28; ly += 38; }
      if (i < 2) PL.desenharPlaca(ctx, lx + 11, ly, i === 0 ? 26 : 16);
      ctx.fillStyle = i < 2 ? '#fff' : '#ffb3b8'; ctx.fillText(t, lx + (i < 2 ? 30 : 0), ly + 1);
      lx += w;
    });
  }
  ctx.fillStyle = '#9a9a9a'; ctx.font = '500 15px Barlow, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(`Ruas em azul, transversais em amarelo. ${est.provedor === 'mapbox' ? 'Satélite: © Mapbox © Maxar' : 'Satélite: Esri, Maxar, Earthstar Geographics'}`, W - 24, H - 18);
  ctx.textAlign = 'left';
  return cv;
}

export async function exportarProjetoPNG(est) {
  const cv = await desenharMapaProjeto(est);
  const blob = await new Promise((ok) => cv.toBlob(ok, 'image/png'));
  return new File([blob], nomeArq(est, 'png'), { type: 'image/png' });
}

// ------------------------------------------------------------------ CSV
const COLUNAS = ['código', 'tipo', 'ação', 'local', 'direção', 'altura', 'lente', 'fase', 'IA', 'latitude', 'longitude', 'observação', 'cenários'];
function linhasPontos(est) {
  return ordenar(est.pontos).map((p) => [
    p.codigo, P.tipoPJ(p.tipo).nome, p.acao || '', p.local || '', p._direcao, p.altura || '', p.lente || '', faseTxt(p.fase), p.ia || '',
    p._ll[0].toFixed(7), p._ll[1].toFixed(7), (p.obs || '').replace(/\s+/g, ' ').trim(), (p.cenarios || []).map((c) => P.CENARIOS.find((x) => x.id === c)?.nome || c).join(' e '),
  ]);
}
const ordenar = (l) => [...l].sort((a, b) => (a.fase || 9) - (b.fase || 9) || P.TIPOS_PJ.findIndex((t) => t.id === a.tipo) - P.TIPOS_PJ.findIndex((t) => t.id === b.tipo) || a.codigo.localeCompare(b.codigo, 'pt-BR', { numeric: true }));
export function exportarProjetoCSV(est) {
  const cel = (v) => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const linhas = [[P.AVISO], [`Projeto de cobertura · Feira da Fundac · Cenário ${est.cenarioNome} · ${agoraBR()}`], [], COLUNAS, ...linhasPontos(est)];
  const csv = '﻿' + linhas.map((l) => l.map(cel).join(';')).join('\r\n');
  return new File([csv], nomeArq(est, 'csv'), { type: 'text/csv' });
}

// ------------------------------------------------------------------ PDF
export async function exportarProjetoPDF(est) {
  const pdf = new Pdf();
  const W = pdf.W, H = pdf.H, M = 28;
  const titulo = `Projeto de cobertura · Feira da Fundac (Caruaru-PE) · Cenário ${est.cenarioNome}`;
  const cabecalho = (sub) => {
    pdf.ret(0, 0, W, 50, { preencher: '#000' });
    pdf.texto(M, 22, titulo, { tam: 13, negrito: true, cor: '#fff' });
    pdf.texto(M, 38, quebrar(sub, 8.5, W - 2 * M - 220)[0] + (quebrar(sub, 8.5, W - 2 * M - 220).length > 1 ? '…' : ''), { tam: 8.5, cor: '#cfcfcf' });
    pdf.ret(W - M - 205, 14, 205, 22, { preencher: '#fbbf24' });
    pdf.texto(W - M - 102.5, 28.5, P.AVISO, { tam: 8.5, negrito: true, alinhar: 'centro' });
  };
  let nPag = 0;
  const rodape = () => { nPag++; pdf.texto(W - M, H - 14, `AIP · Agência de Inteligência Patrimonial · página ${nPag}`, { tam: 7, cor: '#777', alinhar: 'dir' }); };

  // página 1: resumo
  pdf.pagina();
  cabecalho(`${agoraBR()} · ${est.cenarioDesc}`);
  let y = 72;
  pdf.ret(M, y, W - 2 * M, 30, { preencher: '#fff4d6', contorno: '#fbbf24', lw: 1 });
  pdf.texto(M + 10, y + 19, `${P.AVISO} As linhas das ruas e transversais foram tiradas da planta; pontos de estacionamento e portões de veículos são propostas.`, { tam: 9, negrito: true });
  y += 46;
  for (const l of quebrar(`Cenário ${est.cenarioNome}: ${est.cenarioDesc}`, 9.5, W - 2 * M)) { pdf.texto(M, y, l, { tam: 9.5, cor: '#333' }); y += 13; }
  y += 14;
  const colA = M, colB = M + 380;
  pdf.texto(colA, y, 'Quantidades por tipo', { tam: 12, negrito: true });
  pdf.texto(colB, y, 'Quantidades por fase', { tam: 12, negrito: true });
  let ya = y + 16;
  const r = est.resumo;
  for (const t of P.TIPOS_PJ) {
    pdf.ret(colA, ya - 8, 9, 9, { preencher: t.cor, contorno: '#000', lw: 0.5 });
    pdf.texto(colA + 15, ya, t.nome, { tam: 9.5 });
    pdf.texto(colA + 330, ya, String(r.porTipo[t.id] || 0), { tam: 9.5, negrito: true, alinhar: 'dir' });
    pdf.linha(colA, ya + 5, colA + 335, ya + 5, { cor: '#ddd', lw: 0.4 });
    ya += 17;
  }
  ya += 4;
  pdf.texto(colA, ya, 'Total de câmeras novas (pontos novos)', { tam: 9.5, negrito: true }); pdf.texto(colA + 330, ya, String(r.novas), { tam: 9.5, negrito: true, alinhar: 'dir' }); ya += 16;
  pdf.texto(colA, ya, 'Equipamentos a comprar (novas + substituídas)', { tam: 9.5, negrito: true }); pdf.texto(colA + 330, ya, String(r.camerasNovasEquip), { tam: 9.5, negrito: true, alinhar: 'dir' }); ya += 16;
  pdf.texto(colA, ya, 'Total de pontos no projeto', { tam: 9.5 }); pdf.texto(colA + 330, ya, String(r.total), { tam: 9.5, alinhar: 'dir' });
  let yb = y + 16;
  for (const f of P.FASES) {
    const ls = quebrar(`${f.n}. ${f.nome}`, 9.5, 330);
    ls.forEach((l, i) => pdf.texto(colB, yb + i * 12, l, { tam: 9.5 }));
    pdf.texto(colB + 400, yb, String(r.porFase[f.n] || 0), { tam: 9.5, negrito: true, alinhar: 'dir' });
    yb += ls.length * 12 + 2;
    pdf.linha(colB, yb - 7, colB + 405, yb - 7, { cor: '#ddd', lw: 0.4 });
    yb += 6;
  }
  pdf.texto(colB, yb, 'Sem ação (existente OK)', { tam: 9.5 }); pdf.texto(colB + 400, yb, String(r.porFase[''] || 0), { tam: 9.5, negrito: true, alinhar: 'dir' });
  yb += 28;
  pdf.texto(colB, yb, 'Cobertura estimada', { tam: 12, negrito: true }); yb += 16;
  pdf.texto(colB, yb, `Corredores: ${pct(est.cob.pctCorredores)} de ${Math.round(est.cob.corredoresTotalM)} m`, { tam: 9.5 }); yb += 14;
  pdf.texto(colB, yb, `Praças e estacionamentos: ${pct(est.cob.pctAreas)}`, { tam: 9.5 }); yb += 14;
  for (const l of quebrar('Estimativa pelo cone de cada câmera (direção e alcance), com os boxes bloqueando a visão entre as ruas. Câmera de feirante "a avaliar" não conta.', 8.5, 400)) { pdf.texto(colB, yb, l, { tam: 8.5, cor: '#555' }); yb += 11; }
  y = Math.max(ya, yb) + 26;
  pdf.texto(M, y, 'Padrões de equipamento', { tam: 12, negrito: true }); y += 15;
  const pad = [
    ['Portões (substituir)', 'Câmera "saída" dentro da feira, a 4–6 m do portão, 2,5–3 m de altura, virada para o corredor que leva ao portão; câmera "entrada" no portão, enquadrando só o vão. IP 4 MP, inclinação máxima de 15–20° para baixo. Linha de contagem no vão de cada portão.'],
    ['Corredores', 'IP 4 MP, lente 6–8 mm (identifica pessoa a 25–30 m), aparelho de lente dupla no cruzamento da rua com a transversal, uma lente para cada lado da rua.'],
    ['Domes 360°', 'Cruzamentos grandes, praças (Blocos A e B), em volta da ADM e do Camelódromo; no estacionamento, em poste alto.'],
    ['Recuperar', 'Verificar fonte, switch, NVR e cabo antes de trocar as câmeras.'],
    ['Feirantes', 'Só entra como "aproveitar" se for IP, tiver RTSP ou ONVIF, no mínimo 2 MP, pegar o corredor e o dono autorizar.'],
  ];
  for (const [a, b] of pad) {
    const ls = quebrar(b, 8.8, W - 2 * M - 130);
    pdf.texto(M, y, a, { tam: 8.8, negrito: true });
    ls.forEach((l, i) => pdf.texto(M + 130, y + i * 11, l, { tam: 8.8 }));
    y += ls.length * 11 + 5;
  }
  rodape();

  // página 2: mapa
  const cv = await desenharMapaProjeto(est);
  const jpg = new Uint8Array(await (await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.86))).arrayBuffer());
  pdf.pagina();
  cabecalho('Mapa do cenário: posições, direções (cones) e trechos sem cobertura em vermelho');
  const areaW = W - 2 * M, areaH = H - 50 - 12 - 26;
  const esc_ = Math.min(areaW / cv.width, areaH / cv.height);
  pdf.imagem(jpg, cv.width, cv.height, (W - cv.width * esc_) / 2, 56, cv.width * esc_, cv.height * esc_);
  rodape();

  // páginas seguintes: todos os pontos
  const cols = [['Código', 52], ['Tipo', 62], ['Ação', 140], ['Local', 96], ['Direção', 50], ['Altura', 38], ['Lente', 72], ['Fase', 20], ['IA', 18], ['Latitude', 44], ['Longitude', 46], ['Observação', 148]];
  const tam = 6.1, lh = 7.4;
  const linhas = linhasPontos(est).map((l) => l.slice(0, 12));
  let i = 0;
  while (i < linhas.length) {
    pdf.pagina();
    cabecalho(`Todos os pontos (${linhas.length}) · ordem: fase, tipo, código`);
    let yy = 62;
    let x = M;
    pdf.ret(M, yy, W - 2 * M, 14, { preencher: '#222' });
    for (const [c, w] of cols) { pdf.texto(x + 2, yy + 9.8, c, { tam: 6.8, negrito: true, cor: '#fff' }); x += w; }
    yy += 16;
    let par = false;
    while (i < linhas.length) {
      const cel = linhas[i].map((v, j) => quebrar(v, tam, cols[j][1] - 4));
      const nl = Math.max(...cel.map((c) => c.length));
      const h = nl * lh + 4;
      if (yy + h > H - 24) break;
      if (par) pdf.ret(M, yy, W - 2 * M, h, { preencher: '#f3f3f3' });
      const t = P.TIPOS_PJ.find((q) => q.nome === linhas[i][1]);
      if (t) pdf.ret(M, yy, 3, h, { preencher: t.cor });
      x = M;
      cel.forEach((ls, j) => { ls.forEach((l, k) => pdf.texto(x + 4, yy + 7.6 + k * lh, l, { tam, negrito: j === 0 })); x += cols[j][1]; });
      yy += h; i++; par = !par;
    }
    rodape();
  }
  return new File([pdf.gerar()], nomeArq(est, 'pdf'), { type: 'application/pdf' });
}
