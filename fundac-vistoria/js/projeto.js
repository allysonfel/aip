// Projeto de cobertura: contas de cobertura e proposta automática.
//
// Tudo é calculado na planta (px da imagem de 2560 x 1898) e convertido para
// metros por uma transformação afim tirada do encaixe atual da planta no
// satélite. Os boxes bloqueiam a visão: uma câmera num corredor só enxerga o
// próprio corredor, as transversais e as áreas abertas (praças, estacionamento).
import * as P from './projeto-dados.js';
import { PORTOES } from './dados.js';

const R2D = 180 / Math.PI;
const CARDEAIS = ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'];
export const cardeal = (b) => CARDEAIS[Math.round((((b % 360) + 360) % 360) / 45) % 8];
export const textoRumo = (b) => `${Math.round(((b % 360) + 360) % 360)}° (${cardeal(b)})`;
export function textoDirecao(p) {
  if ((p.abertura || 0) >= 360) return '360°';
  if (!p.direcoes || !p.direcoes.length) return '';
  return p.direcoes.map(textoRumo).join(' / ');
}
const dentro = (r, x, y, m = 0) => x >= r[0] - m && x <= r[2] + m && y >= r[1] - m && y <= r[3] + m;
const pad2 = (n) => String(n).padStart(2, '0');
export const idDoCodigo = (codigo) => `pj-${String(codigo).normalize('NFD').replace(/[^A-Za-z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')}`.slice(0, 64);

/**
 * Motor de cobertura para o encaixe atual da planta.
 * planoParaLL([u, v]) -> [lat, lng] (u, v em fração da imagem).
 */
export function criarMotor(planoParaLL) {
  // ---------------------------------------------------------------- planta (px) -> metros
  const c0 = [1280, 900];
  const ll0 = planoParaLL(P.uv(...c0));
  const kx = 111320 * Math.cos((ll0[0] * Math.PI) / 180), ky = 110574;
  const mDe = (ll) => [(ll[1] - ll0[1]) * kx, (ll[0] - ll0[0]) * ky];
  const ea = mDe(planoParaLL(P.uv(c0[0] + 200, c0[1]))), eb = mDe(planoParaLL(P.uv(c0[0], c0[1] + 200)));
  const A = [ea[0] / 200, eb[0] / 200, ea[1] / 200, eb[1] / 200];
  const det = A[0] * A[3] - A[1] * A[2];
  const vetorM = (dx, dy) => [A[0] * dx + A[1] * dy, A[2] * dx + A[3] * dy];
  const escala = (Math.hypot(A[0], A[2]) + Math.hypot(A[1], A[3])) / 2; // metros por px
  const pxM = (m) => m / escala;
  const rumoPx = (dx, dy) => { const [e, n] = vetorM(dx, dy); return (Math.atan2(e, n) * R2D + 360) % 360; };
  const pxDoRumo = (b) => {
    const e = Math.sin(b / R2D), n = Math.cos(b / R2D);
    const dx = (A[3] * e - A[1] * n) / det, dy = (-A[2] * e + A[0] * n) / det;
    const l = Math.hypot(dx, dy);
    return [dx / l, dy / l];
  };
  const distM = (x0, y0, x1, y1) => Math.hypot(...vetorM(x1 - x0, y1 - y0));
  const RUMO = { norte: rumoPx(0, -1), sul: rumoPx(0, 1), leste: rumoPx(1, 0), oeste: rumoPx(-1, 0) };

  // ---------------------------------------------------------------- o que bloqueia a visão
  const XR = P.RUAS.map((r) => r.x), HW = P.RUAS.map((r) => (r.larga ? 16 : 9));
  function bloqueado(x, y) {
    for (const p of P.PREDIOS) if (dentro(p.r, x, y)) return true;
    for (const p of P.PRACAS) if (dentro(p.r, x, y)) return false;
    if (y < 175 || x < 300 || x > P.xLeste(y) - 14) return false;
    if (y > (x < P.X_DIVISA ? P.Y_SUL_OESTE + 10 : P.Y_SUL_LESTE + 10)) return false;
    for (let i = 0; i < XR.length; i++) if (Math.abs(x - XR[i]) <= HW[i]) return false;
    for (const t of P.TRANSVERSAIS) if (Math.abs(y - t.y) <= 11 && x >= t.x0 - 12) return false;
    return true;
  }
  const emPredio = (x, y) => P.PREDIOS.some((p) => dentro(p.r, x, y));
  const emPraca = (x, y) => P.PRACAS.find((p) => dentro(p.r, x, y));

  // ---------------------------------------------------------------- amostras (o que precisa ser visto)
  const passo = pxM(1.5), passoArea = pxM(3);
  const amostras = []; // { x, y, k: 'rua'|'trans'|'area', linha?, area? }
  const porLinha = new Map();
  const add = (s) => { s.i = amostras.length; amostras.push(s); if (s.linha) { if (!porLinha.has(s.linha)) porLinha.set(s.linha, []); porLinha.get(s.linha).push(s.i); } };
  for (const r of P.RUAS) for (let y = r.y0; y <= r.y1 + 0.1; y += passo) if (!emPredio(r.x, y) && !emPraca(r.x, y)) add({ x: r.x, y, k: 'rua', linha: r.id });
  for (const t of P.TRANSVERSAIS) if (t.exige) for (let x = t.x0; x <= t.x1 + 0.1; x += passo) if (!emPredio(x, t.y) && !emPraca(x, t.y)) add({ x, y: t.y, k: 'trans', linha: t.id });
  const areas = [...P.PRACAS.map((a) => ({ ...a, tipo: 'praca' })), ...P.ESTACIONAMENTOS.map((a) => ({ ...a, tipo: 'estac' }))];
  for (const a of areas) for (let x = a.r[0] + passoArea / 2; x < a.r[2]; x += passoArea) for (let y = a.r[1] + passoArea / 2; y < a.r[3]; y += passoArea) add({ x, y, k: 'area', area: a.id });
  const N = amostras.length;

  // grade espacial
  const CEL = 64, grade = new Map();
  for (const s of amostras) { const k = `${Math.floor(s.x / CEL)},${Math.floor(s.y / CEL)}`; if (!grade.has(k)) grade.set(k, []); grade.get(k).push(s.i); }

  // ---------------------------------------------------------------- visibilidade
  const cacheVisto = new Map();
  /** Amostras vistas de (x, y) até `alc` metros, sem contar direção: [{ i, d, b }]. */
  function vistoDe(x, y, alc) {
    const chave = `${Math.round(x)},${Math.round(y)},${alc}`;
    if (cacheVisto.has(chave)) return cacheVisto.get(chave);
    const rpx = pxM(alc) * 1.05;
    const out = [];
    const cx0 = Math.floor((x - rpx) / CEL), cx1 = Math.floor((x + rpx) / CEL), cy0 = Math.floor((y - rpx) / CEL), cy1 = Math.floor((y + rpx) / CEL);
    const inicio = pxM(3), fim = pxM(0.8);
    for (let cx = cx0; cx <= cx1; cx++) for (let cy = cy0; cy <= cy1; cy++) {
      const l = grade.get(`${cx},${cy}`);
      if (!l) continue;
      for (const i of l) {
        const s = amostras[i];
        const dx = s.x - x, dy = s.y - y;
        const [e, n] = vetorM(dx, dy);
        const d = Math.hypot(e, n);
        if (d > alc) continue;
        const dpx = Math.hypot(dx, dy);
        let livre = true;
        for (let t = inicio; t < dpx - fim; t += 4) { if (bloqueado(x + (dx * t) / dpx, y + (dy * t) / dpx)) { livre = false; break; } }
        if (livre) out.push({ i, d, b: (Math.atan2(e, n) * R2D + 360) % 360 });
      }
    }
    cacheVisto.set(chave, out);
    return out;
  }
  const naDirecao = (b, dirs, abertura) => {
    if (abertura >= 360 || !dirs || !dirs.length) return abertura >= 360;
    return dirs.some((dr) => Math.abs(((b - dr + 540) % 360) - 180) <= abertura / 2);
  };
  /** Índices das amostras cobertas por uma câmera { x, y, direcoes, abertura, alcance }. */
  function cobertas(cam) {
    if ((!cam.direcoes || !cam.direcoes.length) && (cam.abertura || 0) < 360) return [];
    return vistoDe(cam.x, cam.y, cam.alcance || 25).filter((v) => v.d < 1 || naDirecao(v.b, cam.direcoes, cam.abertura || 70)).map((v) => v.i);
  }

  // ---------------------------------------------------------------- descrever lugares
  const portoes = PORTOES.map((g) => ({ n: g.n, x: g.pos[0] * P.PW, y: g.pos[1] * P.PH, aprox: !!g.aprox }));
  function localDe(x, y) {
    let g = null, dg = 1e9;
    for (const q of portoes) { const d = distM(x, y, q.x, q.y); if (d < dg) { dg = d; g = q; } }
    if (dg <= 12) return `Portão ${g.n}`;
    for (const e of P.ESTACIONAMENTOS) if (dentro(e.r, x, y, 12)) return e.nome;
    const pr = emPraca(x, y); if (pr) return pr.nome;
    for (const p of P.PREDIOS) if (dentro(p.r, x, y, 30)) return p.id === 'adm' ? 'Ao lado da ADM Feira' : 'Ao lado do Camelódromo';
    if (dg <= 25) return `Perto do Portão ${g.n}`;
    let r = null, dr = 1e9;
    for (const q of P.RUAS) { const d = Math.abs(q.x - x); if (d < dr) { dr = d; r = q; } }
    const ts = [...P.TRANSVERSAIS].sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y));
    const t = ts[0];
    if (dr <= 22) {
      const quadra = r.quadra.includes('/') ? `Quadras ${r.quadra.replace('/', ' e ')}` : r.quadra === 'Lojas' ? 'Lojas' : `Quadra ${r.quadra}`;
      if (Math.abs(t.y - y) <= 25) return `${r.nome} × ${t.nome} · ${quadra}`;
      const [a, b] = [ts[0], ts[1]].sort((p, q) => p.y - q.y);
      return `${r.nome}, entre ${a.nome} e ${b.nome} · ${quadra}`;
    }
    if (Math.abs(t.y - y) <= 22) return `${t.nome}, perto da ${r.nome}`;
    return `Perto da ${r.nome}`;
  }

  // ---------------------------------------------------------------- cruzamentos
  const cruzamentos = [];
  for (const r of P.RUAS) for (const t of P.TRANSVERSAIS) {
    if (t.y < r.y0 - 15 || t.y > r.y1 + 15 || r.x < t.x0 - 15 || r.x > t.x1 + 15) continue;
    if (emPredio(r.x, t.y) || emPraca(r.x, t.y)) continue;
    const l = porLinha.get(r.id) || [];
    let si = -1, ds = 1e9;
    for (const i of l) { const d = Math.abs(amostras[i].y - t.y); if (d < ds) { ds = d; si = i; } }
    cruzamentos.push({ r, t, x: r.x, y: t.y, s: si });
  }

  /** Ponto livre (corredor ou área aberta) mais perto, até `maxM` metros. */
  function encostar(x, y, maxM = 8) {
    if (!bloqueado(x, y)) return { x, y, d: 0 };
    for (let r = 0.5; r <= maxM; r += 0.5) {
      const rp = pxM(r);
      for (let a = 0; a < 360; a += 15) { const nx = x + rp * Math.cos(a / R2D), ny = y + rp * Math.sin(a / R2D); if (!bloqueado(nx, ny)) return { x: nx, y: ny, d: r }; }
    }
    return { x, y, d: 0 };
  }
  // 8 direções alinhadas com as ruas da planta
  const RUMOS8 = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]].map(([a, b]) => rumoPx(a, b));

  return {
    encostar, RUMOS8, escala, pxM, rumoPx, pxDoRumo, distM, RUMO, bloqueado, amostras, porLinha, N, vistoDe, cobertas, naDirecao, localDe, cruzamentos, portoes, passo, passoArea,
  };
}

/** Câmera para as contas a partir de um ponto do projeto. */
export function camDoPonto(p) {
  const [x, y] = P.px(p.plano);
  return { x, y, direcoes: p.direcoes || [], abertura: Number(p.abertura) || 70, alcance: Number(p.alcance) || 25 };
}
/** Tipos que contam como cobertura no projeto (feirante a avaliar ainda não conta). */
export const CONTA_COBERTURA = (t) => t !== 'feirante_avaliar';

// ===================================================================== proposta automática
/**
 * cams: câmeras da vistoria { id, codigo, local, situacao, grupo, x, y, direcao, abertura, alcance, altura, prioridadeIA, cobre }
 * feirantes: câmeras de feirante cadastradas { id, codigo, x, y, direcao, status, faltam, falhas, box, nome }
 * config: { veiculos: ['09', ...], estac: { norte: true, sul: true } }
 * Devolve a lista de pontos (sem id de banco nem datas), cada um com `cenarios`.
 */
export function gerarProposta(M, { cams: cams0, feirantes: feirantes0, config, alturas = [] }) {
  // posições do GPS que caíram em cima dos boxes: encosta no corredor mais próximo (até 8 m)
  const encosta = (c) => { const e = M.encostar(c.x, c.y); return { ...c, x: e.x, y: e.y, ajusteM: e.d }; };
  const cams = cams0.map(encosta), feirantes = feirantes0.map(encosta);
  const notaAjuste = (c) => (c.ajusteM >= 1 ? ` Posição do GPS ajustada ${Math.round(c.ajusteM)} m para o corredor mais próximo.` : '');
  const pontos = [];
  const cov = new Uint8Array(M.N);
  const dono = new Int32Array(M.N).fill(-1);
  const marcar = (lista, quem, alvo = cov, alvoDono = dono) => { for (const i of lista) { if (!alvo[i]) { alvo[i] = 1; if (alvoDono) alvoDono[i] = quem; } } };
  const novos = (lista, alvo = cov) => lista.reduce((n, i) => n + (alvo[i] ? 0 : 1), 0);
  const ponto = (o) => {
    const { x, y, ...resto } = o;
    const p = { kind: 'ponto', auto: true, editado: false, cenarios: ['minimo', 'completo'], direcoes: [], ia: 'sim', obs: '', altura: '', lente: '', fase: P.tipoPJ(o.tipo).fase, ...resto, plano: P.uv(x, y) };
    p.id = o.origemId && ['existente_ok', 'reposicionar', 'recuperar', 'feirante_aproveitar', 'feirante_avaliar'].includes(o.tipo) ? `pj-ex-${o.origemId}`.replace(/[^A-Za-z0-9-]/g, '').slice(0, 64) : idDoCodigo(p.codigo);
    if (!p.local) p.local = M.localDe(x, y);
    pontos.push(p);
    return pontos.length - 1;
  };
  const camDe = (p) => camDoPonto(p);
  const mPx = M.pxM;
  const textoM = (n) => `${Math.round(n)} m`;
  const alturaNome = (id) => (alturas.find((a) => a.id === id) || {}).nome || '';
  const estOk = (id) => !config.estac || config.estac[id] !== false;

  // ------------------------------------------------ 1. portões: 24 câmeras substituídas
  const usadas = new Set();
  const vistoriaPorPortao = new Map();
  for (const c of cams) { const m = /^Portão (\d\d)$/.exec(c.local || ''); if (m) { if (!vistoriaPorPortao.has(m[1])) vistoriaPorPortao.set(m[1], []); vistoriaPorPortao.get(m[1]).push(c); } }
  const entradasEstac = new Set(P.ESTACIONAMENTOS.filter((e) => estOk(e.id)).flatMap((e) => e.entradas.filter((x) => x.portao).map((x) => x.portao)));
  for (const g of M.portoes) {
    const w0 = P.DENTRO_PORTAO[g.n]; const lw = Math.hypot(...w0); const w = [w0[0] / lw, w0[1] / lw];
    const dentroR = M.rumoPx(w[0], w[1]), foraR = (dentroR + 180) % 360;
    // paradas e sem sinal ficam para "Recuperar" (checar fonte, switch, NVR e cabo antes de trocar)
    const velhas = (vistoriaPorPortao.get(g.n) || []).filter((c) => c.situacao !== 'parada' && c.situacao !== 'sem sinal').sort((a, b) => ((b.cobre || []).includes('portão') - (a.cobre || []).includes('portão')) || (M.distM(a.x, a.y, g.x, g.y) - M.distM(b.x, b.y, g.x, g.y))).slice(0, 2);
    velhas.forEach((c) => usadas.add(c.id));
    const descVelha = (c) => (c ? `Substitui a câmera antiga ${c.codigo}${c.situacao && c.situacao !== 'funcionando' ? ` (${c.situacao})` : ''}, que deve ser retirada.` : 'A câmera antiga deste lado não foi registrada na vistoria: conferir no local.');
    const aviso = 'Câmera IP 4 MP, inclinação máxima de 15–20° para baixo. Linha de contagem no vão do portão.';
    const sx = g.x + w[0] * mPx(5), sy = g.y + w[1] * mPx(5);
    let k = ponto({
      tipo: 'substituir', codigo: `P${g.n}-SAI`, x: sx, y: sy, local: `Portão ${g.n} (dentro da feira, a 5 m do portão)`, direcoes: [dentroR], abertura: P.EQUIP.saida.abertura, alcance: P.EQUIP.saida.alcance,
      acao: 'Substituir por câmera nova "saída": dentro da feira, a 4–6 m do portão, virada para o corredor que leva ao portão (pega de frente quem sai).',
      altura: P.EQUIP.saida.altura, lente: P.EQUIP.saida.lente, obs: `${descVelha(velhas[0])} ${aviso}${g.aprox ? ' Posição do Portão 03 aproximada na planta.' : ''}`, origemId: velhas[0] ? velhas[0].id : null, origemPlano: velhas[0] ? P.uv(velhas[0].x, velhas[0].y) : null,
    });
    marcar(M.cobertas(camDe(pontos[k])), k);
    const ex = g.x + w[0] * mPx(1), ey = g.y + w[1] * mPx(1);
    k = ponto({
      tipo: 'substituir', codigo: `P${g.n}-ENT`, x: ex, y: ey, local: `Portão ${g.n} (no vão)`, direcoes: [foraR], abertura: P.EQUIP.entrada.abertura, alcance: P.EQUIP.entrada.alcance,
      acao: 'Substituir por câmera nova "entrada": no portão, enquadrando só o vão de passagem (pega de frente quem entra e o veículo parado na frente), não a calçada toda.',
      altura: P.EQUIP.entrada.altura, lente: P.EQUIP.entrada.lente, obs: `${descVelha(velhas[1])} ${aviso}`, origemId: velhas[1] ? velhas[1].id : null, origemPlano: velhas[1] ? P.uv(velhas[1].x, velhas[1].y) : null,
    });
    marcar(M.cobertas(camDe(pontos[k])), k);
    if ((config.veiculos || []).includes(g.n) && !entradasEstac.has(g.n)) {
      const lado = [-w[1], w[0]];
      const lx = g.x + w[0] * mPx(2) + lado[0] * mPx(1.5), ly = g.y + w[1] * mPx(2) + lado[1] * mPx(1.5);
      ponto({
        tipo: 'nova_placa', codigo: `LPR-P${g.n}`, x: lx, y: ly, local: `Portão ${g.n}`, direcoes: [(foraR + 12) % 360], abertura: P.EQUIP.placa.abertura, alcance: P.EQUIP.placa.alcance,
        acao: 'Instalar leitura de placa dos veículos que entram e saem pelo portão.', altura: P.EQUIP.placa.altura, lente: P.EQUIP.placa.lente,
        obs: 'Ângulo baixo e de frente para a placa. Portão marcado como de passagem de veículos (confirmar).',
      });
    }
  }

  // ------------------------------------------------ 2. câmeras de feirante já cadastradas
  for (const f of feirantes) {
    if (f.status === 'descartar') continue;
    const aproveitar = f.status === 'aproveitar';
    const k = ponto({
      tipo: aproveitar ? 'feirante_aproveitar' : 'feirante_avaliar', codigo: f.codigo || `FEI-${f.id.slice(0, 4)}`, x: f.x, y: f.y,
      direcoes: f.direcao != null ? [f.direcao] : [], abertura: P.EQUIP.feirante.abertura, alcance: P.EQUIP.feirante.alcance,
      acao: aproveitar ? 'Integrar à rede da AIP (RTSP/ONVIF).' : 'Avaliar em campo antes de integrar.',
      lente: P.EQUIP.feirante.lente, ia: 'não', origemId: f.id,
      obs: [f.box ? `Box ${f.box}` : '', f.nome ? `Feirante: ${f.nome}` : '', aproveitar ? 'Atende aos critérios (IP, RTSP/ONVIF, 2 MP ou mais, pega o corredor, dono autoriza).' : `Falta confirmar: ${f.faltam.join(', ')}.`].filter(Boolean).join(' · '),
    });
    if (aproveitar) marcar(M.cobertas(camDe(pontos[k])), k);
  }

  // ------------------------------------------------ 3. existentes fora dos portões
  const restantes = cams.filter((c) => !usadas.has(c.id));
  const repos = [];
  const avaliadas = [];
  for (const c of restantes) {
    const parada = c.situacao === 'parada' || c.situacao === 'sem sinal';
    const cam = { x: c.x, y: c.y, direcoes: c.direcao != null ? [c.direcao] : [], abertura: c.abertura || 70, alcance: c.alcance || 25 };
    const vis = M.cobertas(cam);
    if (parada) {
      const k = ponto({
        tipo: 'recuperar', codigo: c.codigo, x: c.x, y: c.y, direcoes: cam.direcoes, abertura: cam.abertura, alcance: cam.alcance, origemId: c.id,
        acao: `Recuperar (está ${c.situacao}).`, altura: alturaNome(c.altura), lente: 'Câmera existente', ia: c.prioridadeIA === 'sim' ? 'sim' : 'não',
        obs: `Verificar fonte, switch, NVR e cabo antes de trocar as câmeras.${notaAjuste(c)}`,
      });
      marcar(vis, k);
      continue;
    }
    avaliadas.push({ c, cam, vis, util: vis.length * 1.5 });
  }
  avaliadas.sort((a, b) => b.util - a.util);
  const aceitasPos = [];
  for (const a of avaliadas) {
    const { c, cam, vis } = a;
    const vizinhas = avaliadas.filter((o) => o !== a && M.distM(o.c.x, o.c.y, c.x, c.y) <= 5);
    const ganho = novos(vis) * 1.5;
    let motivo = null;
    if (c.direcao == null) motivo = null; // sem direção registrada: fica, com aviso
    else if (a.util < 6) motivo = `Virada para parede, box ou calçada: cobre só ${textoM(a.util)} de corredor.`;
    else if (ganho < Math.max(6, a.util * 0.4)) {
      const conta = new Map();
      for (const i of vis) if (cov[i] && dono[i] >= 0) conta.set(dono[i], (conta.get(dono[i]) || 0) + 1);
      const top = [...conta.entries()].sort((x, y) => y[1] - x[1])[0];
      motivo = `Aponta para trecho já coberto${top ? ` por ${pontos[top[0]].codigo}` : ''} (só ${textoM(ganho)} novos de ${textoM(a.util)}).`;
    } else if (vizinhas.length >= 2 && aceitasPos.filter((q) => M.distM(q.x, q.y, c.x, c.y) <= 5).length >= 2) {
      motivo = `Amontoada no mesmo ponto com ${vizinhas.map((v) => v.c.codigo).join(', ')}.`;
    }
    if (motivo) { repos.push({ ...a, motivo }); continue; }
    const k = ponto({
      tipo: 'existente_ok', codigo: c.codigo, x: c.x, y: c.y, direcoes: cam.direcoes, abertura: cam.abertura, alcance: cam.alcance, origemId: c.id,
      acao: 'Manter como está.', altura: alturaNome(c.altura), lente: 'Câmera existente', ia: c.prioridadeIA === 'sim' ? 'sim' : 'não', fase: null,
      obs: (c.direcao == null ? 'Direção não registrada na vistoria: conferir para onde aponta.' : `Cobre cerca de ${textoM(a.util)} de corredor ou área útil.`) + notaAjuste(c),
    });
    aceitasPos.push({ x: c.x, y: c.y });
    marcar(vis, k);
  }

  // ------------------------------------------------ 4. domes (cruzamentos, praças, ADM, Camelódromo)
  const domesFeitos = [];
  let nd = 0;
  for (const d of P.DOMES) {
    const [x, y] = d.pos;
    if (M.portoes.some((g) => M.distM(x, y, g.x, g.y) < 12)) continue;
    if (domesFeitos.some((q) => M.distM(x, y, q[0], q[1]) < 12)) continue;
    domesFeitos.push([x, y]);
    nd++;
    const onde = d.local === 'cruzamento' ? 'cruzamento de avenida' : d.local === 'adm' ? 'em volta da ADM' : d.local === 'camelodromo' ? 'em volta do Camelódromo' : 'praça';
    const k = ponto({
      tipo: 'nova_dome', codigo: `DM-${pad2(nd)}`, x, y, direcoes: [], abertura: 360, alcance: d.alcance, fase: 3,
      acao: `Instalar dome 360° (${onde}).`, altura: P.EQUIP.dome.altura, lente: P.EQUIP.dome.lente,
    });
    marcar(M.cobertas(camDe(pontos[k])), k);
  }

  // ------------------------------------------------ 5. estacionamentos
  for (const e of P.ESTACIONAMENTOS) {
    if (!estOk(e.id)) continue;
    let ne = 0;
    e.entradas.forEach((en, j) => {
      const dir = M.rumoPx(...en.olhaPara);
      const k = ponto({
        tipo: 'nova_placa', codigo: `LPR-${e.sigla}-${j + 1}`, x: en.pos[0], y: en.pos[1], local: e.nome, direcoes: [dir], abertura: P.EQUIP.placa.abertura, alcance: P.EQUIP.placa.alcance, fase: 2,
        acao: `Instalar leitura de placa: ${en.nome.toLowerCase()}.`, altura: P.EQUIP.placa.altura, lente: P.EQUIP.placa.lente,
        obs: `${en.portao ? `Serve também ao Portão ${en.portao}. ` : ''}Posição proposta: confirmar por onde os veículos entram e saem.`,
      });
      marcar(M.cobertas(camDe(pontos[k])), k);
    });
    e.domes.forEach(([x, y], j) => {
      const k = ponto({
        tipo: 'nova_dome', codigo: `DM-${e.sigla}-${j + 1}`, x, y, local: e.nome, direcoes: [], abertura: 360, alcance: P.EQUIP.domeEst.alcance, fase: 2,
        acao: 'Instalar dome 360° em poste alto cobrindo o pátio.', altura: P.EQUIP.domeEst.altura, lente: P.EQUIP.domeEst.lente,
      });
      marcar(M.cobertas(camDe(pontos[k])), k);
    });
    e.pedestres.forEach((pd) => {
      ne++;
      const k = ponto({
        tipo: 'nova_estacionamento', codigo: `EST-${e.sigla}-${pad2(ne)}`, x: pd.pos[0], y: pd.pos[1], local: e.nome, direcoes: [M.rumoPx(...pd.olhaPara)], abertura: P.EQUIP.est.abertura, alcance: P.EQUIP.est.alcance, fase: 2,
        acao: `Instalar câmera no perímetro: ${pd.nome.toLowerCase()}.`, altura: P.EQUIP.est.altura, lente: P.EQUIP.est.lente, obs: 'Posição do acesso a confirmar em campo.',
      });
      marcar(M.cobertas(camDe(pontos[k])), k);
    });
    // sem ponto cego entre as fileiras: completa pela borda do pátio
    const alvo = M.amostras.filter((s) => s.area === e.id).map((s) => s.i);
    const cands = [];
    const [x0, y0, x1, y1] = e.r, ins = mPx(1), st = mPx(4);
    for (let x = x0 + ins; x <= x1 - ins; x += st) { cands.push([x, y0 + ins]); cands.push([x, y1 - ins]); }
    for (let y = y0 + ins; y <= y1 - ins; y += st) { cands.push([x0 + ins, y]); cands.push([x1 - ins, y]); }
    for (let rodada = 0; rodada < 8; rodada++) {
      const faltam = alvo.filter((i) => !cov[i]);
      if (faltam.length <= alvo.length * 0.02) break;
      let melhor = null;
      const faltaSet = new Set(faltam);
      for (const [x, y] of cands) {
        const vis = M.vistoDe(x, y, P.EQUIP.est.alcance);
        for (let b = 0; b < 360; b += 15) {
          let g = 0;
          for (const v of vis) if (faltaSet.has(v.i) && M.naDirecao(v.b, [b], P.EQUIP.est.abertura)) g++;
          if (!melhor || g > melhor.g) melhor = { x, y, b, g };
        }
      }
      if (!melhor || melhor.g < 4) break;
      ne++;
      const k = ponto({
        tipo: 'nova_estacionamento', codigo: `EST-${e.sigla}-${pad2(ne)}`, x: melhor.x, y: melhor.y, local: e.nome, direcoes: [melhor.b], abertura: P.EQUIP.est.abertura, alcance: P.EQUIP.est.alcance, fase: 2,
        acao: 'Instalar câmera para fechar o ponto cego entre as fileiras de carros.', altura: P.EQUIP.est.altura, lente: P.EQUIP.est.lente,
      });
      marcar(M.cobertas(camDe(pontos[k])), k);
    }
  }

  // ------------------------------------------------ 6. reposicionar (posição e direção novas)
  const ocupados = [];
  for (const r of repos) {
    const { c } = r;
    const cands = [{ x: c.x, y: c.y, onde: null }];
    for (const z of M.cruzamentos) { const d = M.distM(z.x, z.y, c.x, c.y); if (d <= 40 && d > 3) cands.push({ x: z.x, y: z.y, onde: z }); }
    let melhor = null;
    for (const cd of cands) {
      if (ocupados.some((o) => M.distM(o.x, o.y, cd.x, cd.y) < 3)) continue;
      const vis = M.vistoDe(cd.x, cd.y, c.alcance || 25);
      const mover = M.distM(cd.x, cd.y, c.x, c.y);
      for (const b of M.RUMOS8) {
        let g = 0;
        for (const v of vis) if (!cov[v.i] && M.naDirecao(v.b, [b], c.abertura || 70)) g++;
        const nota = g * 1.5 - 0.15 * mover;
        if (!melhor || nota > melhor.nota) melhor = { ...cd, b, g, nota, mover };
      }
    }
    // sem trecho descoberto por perto: não inventa mudança; sugere levar para um ponto cego
    const semGanho = !melhor || melhor.g * 1.5 < 3;
    if (semGanho) melhor = { x: c.x, y: c.y, b: c.direcao ?? melhor?.b ?? 0, g: 0, mover: 0 };
    ocupados.push({ x: melhor.x, y: melhor.y });
    const muda = melhor.mover > 3;
    const k = ponto({
      tipo: 'reposicionar', codigo: c.codigo, x: melhor.x, y: melhor.y, direcoes: [melhor.b], abertura: c.abertura || 70, alcance: c.alcance || 25, origemId: c.id,
      origemPlano: muda ? P.uv(c.x, c.y) : null, direcaoAntes: c.direcao,
      acao: semGanho ? 'Remanejar: não há trecho sem cobertura num raio de 40 m. Levar para um ponto cego (em vermelho no mapa) ou guardar como reserva.' : muda ? `Mudar de lugar (cerca de ${textoM(melhor.mover)}) para ${M.localDe(melhor.x, melhor.y)} e virar para ${textoRumo(melhor.b)}.` : `Virar de ${textoRumo(c.direcao ?? 0)} para ${textoRumo(melhor.b)}.`,
      altura: '2,5–3 m', lente: 'Câmera existente', ia: c.prioridadeIA === 'sim' ? 'sim' : 'não', fase: 3,
      obs: semGanho ? r.motivo : `${r.motivo} Na nova posição cobre cerca de ${textoM(melhor.g * 1.5)} sem cobertura.`,
    });
    marcar(M.cobertas(camDe(pontos[k])), k);
  }

  // ------------------------------------------------ 7. corredores: cenário mínimo (lente dupla no meio de cada rua)
  const R = P.EQUIP.corredor.alcance;
  const usadosCruz = new Set();
  const lenteDupla = (z, linhaRua, cenarios, motivo) => {
    const ehRua = linhaRua;
    const codigo = ehRua ? `CR-${z.r.id}-${z.t.id}` : `CR-${z.t.id}-${z.r.id}`;
    const dirs = ehRua ? [M.RUMO.norte, M.RUMO.sul] : [M.RUMO.leste, M.RUMO.oeste];
    usadosCruz.add(codigo);
    return ponto({
      tipo: 'nova_corredor', codigo, x: z.x, y: z.y, cenarios, direcoes: dirs, abertura: P.EQUIP.corredor.abertura, alcance: R, fase: 4,
      acao: `Instalar aparelho de lente dupla no cruzamento, uma lente para cada lado da ${ehRua ? z.r.nome : z.t.nome}.`,
      altura: P.EQUIP.corredor.altura, lente: P.EQUIP.corredor.lente, obs: motivo,
    });
  };
  const covMin = cov.slice();
  for (const r of P.RUAS) {
    const zs = M.cruzamentos.filter((z) => z.r === r);
    if (!zs.length) continue;
    const meio = (r.y0 + r.y1) / 2;
    const z = zs.reduce((a, b) => (Math.abs(b.y - meio) < Math.abs(a.y - meio) ? b : a));
    const trecho = (M.porLinha.get(r.id) || []).filter((i) => M.distM(r.x, M.amostras[i].y, z.x, z.y) <= R);
    const jaCoberto = trecho.length ? trecho.filter((i) => covMin[i]).length / trecho.length : 1;
    if (jaCoberto >= 0.8) continue; // regra: não colocar onde já há câmera boa cobrindo o mesmo trecho
    const k = lenteDupla(z, true, ['minimo', 'completo'], 'Meio da rua (cenário mínimo).');
    marcar(M.cobertas(camDe(pontos[k])), k, covMin, null);
  }

  // ------------------------------------------------ 8. corredores: cenário completo (sem ponto cego)
  const covC = covMin.slice();
  const cobrirLinha = (idLinha, ehRua) => {
    const ordem = (M.porLinha.get(idLinha) || []).slice().sort((a, b) => (ehRua ? M.amostras[a].y - M.amostras[b].y : M.amostras[a].x - M.amostras[b].x));
    const coord = (i) => (ehRua ? M.amostras[i].y : M.amostras[i].x);
    const cands = M.cruzamentos.filter((z) => (ehRua ? z.r.id === idLinha : z.t.id === idLinha)).map((z) => ({ z, c: ehRua ? z.y : z.x })).sort((a, b) => a.c - b.c);
    if (!cands.length) return;
    const Rpx = M.pxM(R) * 0.92;
    const pular = new Set();
    for (let guarda = 0; guarda < 80; guarda++) {
      const u = ordem.find((i) => !covC[i] && !pular.has(i));
      if (u == null) return;
      const su = coord(u);
      const okc = cands.filter((q) => q.c <= su + Rpx && q.c >= su - Rpx);
      const pega = okc.length ? okc[okc.length - 1] : cands.reduce((a, b) => (Math.abs(b.c - su) < Math.abs(a.c - su) ? b : a));
      const codigo = ehRua ? `CR-${pega.z.r.id}-${pega.z.t.id}` : `CR-${pega.z.t.id}-${pega.z.r.id}`;
      if (usadosCruz.has(codigo)) { pular.add(u); continue; }
      const k = lenteDupla(pega.z, ehRua, ['completo'], 'Cruzamento adicional para não deixar ponto cego (cenário completo).');
      const cob = M.cobertas(camDe(pontos[k]));
      if (!cob.includes(u)) pular.add(u);
      marcar(cob, k, covC, null);
    }
  };
  for (const r of P.RUAS) cobrirLinha(r.id, true);
  for (const t of P.TRANSVERSAIS) if (t.exige) cobrirLinha(t.id, false);

  // ------------------------------------------------ 9. esquinas sem cobertura: feirante a avaliar
  const cadastrados = feirantes.filter((f) => f.status !== 'descartar');
  const esquinas = new Map();
  for (const [cen, cv] of [['minimo', covMin], ['completo', covC]]) {
    for (const z of M.cruzamentos) {
      if (z.s < 0 || cv[z.s]) continue;
      if (cadastrados.some((f) => M.distM(f.x, f.y, z.x, z.y) <= 8)) continue;
      const codigo = `FA-${z.r.id}-${z.t.id}`;
      if (esquinas.has(codigo)) { esquinas.get(codigo).cenarios.push(cen); continue; }
      const p = { z, cenarios: [cen] };
      esquinas.set(codigo, p);
    }
  }
  for (const [codigo, { z, cenarios }] of esquinas) {
    ponto({
      tipo: 'feirante_avaliar', codigo, x: z.x + M.pxM(1.2), y: z.y + M.pxM(1.2), cenarios, direcoes: [], abertura: P.EQUIP.feirante.abertura, alcance: P.EQUIP.feirante.alcance, fase: 4, ia: 'não',
      acao: 'Procurar câmera de feirante nesta esquina e avaliar.', lente: P.EQUIP.feirante.lente,
      obs: 'Esquina sem cobertura da AIP. Só passa para "aproveitar" se for IP, tiver RTSP ou ONVIF, no mínimo 2 MP, pegar o corredor e o dono autorizar.',
    });
  }
  return pontos;
}

// ===================================================================== cobertura de um cenário
/**
 * Cobertura dos pontos de um cenário: amostras cobertas, números por tipo de
 * lugar e os trechos sem cobertura (para pintar de vermelho).
 */
export function cobertura(M, pontos, cenario, config = {}) {
  const cov = new Uint8Array(M.N);
  for (const p of pontos) {
    if (p.apagado || !(p.cenarios || []).includes(cenario) || !CONTA_COBERTURA(p.tipo)) continue;
    for (const i of M.cobertas(camDoPonto(p))) cov[i] = 1;
  }
  const estOk = (id) => !config.estac || config.estac[id] !== false;
  const conta = { corredores: [0, 0], areas: [0, 0] };
  const lacunas = [];
  for (const [linha, lista] of M.porLinha) {
    const ord = lista.slice().sort((a, b) => (linha.startsWith('T') ? M.amostras[a].x - M.amostras[b].x : M.amostras[a].y - M.amostras[b].y));
    let atual = null;
    for (const i of ord) {
      conta.corredores[1]++;
      if (cov[i]) { conta.corredores[0]++; if (atual) { lacunas.push(atual); atual = null; } continue; }
      const s = M.amostras[i];
      if (!atual) atual = { tipo: 'linha', pts: [] };
      atual.pts.push([s.x, s.y]);
    }
    if (atual) lacunas.push(atual);
  }
  for (const s of M.amostras) {
    if (s.k !== 'area') continue;
    const est = P.ESTACIONAMENTOS.find((e) => e.id === s.area);
    if (est && !estOk(est.id)) continue;
    conta.areas[1]++;
    if (cov[s.i]) conta.areas[0]++; else lacunas.push({ tipo: 'area', pts: [[s.x, s.y]] });
  }
  for (const l of lacunas) if (l.tipo === 'linha' && l.pts.length === 1) l.pts.push([l.pts[0][0], l.pts[0][1] + 0.5]);
  return {
    cov, lacunas,
    corredoresM: conta.corredores[0] * 1.5, corredoresTotalM: conta.corredores[1] * 1.5,
    pctCorredores: conta.corredores[1] ? (100 * conta.corredores[0]) / conta.corredores[1] : 0,
    pctAreas: conta.areas[1] ? (100 * conta.areas[0]) / conta.areas[1] : 0,
  };
}

/** Quantidades por tipo e por fase de um cenário. */
export function resumir(pontos, cenario) {
  const l = pontos.filter((p) => !p.apagado && (p.cenarios || []).includes(cenario));
  const porTipo = Object.fromEntries(P.TIPOS_PJ.map((t) => [t.id, 0]));
  const porFase = { 1: 0, 2: 0, 3: 0, 4: 0, '': 0 };
  for (const p of l) { porTipo[p.tipo] = (porTipo[p.tipo] || 0) + 1; porFase[p.fase || ''] = (porFase[p.fase || ''] || 0) + 1; }
  const novas = P.TIPOS_PJ.filter((t) => t.grupo === 'nova').reduce((n, t) => n + porTipo[t.id], 0);
  return { total: l.length, porTipo, porFase, novas, camerasNovasEquip: novas + porTipo.substituir };
}

