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
  /** Linha de visão livre (sem boxes no meio) entre dois pontos. */
  function linhaLivre(x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy);
    for (let t = pxM(1); t < d - pxM(1); t += 3) if (bloqueado(x0 + (dx * t) / d, y0 + (dy * t) / d)) return false;
    return true;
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
    linhaLivre, emPraca, emPredio, encostar, RUMOS8, escala, pxM, rumoPx, pxDoRumo, distM, RUMO, bloqueado, amostras, porLinha, N, vistoDe, cobertas, naDirecao, localDe, cruzamentos, portoes, passo, passoArea,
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
    const p = { kind: 'ponto', auto: true, editado: false, cenarios: P.CENARIOS.map((c) => c.id), direcoes: [], ia: 'sim', obs: '', altura: '', lente: '', fase: P.tipoPJ(o.tipo).fase, ...resto, plano: P.uv(x, y) };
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

  // regra: nenhuma câmera nova a menos de 25 m de outra que olhe para o mesmo lado
  const novasPos = [];
  const difAng = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
  const conflito = (x, y, dirs, dome) => novasPos.find((q) => M.distM(x, y, q.x, q.y) < P.DIST_MIN_M
    && (dome ? q.dome : !q.dome && dirs.some((a) => q.dirs.some((b) => difAng(a, b) < 30))));
  const registrar = (k) => { const p = pontos[k]; const [x, y] = P.px(p.plano); novasPos.push({ x, y, dirs: p.direcoes || [], dome: (p.abertura || 0) >= 360, codigo: p.codigo }); };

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
      tipo: 'substituir', codigo: `P${g.n}-S`, x: sx, y: sy, local: `Portão ${g.n} (dentro da feira, a 5 m do portão)`, direcoes: [dentroR], abertura: P.EQUIP.saida.abertura, alcance: P.EQUIP.saida.alcance,
      acao: 'Substituir por câmera nova "saída": dentro da feira, a 4–6 m do portão, virada para o corredor que leva ao portão (pega de frente quem sai).',
      altura: P.EQUIP.saida.altura, lente: P.EQUIP.saida.lente, obs: `${descVelha(velhas[0])} ${aviso}${g.aprox ? ' Posição do Portão 03 aproximada na planta.' : ''}`, origemId: velhas[0] ? velhas[0].id : null, origemPlano: velhas[0] ? P.uv(velhas[0].x, velhas[0].y) : null,
    });
    marcar(M.cobertas(camDe(pontos[k])), k); registrar(k);
    const ex = g.x + w[0] * mPx(1), ey = g.y + w[1] * mPx(1);
    k = ponto({
      tipo: 'substituir', codigo: `P${g.n}-E`, x: ex, y: ey, local: `Portão ${g.n} (no vão)`, direcoes: [foraR], abertura: P.EQUIP.entrada.abertura, alcance: P.EQUIP.entrada.alcance,
      acao: 'Substituir por câmera nova "entrada": no portão, enquadrando só o vão de passagem (pega de frente quem entra e o veículo parado na frente), não a calçada toda.',
      altura: P.EQUIP.entrada.altura, lente: P.EQUIP.entrada.lente, obs: `${descVelha(velhas[1])} ${aviso}`, origemId: velhas[1] ? velhas[1].id : null, origemPlano: velhas[1] ? P.uv(velhas[1].x, velhas[1].y) : null,
    });
    marcar(M.cobertas(camDe(pontos[k])), k); registrar(k);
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
  for (const a of avaliadas) {
    const { c, cam, vis } = a;
    // enxuto: só muda de direção quem está virada para parede, box ou calçada
    const motivo = c.direcao != null && a.util < 6 ? `Virada para parede, box ou calçada: cobre só ${textoM(a.util)} de corredor.` : null;
    if (motivo) { repos.push({ ...a, motivo }); continue; }
    const k = ponto({
      tipo: 'existente_ok', codigo: c.codigo, x: c.x, y: c.y, direcoes: cam.direcoes, abertura: cam.abertura, alcance: cam.alcance, origemId: c.id,
      acao: 'Manter como está.', altura: alturaNome(c.altura), lente: 'Câmera existente', ia: c.prioridadeIA === 'sim' ? 'sim' : 'não', fase: null,
      obs: (c.direcao == null ? 'Direção não registrada na vistoria: conferir para onde aponta.' : `Cobre cerca de ${textoM(a.util)} de corredor ou área útil.`) + notaAjuste(c),
    });
    marcar(vis, k);
  }

  // lente longa ao longo de uma linha leste-oeste, uma a cada 50–60 m, lente dupla quando der
  const lenteLonga = ({ y: y0, x0, x1, codigoBase, nomeLinha, tipo, fase, local, folgaM = 12 }) => {
    const L = M.distM(x0, y0, x1, y0);
    const n = Math.max(1, Math.ceil(L / 60));
    const passoPx = (x1 - x0) / n;
    const xsRua = P.RUAS.filter((r) => y0 >= r.y0 - 15 && y0 <= r.y1 + 15).map((r) => r.x);
    for (let i = 0; i < n; i++) {
      const base = x0 + passoPx * (i + 0.5);
      // procura, deslizando até `folgaM` metros pela linha, a posição com mais lentes livres
      // (regra dos 25 m); de preferência num cruzamento, onde há estrutura para o aparelho
      let esc = null;
      for (let o = 0; o <= folgaM; o += 1) for (const sinal of o ? [1, -1] : [1]) {
        let x = base + sinal * M.pxM(o);
        if (x < x0 || x > x1) continue;
        const xr = xsRua.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a), x);
        if (M.distM(xr, y0, x, y0) <= 5) x = xr;
        const e = M.encostar(x, y0, 4);
        const cand = [];
        if (M.distM(e.x, e.y, x1, y0) >= 12) cand.push(M.RUMO.leste);
        if (M.distM(e.x, e.y, x0, y0) >= 12) cand.push(M.RUMO.oeste);
        const livres = cand.filter((d) => !conflito(e.x, e.y, [d], false));
        const quem = cand.filter((d) => !livres.includes(d)).map((d) => conflito(e.x, e.y, [d], false)?.codigo).filter(Boolean);
        if (!esc || livres.length > esc.dirs.length) esc = { x: e.x, y: e.y, dirs: livres, quem };
        if (livres.length === cand.length && cand.length) break;
      }
      if (!esc || !esc.dirs.length) continue;
      const { x, y, quem } = esc;
      const dirs = esc.dirs;
      const dupla = dirs.length === 2;
      const k = ponto({
        tipo, codigo: `${codigoBase}${/\d$/.test(codigoBase) ? '-' : ''}${i + 1}`, x, y, local, direcoes: dirs, abertura: P.EQUIP.corredor.abertura, alcance: P.EQUIP.corredor.alcance, fase,
        acao: dupla ? `Instalar aparelho de lente dupla olhando ao longo ${nomeLinha}, uma lente para cada sentido.` : `Instalar câmera de lente longa olhando ao longo ${nomeLinha} (${cardeal(dirs[0])}).`,
        altura: tipo === 'nova_estacionamento' ? P.EQUIP.est.altura : P.EQUIP.corredor.altura, lente: dupla ? `Aparelho de lente dupla: ${P.EQUIP.corredor.lente}` : P.EQUIP.corredor.lente,
        obs: `Uma a cada ${Math.round(L / n)} m.${quem.length ? ` Sem a lente do outro sentido: ${quem.join(', ')} já olha para lá a menos de ${P.DIST_MIN_M} m.` : ''}`,
      });
      marcar(M.cobertas(camDe(pontos[k])), k); registrar(k);
    }
  };

  // ------------------------------------------------ 6. transversais com câmera: lente longa a cada 50–60 m
  for (const t of P.TRANSVERSAIS.filter((x) => x.exige)) {
    lenteLonga({ y: t.y, x0: t.x0, x1: t.x1, codigoBase: t.id, nomeLinha: t.nome.startsWith('Corredor') ? `do ${t.nome.toLowerCase()}` : `da ${t.nome}`, tipo: 'nova_corredor', fase: 3 });
  }

  // ------------------------------------------------ 5. estacionamentos: placa, lente longa nas pistas e perímetro
  for (const e of P.ESTACIONAMENTOS) {
    if (!estOk(e.id)) continue;
    const pre = e.sigla; // EN ou ES
    e.entradas.forEach((en, j) => {
      const dir = M.rumoPx(...en.olhaPara);
      const k = ponto({
        tipo: 'nova_placa', codigo: `${pre}-L${j + 1}`, x: en.pos[0], y: en.pos[1], local: e.nome, direcoes: [dir], abertura: P.EQUIP.placa.abertura, alcance: P.EQUIP.placa.alcance, fase: 2,
        acao: `Instalar leitura de placa: ${en.nome.toLowerCase()}.`, altura: P.EQUIP.placa.altura, lente: P.EQUIP.placa.lente,
        obs: `${en.portao ? `Serve também ao Portão ${en.portao}. ` : ''}Posição proposta: confirmar por onde os veículos entram e saem.`,
      });
      marcar(M.cobertas(camDe(pontos[k])), k); // leitura de placa: função própria, fora da regra dos 25 m
    });
    e.pistas.forEach((pi, j) => lenteLonga({ y: pi.y, x0: pi.x0, x1: pi.x1, codigoBase: `${pre}-P${j ? j + 1 : ''}`, nomeLinha: `da ${pi.nome}`, tipo: 'nova_estacionamento', fase: 2, local: e.nome, folgaM: 20 }));
    let nc = 0;
    (e.perimetro || []).forEach((pd) => {
      const dir = M.rumoPx(...pd.olhaPara);
      if (conflito(pd.pos[0], pd.pos[1], [dir], false)) return;
      const k = ponto({
        tipo: 'nova_estacionamento', codigo: `${pre}-C${++nc}`, x: pd.pos[0], y: pd.pos[1], local: e.nome, direcoes: [dir], abertura: P.EQUIP.est.abertura, alcance: P.EQUIP.est.alcance, fase: 2,
        acao: `Instalar câmera no perímetro: ${pd.nome.toLowerCase()}.`, altura: P.EQUIP.est.altura, lente: P.EQUIP.est.lente, obs: pd.acesso ? 'Posição do acesso a confirmar em campo.' : 'Posição a confirmar em campo.',
      });
      marcar(M.cobertas(camDe(pontos[k])), k); registrar(k);
    });
  }

  // ------------------------------------------------ 7. reposicionar: só mudar a direção, no mesmo lugar
  for (const r of repos) {
    const { c } = r;
    let melhor = null;
    const vis = M.vistoDe(c.x, c.y, c.alcance || 25);
    for (const b of M.RUMOS8) {
      let util = 0, g = 0;
      for (const v of vis) if (M.naDirecao(v.b, [b], c.abertura || 70)) { util++; if (!cov[v.i]) g++; }
      const nota = util; // independe das câmeras novas
      void g;
      if (!melhor || nota > melhor.nota) melhor = { b, util, g, nota };
    }
    // só vale mudar se a virada ganhar pelo menos 15 m de corredor; senão fica, com nota para conferir
    if (!melhor || melhor.util * 1.5 < 15 || !P.REPOSICIONAR.includes(c.codigo)) {
      const k = ponto({
        tipo: 'existente_ok', codigo: c.codigo, x: c.x, y: c.y, direcoes: c.direcao != null ? [c.direcao] : [], abertura: c.abertura || 70, alcance: c.alcance || 25, origemId: c.id,
        acao: 'Manter. Conferir em campo para onde aponta.', altura: alturaNome(c.altura), lente: 'Câmera existente', ia: c.prioridadeIA === 'sim' ? 'sim' : 'não', fase: null,
        obs: `Pela posição do GPS parece ${r.motivo.replace('Virada para', 'virada para').replace(/:.*$/, '')}, mas virar não ajudaria muito. Conferir no local.`,
      });
      marcar(M.cobertas(camDe(pontos[k])), k);
      continue;
    }
    const semGanho = false;
    const k = ponto({
      tipo: 'reposicionar', codigo: c.codigo, x: c.x, y: c.y, direcoes: [semGanho ? (c.direcao ?? 0) : melhor.b], abertura: c.abertura || 70, alcance: c.alcance || 25, origemId: c.id,
      direcaoAntes: c.direcao,
      acao: semGanho ? 'Remanejar: daqui ela não pega corredor em nenhuma direção. Levar para um ponto cego da malha ou guardar como reserva.' : `Virar de ${textoRumo(c.direcao ?? 0)} para ${textoRumo(melhor.b)} (no mesmo lugar).`,
      altura: '2,5–3 m', lente: 'Câmera existente', ia: c.prioridadeIA === 'sim' ? 'sim' : 'não', fase: 3,
      obs: semGanho ? r.motivo : `${r.motivo} Virada, passa a cobrir cerca de ${textoM(melhor.util * 1.5)}.`,
    });
    marcar(M.cobertas(camDe(pontos[k])), k);
  }

  // ------------------------------------------------ 8. complemento: miolo das ruas entre transversais com câmera
  // Um aparelho de lente dupla no meio de cada trecho de rua ainda descoberto; a definir em
  // campo se é câmera de feirante (se houver uma que sirva) ou nova da AIP.
  const tCam = P.TRANSVERSAIS.filter((t) => t.exige).map((t) => t.y).sort((a, b) => a - b);
  const comp = [];
  const conflitoComp = (x, y, d) => [...novasPos, ...comp].find((q) => M.distM(x, y, q.x, q.y) < P.DIST_MIN_M
    && (q.dome || q.dirs.some((b) => difAng(d, b) < 30)) && M.linhaLivre(x, y, q.x, q.y));
  const candComp = [];
  for (const r of P.RUAS.filter((x) => P.AVENIDAS.includes(x.id))) { // só avenidas; ruas estreitas ficam para os feirantes
    const amos = M.porLinha.get(r.id) || [];
    for (let j = 0; j + 1 < tCam.length; j++) {
      const ya = Math.max(tCam[j], r.y0), yb = Math.min(tCam[j + 1], r.y1);
      if (yb - ya < M.pxM(12)) continue; // trecho curto demais (ou fora da rua)
      let ym = (ya + yb) / 2;
      // meio do trecho em cima de uma transversal aberta: desce para o meio da quadra de boxes
      const tPerto = P.TRANSVERSAIS.find((t) => Math.abs(t.y - ym) < M.pxM(3));
      if (tPerto) { const prox = P.TRANSVERSAIS.filter((t) => t.y < tPerto.y).pop(); ym = prox ? (prox.y + tPerto.y) / 2 : ym; }
      if (M.emPraca(r.x, ym) || M.emPredio(r.x, ym)) continue; // praça ou prédio: não é corredor
      const trecho = amos.filter((i) => M.amostras[i].y > ya + M.pxM(2) && M.amostras[i].y < yb - M.pxM(2));
      if (!trecho.length) continue;
      const jaCob = trecho.filter((i) => cov[i]).length / trecho.length;
      if (jaCob >= 0.5) continue; // regra: só onde o trecho não está coberto
      candComp.push({ r, j, ya, yb, ym, jaCob });
    }
  }
  // no máximo MAX_COMPLEMENTO pontos, começando pelos trechos menos cobertos
  candComp.sort((a, b) => a.jaCob - b.jaCob);
  for (const { r, j, ya, yb, ym, jaCob } of candComp) {
    if (comp.length >= P.MAX_COMPLEMENTO) break;
    {
      const e = M.encostar(r.x, ym, 3); const x = e.x, y = e.y;
      const dirs = [M.RUMO.norte, M.RUMO.sul].filter((d) => !conflitoComp(x, y, d));
      if (!dirs.length) continue;
      const tA = P.TRANSVERSAIS.find((t) => t.y === tCam[j]), tB = P.TRANSVERSAIS.find((t) => t.y === tCam[j + 1]);
      const codigo = `C${r.id === 'RLJ' ? 'LJ' : String(r.n).padStart(2, '0')}-${tA.n}${tB.n}`;
      const k = ponto({
        tipo: 'complemento', codigo, x, y, local: `${r.nome}, entre ${tA.id === 'T00' ? 'o corredor norte' : `a Transversal ${tA.n}`} e ${tB.id === 'T14' ? 'o corredor sul' : `a Transversal ${tB.n}`}`,
        direcoes: dirs, abertura: P.EQUIP.complemento.abertura, alcance: P.EQUIP.complemento.alcance, fase: 4,
        acao: `Cobrir o miolo da ${r.nome} ${dirs.length === 2 ? 'nos dois sentidos' : `(${cardeal(dirs[0])})`}: usar câmera de feirante se houver uma que sirva; se não, instalar aparelho novo de lente dupla.`,
        altura: P.EQUIP.complemento.altura, lente: P.EQUIP.complemento.lente,
        obs: `Trecho de ${textoM(M.distM(r.x, ya, r.x, yb))}, ${Math.round(jaCob * 100)}% coberto hoje. Feirante só serve se for IP, tiver RTSP ou ONVIF, no mínimo 2 MP, pegar o corredor e o dono autorizar.`,
      });
      comp.push({ x, y, dirs, dome: false, codigo });
      marcar(M.cobertas(camDe(pontos[k])), k);
    }
  }

  // ------------------------------------------------ 9. corredores internos: feirante a avaliar (camada opcional)
  const cadastrados = feirantes.filter((f) => f.status !== 'descartar');
  for (const r of P.RUAS) {
    const zs = M.cruzamentos.filter((z) => z.r === r && !z.t.exige).sort((a, b) => a.y - b.y);
    zs.forEach((z, j) => {
      if (j % 2) return; // uma esquina sim, outra não (cerca de 25 m)
      if (z.s < 0 || cov[z.s]) return;
      if (cadastrados.some((f) => M.distM(f.x, f.y, z.x, z.y) <= 8)) return;
      ponto({
        tipo: 'feirante_avaliar', codigo: `FA-${z.r.id}-${z.t.id}`, x: z.x + M.pxM(1.2), y: z.y + M.pxM(1.2), direcoes: [], abertura: P.EQUIP.feirante.abertura, alcance: P.EQUIP.feirante.alcance, fase: 4, ia: 'não',
        acao: 'Procurar câmera de feirante nesta esquina e avaliar.', lente: P.EQUIP.feirante.lente,
        obs: 'Corredor interno: fica para câmera de feirante. Só passa para "aproveitar" se for IP, tiver RTSP ou ONVIF, no mínimo 2 MP, pegar o corredor e o dono autorizar.',
      });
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
  const malha = !!P.CENARIOS.find((c) => c.id === cenario)?.malha;
  const principais = new Set(P.TRANSVERSAIS.filter((t) => t.exige).map((t) => t.id));
  for (const [linha, lista] of M.porLinha) {
    if (malha && !principais.has(linha)) continue; // corredores internos ficam para os feirantes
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

// ===================================================================== visão (mapa de calor)
/** Alcances de identificação e detecção (metros) conforme a lente. */
export function alcancesVisao(p) {
  if (p.tipo === 'nova_corredor' || p.tipo === 'complemento' || /longa/.test(p.lente || '')) return { idM: 25, detM: 50 };
  if (p.tipo === 'nova_placa') return { idM: 12, detM: 20 };
  return { idM: 10, detM: 30 }; // lente comum (2,8–6 mm)
}
/**
 * O que as câmeras conseguem ver: raios a partir de cada câmera, parando no primeiro
 * box/lona (modelo `bloqueado`). Grade de 1 m sobre a planta; conta quantas câmeras
 * identificam e quantas detectam em cada célula. `pct*` são sobre a área aberta da feira
 * (corredores, transversais e praças; sem bancas, prédios e estacionamento).
 */
export function mapaVisao(M, cams) {
  const passo = M.pxM(1);
  const x0 = 270, y0 = 150, x1 = 2320, y1 = 1640;
  const w = Math.ceil((x1 - x0) / passo), h = Math.ceil((y1 - y0) / passo);
  const id = new Uint8Array(w * h), det = new Uint8Array(w * h), marca = new Int32Array(w * h).fill(-1), marcaId = new Int32Array(w * h).fill(-1);
  const celula = (x, y) => { const i = Math.floor((x - x0) / passo), j = Math.floor((y - y0) / passo); return i < 0 || j < 0 || i >= w || j >= h ? -1 : j * w + i; };
  const dPx = M.pxM(0.4), livreAte = M.pxM(1.5);
  cams.forEach((c, k) => {
    const detPx = M.pxM(c.detM), idPx = M.pxM(c.idM);
    const leques = c.abertura >= 360 ? [[0, 360]] : (c.direcoes || []).map((d) => [d - c.abertura / 2, d + c.abertura / 2]);
    for (const [a0, a1] of leques) {
      for (let a = a0; a <= a1; a += 0.5) {
        const [vx, vy] = M.pxDoRumo(a);
        for (let t = dPx; t <= detPx; t += dPx) {
          const x = c.x + vx * t, y = c.y + vy * t;
          if (t > livreAte && M.bloqueado(x, y)) break;
          const n = celula(x, y); if (n < 0) break;
          if (marca[n] !== k) { marca[n] = k; if (det[n] < 255) det[n]++; }
          if (t <= idPx && marcaId[n] !== k) { marcaId[n] = k; if (id[n] < 255) id[n]++; }
        }
      }
    }
  });
  // área da feira: aberta (não bloqueada) e dentro do contorno, sem estacionamento
  let total = 0, nId = 0, nDet = 0;
  const area = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + (i + 0.5) * passo, y = y0 + (j + 0.5) * passo;
    if (y < 175 || x < 300 || x > P.xLeste(y) - 14 || y > (x < P.X_DIVISA ? P.Y_SUL_OESTE + 10 : P.Y_SUL_LESTE + 10)) continue;
    if (M.bloqueado(x, y)) continue;
    const n = j * w + i; area[n] = 1; total++;
    if (id[n]) nId++;
    if (det[n]) nDet++;
  }
  return { x0, y0, passo, w, h, id, det, area, pctId: (100 * nId) / total, pctDet: (100 * nDet) / total, areaM2: total };
}

/** Resumo de uma linha: novas, substituir, recuperar e reposicionar. */
export const textoResumo = (r, comComplemento = false) => `Base: ${r.novas} câmeras novas (+${r.porTipo.substituir} substituídas nos portões) · ${r.porTipo.recuperar} recuperar · ${r.porTipo.reposicionar} reposicionar${comComplemento ? ` · Complemento: ${r.complemento} pontos (feirante ou nova)` : ''}`;

/** Quantidades por tipo e por fase de um cenário. */
export function resumir(pontos, cenario) {
  const l = pontos.filter((p) => !p.apagado && (p.cenarios || []).includes(cenario));
  const porTipo = Object.fromEntries(P.TIPOS_PJ.map((t) => [t.id, 0]));
  const porFase = { 1: 0, 2: 0, 3: 0, 4: 0, '': 0 };
  for (const p of l) { porTipo[p.tipo] = (porTipo[p.tipo] || 0) + 1; porFase[p.fase || ''] = (porFase[p.fase || ''] || 0) + 1; }
  const novas = P.TIPOS_PJ.filter((t) => t.grupo === 'nova').reduce((n, t) => n + porTipo[t.id], 0);
  return { total: l.length, porTipo, porFase, novas, complemento: porTipo.complemento || 0, camerasNovasEquip: novas + porTipo.substituir };
}

