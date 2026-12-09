// Modo "Projeto de cobertura": camada separada da vistoria, com os pontos do
// projeto (editáveis e arrastáveis), dois cenários, cobertura estimada e
// exportação para o instalador. Nada aqui altera os dados da vistoria.
import * as P from './projeto-dados.js';
import * as J from './projeto.js';
import { exportarProjetoPNG, exportarProjetoCSV, exportarProjetoPDF } from './projeto-exportar.js';
import { exportarPlanoPDF } from './projeto-plano.js';
import * as PL from './placas.js';

export function instalarProjeto(ctx) {
  const { map, E, G, abrirFolha, fecharFolha, cabeca, acoesFolha, conteudo, toast, esc, planoParaLL, llParaPlano, db, agendarSync, agoraISO, novoId, kv, dadosVistoria, compartilharOuBaixar, estadoBase, aplicarCamadas, ultimoPull, folha } = ctx;
  const $ = (s) => document.querySelector(s);
  const S = {
    ativo: false, cenario: P.CENARIO_PADRAO, pontos: new Map(), config: null, motor: null, motorChave: '', sel: null,
    camadas: { ruas: true, pontos: true, cones: false, cegos: true, feirantes: false, complemento: false, recuperadas: false }, modo: null, novoTipo: null, cob: null,
  };
  const CONFIG_ID = 'pj-config';
  const configPadrao = () => ({ id: CONFIG_ID, kind: 'config', veiculos: [...P.PORTOES_VEICULOS_PADRAO], estac: { norte: true, sul: true }, confirmado: { transversais: false, estac: false, veiculos: false } });

  // ---------------------------------------------------------------- motor (refeito se o encaixe mudar)
  function motor() {
    const chave = JSON.stringify(E.encaixe);
    if (!S.motor || S.motorChave !== chave) { S.motor = J.criarMotor(planoParaLL); S.motorChave = chave; }
    return S.motor;
  }
  const llDe = (plano) => planoParaLL(plano);
  const llPx = ([x, y]) => planoParaLL(P.uv(x, y));
  const doCenario = (p, c = S.cenario) => p.kind === 'ponto' && !p.apagado && (p.cenarios || []).includes(c);
  const visivel = (p) => doCenario(p) && (p.tipo !== 'feirante_avaliar' || S.camadas.feirantes || S.sel === p.id) && (p.tipo !== 'complemento' || S.camadas.complemento || S.sel === p.id);
  const lista = (c = S.cenario) => [...S.pontos.values()].filter((p) => doCenario(p, c));

  // ---------------------------------------------------------------- camadas no mapa
  const gPlacas = L.layerGroup(), gRuas = L.layerGroup(), gPontos = L.layerGroup(), gCones = L.layerGroup(), gCegos = L.layerGroup(), gOrigem = L.layerGroup();
  const marc = new Map();
  function desenharRuas() {
    gRuas.clearLayers();
    for (const r of P.RUAS) {
      L.polyline([llPx([r.x, r.y0]), llPx([r.x, r.y1])], { color: '#5fd3ff', weight: r.larga ? 3 : 2, opacity: 0.55, interactive: false }).addTo(gRuas);
      const rot = r.id === 'RLJ' ? 'Lojas' : String(r.n).padStart(2, '0');
      for (const y of [r.y0 + 22, r.y1 - 22]) L.marker(llPx([r.x, y]), { interactive: false, keyboard: false, icon: L.divIcon({ className: '', iconSize: null, html: `<div class="rotulo rua pj-rua">${rot}</div>` }) }).addTo(gRuas);
    }
    for (const t of P.TRANSVERSAIS) {
      L.polyline([llPx([t.x0, t.y]), llPx([t.x1, t.y])], { color: '#fbbf24', weight: t.exige ? 3 : 2, opacity: t.exige ? 0.6 : 0.42, dashArray: t.exige ? null : '6 6', interactive: false }).addTo(gRuas);
      L.marker(llPx([t.x0 - 26, t.y]), { interactive: false, keyboard: false, icon: L.divIcon({ className: '', iconSize: null, html: `<div class="rotulo rua pj-trans">T${t.n}</div>` }) }).addTo(gRuas);
    }
  }
  function iconePj(p) {
    const t = P.tipoPJ(p.tipo);
    const cls = `pj-pino ${t.forma}${p.tipo === 'feirante_avaliar' ? ' peq' : ''}${S.sel === p.id ? ' sel' : ''}`;
    return L.divIcon({ className: '', iconSize: null, html: `<div class="${cls}" style="--c:${t.cor}"><span class="pj-f">${t.icone}</span><span class="cod">${esc(p.codigo)}</span></div>` });
  }
  function conesDe(p) {
    const ll = llDe(p.plano);
    const t = P.tipoPJ(p.tipo);
    const alc = Number(p.alcance) || 25;
    if ((p.abertura || 0) >= 360) return [L.circle(ll, { radius: alc, pane: 'cones', color: t.cor, weight: 1.2, fillColor: t.cor, fillOpacity: 0.12, interactive: false })];
    return (p.direcoes || []).map((d) => {
      const ab = Number(p.abertura) || 60;
      const pts = [ll];
      for (let a = d - ab / 2; a <= d + ab / 2 + 0.01; a += Math.max(2, ab / 14)) pts.push(G.destino(ll, a, alc));
      return L.polygon(pts, { pane: 'cones', color: t.cor, weight: 1.2, fillColor: t.cor, fillOpacity: 0.18, interactive: false });
    });
  }
  function desenharPonto(p) {
    const ant = marc.get(p.id);
    if (ant) { ant.m.remove(); ant.cones.forEach((c) => c.remove()); ant.orig?.remove(); }
    if (!visivel(p)) { marc.delete(p.id); return; }
    const ll = llDe(p.plano);
    const sel = S.sel === p.id;
    const m = L.marker(ll, { icon: iconePj(p), draggable: sel, zIndexOffset: sel ? 1600 : p.tipo === 'feirante_avaliar' ? 900 : 1100, autoPan: true, keyboard: false });
    m.on('click', () => { if (!S.modo) abrirFicha(p.id); });
    m.on('dragend', async () => {
      const q = m.getLatLng();
      p.plano = llParaPlano([q.lat, q.lng]);
      if (!p.localManual) p.local = motor().localDe(...P.px(p.plano));
      await salvar(p, true);
      if (S.sel === p.id && !folha.hidden) renderFicha(p, true);
    });
    m.addTo(gPontos);
    const cones = conesDe(p);
    cones.forEach((c) => c.addTo(gCones));
    let orig = null;
    if (p.origemPlano && (p.tipo === 'reposicionar' || p.tipo === 'substituir')) {
      orig = L.polyline([llDe(p.origemPlano), ll], { color: P.tipoPJ(p.tipo).cor, weight: 2, opacity: 0.9, dashArray: '3 6', interactive: false }).addTo(gOrigem);
    }
    marc.set(p.id, { m, cones, orig });
  }
  // placas "Feira Monitorada 24H": só na proposta completa (com o complemento ligado)
  function desenharPlacas() {
    gPlacas.clearLayers();
    if (!S.camadas.complemento) return;
    for (const pl of PL.gerarPlacas(lista())) {
      const h = pl.grande ? 26 : 16, w = Math.round(h * 0.75);
      const [dx, dy] = PL.deslocamento(pl, pl.grande ? 22 : 14);
      L.marker(llDe(pl.plano), {
        interactive: false, keyboard: false, zIndexOffset: 1300,
        icon: L.divIcon({ className: 'pj-placa', iconSize: [w, h], iconAnchor: [w / 2 - dx, h / 2 - dy], html: `${PL.svgPlaca(h)}<span class="cod">${esc(pl.codigo)}</span>` }),
      }).addTo(gPlacas);
    }
  }
  function redesenhar() {
    desenharPlacas();
    for (const id of [...marc.keys()]) { const p = S.pontos.get(id); if (!p || !visivel(p)) { const x = marc.get(id); x.m.remove(); x.cones.forEach((c) => c.remove()); x.orig?.remove(); marc.delete(id); } }
    for (const p of S.pontos.values()) if (visivel(p)) desenharPonto(p);
    agendarCobertura();
    desenharBarra();
  }
  let tCob = null;
  function agendarCobertura(ms = 250) { clearTimeout(tCob); tCob = setTimeout(atualizarCobertura, ms); }
  function atualizarCobertura() {
    if (!S.ativo) return;
    S.cob = J.cobertura(motor(), [...S.pontos.values()], S.cenario, S.config);
    gCegos.clearLayers();
    if (S.camadas.cegos) {
      for (const l of S.cob.lacunas) {
        if (l.tipo === 'linha') L.polyline(l.pts.map(llPx), { color: '#ff2d2d', weight: 6, opacity: 0.95, lineCap: 'round', interactive: false }).addTo(gCegos);
        else L.circle(llPx(l.pts[0]), { radius: 1.6, color: '#ff2d2d', weight: 0, fillColor: '#ff2d2d', fillOpacity: 0.85, interactive: false }).addTo(gCegos);
      }
    }
    desenharBarra();
  }
  function aplicar() {
    const tog = (g, on) => (on && S.ativo ? g.addTo(map) : map.removeLayer(g));
    tog(gRuas, S.camadas.ruas);
    tog(gPontos, S.camadas.pontos);
    tog(gCones, S.camadas.pontos && S.camadas.cones);
    tog(gOrigem, S.camadas.pontos);
    tog(gCegos, S.camadas.cegos);
    tog(gPlacas, S.camadas.pontos && S.camadas.complemento);
  }

  // ---------------------------------------------------------------- barra e botões do modo projeto
  const barra = document.createElement('div');
  barra.id = 'barraProjeto'; barra.className = 'barra-vistoria barra-projeto'; barra.hidden = true;
  $('#barraVistoria').after(barra);
  const acoes = document.createElement('nav');
  acoes.className = 'acoes acoes-projeto'; acoes.hidden = true; acoes.setAttribute('aria-label', 'Ações do projeto');
  acoes.innerHTML = `<button class="btn-acao principal" type="button" data-pj-a="novo">Novo ponto</button>
    <button class="btn-acao" type="button" data-pj-a="lista">Lista</button>
    <button class="btn-acao" type="button" data-pj-a="resumo">Resumo</button>
    <button class="btn-acao sec" type="button" data-pj-a="exportar">Exportar</button>
    <button class="btn-acao sec" type="button" data-pj-a="camadas">Camadas</button>
    <button class="btn-acao sec" type="button" data-pj-a="ajustes">Ajustes e proposta</button>`;
  document.querySelector('.acoes').after(acoes);
  acoes.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pj-a]'); if (!b) return;
    ({ novo: telaNovo, lista: telaLista, resumo: telaResumo, exportar: telaExportar, camadas: telaCamadas, ajustes: telaAjustes })[b.dataset.pjA]();
  });
  function desenharBarra() {
    if (!S.ativo) return;
    const r = J.resumir([...S.pontos.values()], S.cenario);
    const chips = P.CENARIOS.length > 1 ? P.CENARIOS.map((c) => `<button type="button" class="chip-v ${S.cenario === c.id ? 'ativo' : ''}" data-pj-c="${c.id}" aria-pressed="${S.cenario === c.id}">${c.nome}</button>`).join('') : `<span class="chip-v ativo">${P.CENARIOS[0].nome}</span>`;
    barra.innerHTML = `<span class="rot-barra">Projeto</span>${chips}
      <button type="button" class="chip-v ${S.camadas.complemento ? 'ativo comp' : ''}" data-pj-c="complemento" aria-pressed="${!!S.camadas.complemento}">+ Complemento</button>
      <span class="pj-info">${J.textoResumo(r, S.camadas.complemento)}</span><button type="button" class="chip-v sair" data-pj-c="sair">Sair do projeto</button>`;
  }
  barra.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-pj-c]'); if (!b) return;
    if (b.dataset.pjC === 'sair') return sair();
    if (b.dataset.pjC === 'complemento') {
      S.camadas.complemento = !S.camadas.complemento;
      await kv.set('projetoCamadas', S.camadas);
      redesenhar(); aplicar();
      return toast(S.camadas.complemento ? 'Enxuto + Complemento' : 'Só o Enxuto');
    }
    S.cenario = b.dataset.pjC;
    await kv.set('projetoCenario', S.cenario);
    if (S.sel && !doCenario(S.pontos.get(S.sel) || {})) { S.sel = null; fecharFolha(); }
    redesenhar();
    toast(`Cenário ${P.CENARIOS.find((c) => c.id === S.cenario).nome}`);
  });

  // ---------------------------------------------------------------- entrar e sair
  async function entrar() {
    S.ativo = true; E.projetoAtivo = true;
    await kv.set('projetoAtivo', true);
    S.cenario = await kv.get('projetoCenario');
    if (!P.CENARIOS.some((c) => c.id === S.cenario)) S.cenario = P.CENARIO_PADRAO;
    const cam = await kv.get('projetoCamadas'); if (cam) Object.assign(S.camadas, cam);
    fecharFolha();
    aplicarCamadas();
    desenharRuas();
    $('#barraVistoria').hidden = true; barra.hidden = false;
    document.querySelector('.acoes:not(.acoes-projeto)').hidden = true; acoes.hidden = false;
    document.body.classList.add('modo-projeto'); ocultarFeirantes();
    if (!S.config) S.config = configPadrao();
    const temPontos = [...S.pontos.values()].some((p) => p.kind === 'ponto' && !p.apagado);
    if (!temPontos) {
      toast('Gerando a proposta automática…');
      await gerar({ primeira: true });
    } else if (Date.now() - Date.parse((await ultimoPull()) || 0) < 15 * 60000) {
      // só com dados recentes do sistema, para não passar por cima de ajuste feito em outro aparelho;
      // atualiza só os pontos automáticos não editados (vistoria nova, ajuste do motor)
      await gerar();
    }
    aplicar();
    redesenhar();
    map.fitBounds(L.latLngBounds(E.encaixe), { padding: [10, 10] });
  }
  async function sair() {
    S.ativo = false; E.projetoAtivo = false; S.sel = null;
    await kv.set('projetoAtivo', false);
    aplicar();
    for (const x of marc.values()) { x.m.remove(); x.cones.forEach((c) => c.remove()); x.orig?.remove(); }
    marc.clear();
    barra.hidden = true; $('#barraVistoria').hidden = false;
    acoes.hidden = true; document.querySelector('.acoes:not(.acoes-projeto)').hidden = false;
    document.body.classList.remove('modo-projeto'); ocultarFeirantes();
    sairModo();
    fecharFolha();
    aplicarCamadas();
    toast('De volta à vistoria.');
  }

  // ---------------------------------------------------------------- salvar e sincronizar
  async function salvar(p, editado = false) {
    if (editado && p.kind === 'ponto') p.editado = true;
    p.atualizadoEm = agoraISO();
    S.pontos.set(p.id, p);
    if (p.kind === 'config') S.config = p;
    await db.salvar(p);
    if (p.kind === 'ponto') desenharPonto(p);
    agendarCobertura();
    desenharBarra();
    agendarSync(1200);
  }
  // compara sem depender da ordem das chaves (o banco reordena) nem da data
  const ordenado = (v) => (Array.isArray(v) ? v.map(ordenado) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, ordenado(v[k])])) : v);
  const semData = ({ atualizadoEm, apagado, ...r }) => r;
  const igual = (a, b) => JSON.stringify(ordenado(semData(a))) === JSON.stringify(ordenado(semData(b)));
  async function gerar({ primeira = false } = {}) {
    const M = motor();
    const { cams, feirantes } = dadosVistoria();
    const novos = J.gerarProposta(M, { cams, feirantes, config: S.config, alturas: ctx.alturas });
    // Antes da primeira sincronização, a proposta gerada aqui não pode passar por
    // cima do que já está no sistema: vai com data antiga (a do sistema vence).
    const quando = primeira && !(await ultimoPull()) ? '2001-01-01T00:00:00.000Z' : agoraISO();
    const ids = new Set();
    const salvarLista = [];
    let mantidos = 0;
    for (const n of novos) {
      ids.add(n.id);
      const atual = S.pontos.get(n.id);
      if (atual && !atual.apagado && (atual.editado || !atual.auto)) { mantidos++; continue; }
      if (atual && !atual.apagado && igual(atual, n)) continue; // nada mudou: não gera sincronização à toa
      const p = { ...n, atualizadoEm: quando, apagado: false };
      S.pontos.set(p.id, p); salvarLista.push(p);
    }
    for (const p of S.pontos.values()) {
      if (p.kind === 'ponto' && p.auto && !p.editado && !p.apagado && !ids.has(p.id)) {
        const t = { id: p.id, kind: 'ponto', auto: true, apagado: true, atualizadoEm: quando };
        S.pontos.set(p.id, t); salvarLista.push(t);
      }
    }
    if (!S.pontos.has(CONFIG_ID)) { const c = { ...S.config, atualizadoEm: quando }; S.pontos.set(CONFIG_ID, c); salvarLista.push(c); }
    await db.salvarVarios(salvarLista);
    agendarSync(500);
    redesenhar();
    return { total: novos.length, mantidos };
  }

  // ---------------------------------------------------------------- ficha do ponto
  function selecionar(id) {
    const ant = S.sel; S.sel = id;
    if (ant && S.pontos.has(ant)) desenharPonto(S.pontos.get(ant));
    if (id && S.pontos.has(id)) desenharPonto(S.pontos.get(id));
  }
  function abrirFicha(id) { const p = S.pontos.get(id); if (!p) return; selecionar(id); renderFicha(p); }
  const atual = () => S.pontos.get(S.sel);
  const opcsPj = (campo, itens, valor, multi = false) => `<div class="opcs">${itens.map(([id, nome]) => `<button class="opc" type="button" data-acao="pj-campo" data-campo="${campo}" data-valor="${esc(id)}" aria-pressed="${multi ? (valor || []).includes(id) : String(valor ?? '') === String(id)}">${esc(nome)}</button>`).join('')}</div>`;
  function renderFicha(p, manter = false) {
    const rol = manter ? conteudo.scrollTop : 0;
    const t = P.tipoPJ(p.tipo);
    const M = motor();
    const dome = (p.abertura || 0) >= 360;
    const rumos = M.RUMOS8.map((b, i) => [b, ['N', 'NE', 'L', 'SE', 'S', 'SO', 'O', 'NO'][i]]);
    const lentes = dome ? '<p class="sub">Dome 360°: vê em volta, sem direção.</p>' : (p.direcoes || []).map((d, i) => `<div class="pj-lente"><div class="pj-lente-cab"><b>Lente ${i + 1}: ${esc(J.textoRumo(d))}</b>
        <button class="opc pj-mini" type="button" data-acao="pj-girar" data-i="${i}" data-d="-5" aria-label="Girar 5 graus para a esquerda">−5°</button><button class="opc pj-mini" type="button" data-acao="pj-girar" data-i="${i}" data-d="5" aria-label="Girar 5 graus para a direita">+5°</button>
        ${(p.direcoes || []).length > 1 ? `<button class="opc pj-mini" type="button" data-acao="pj-tirar-lente" data-i="${i}">Tirar</button>` : ''}</div>
        <div class="opcs pj-rumos">${rumos.map(([b, n]) => `<button class="opc" type="button" data-acao="pj-rumo" data-i="${i}" data-b="${b.toFixed(1)}" aria-pressed="${Math.abs(((d - b + 540) % 360) - 180) < 3}">${n}</button>`).join('')}</div></div>`).join('');
    const origem = p.origemId ? E.pontos.get(p.origemId) : null;
    abrirFolha(`${cabeca(`<span class="pj-tit-ico pj-pino ${t.forma}" style="--c:${t.cor}"><span class="pj-f">${t.icone}</span></span> ${esc(p.codigo)}`, `${esc(t.nome)}${p.fase ? ` · fase ${p.fase}` : ''}${p.auto ? (p.editado ? ' · proposta editada' : ' · proposta automática') : ' · criado à mão'}`)}
      ${origem ? `<p class="aviso-juntar">Câmera da vistoria <b>${esc(origem.codigo || '')}</b>${origem.local ? ` (${esc(origem.local)})` : ''}${p.origemPlano ? '. A linha tracejada no mapa liga a posição antiga à nova.' : '.'}</p>` : ''}
      <div class="campo"><label for="pjCodigo">Código</label><input class="txt" id="pjCodigo" data-pj="codigo" value="${esc(p.codigo)}" autocapitalize="characters"></div>
      <div class="campo"><label for="pjTipo">Tipo</label><select class="txt" id="pjTipo" data-pj="tipo">${P.TIPOS_PJ.map((x) => `<option value="${x.id}" ${x.id === p.tipo ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></div>
      <div class="campo"><label for="pjAcao">Ação</label><textarea class="txt pj-curto" id="pjAcao" data-pj="acao">${esc(p.acao || '')}</textarea></div>
      <div class="campo"><label for="pjLocal">Local (rua, quadra, portão ou estacionamento)</label><input class="txt" id="pjLocal" data-pj="local" value="${esc(p.local || '')}">
        <p class="dica">${p.localManual ? 'Editado à mão. <button type="button" class="opc pj-mini" data-acao="pj-local-auto">Voltar ao automático</button>' : 'Atualiza sozinho ao arrastar o ponto.'}</p></div>
      <div class="campo"><span class="rot">Direção</span>${lentes}
        <div class="btns dois">${dome ? '<button class="btn" type="button" data-acao="pj-dome" data-v="0">Usar direção (não é dome)</button>' : `<button class="btn" type="button" data-acao="pj-mais-lente">+ lente</button><button class="btn" type="button" data-acao="pj-dome" data-v="1">É dome 360°</button>`}</div></div>
      <div class="linha2">
        <div class="campo"><label for="pjAlc">Alcance (m)</label><div class="passo"><button type="button" data-acao="pj-passo" data-c="alcance" data-d="-5" aria-label="Diminuir alcance">−</button><input class="txt" id="pjAlc" inputmode="numeric" data-pj="alcance" value="${p.alcance ?? ''}"><button type="button" data-acao="pj-passo" data-c="alcance" data-d="5" aria-label="Aumentar alcance">+</button></div></div>
        <div class="campo"><label for="pjAb">Abertura (°)</label><div class="passo"><button type="button" data-acao="pj-passo" data-c="abertura" data-d="-10" aria-label="Diminuir abertura" ${dome ? 'disabled' : ''}>−</button><input class="txt" id="pjAb" inputmode="numeric" data-pj="abertura" value="${p.abertura ?? ''}" ${dome ? 'disabled' : ''}><button type="button" data-acao="pj-passo" data-c="abertura" data-d="10" aria-label="Aumentar abertura" ${dome ? 'disabled' : ''}>+</button></div></div>
      </div>
      <div class="campo"><label for="pjAlt">Altura sugerida</label><input class="txt" id="pjAlt" data-pj="altura" value="${esc(p.altura || '')}" placeholder="ex.: 2,5–3 m"></div>
      <div class="campo"><label for="pjLente">Lente sugerida</label><input class="txt" id="pjLente" data-pj="lente" value="${esc(p.lente || '')}" placeholder="ex.: IP 4 MP, 6–8 mm"></div>
      <div class="campo"><span class="rot">Fase</span>${opcsPj('fase', [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['', 'Sem ação']], p.fase ?? '')}
        <p class="dica">${p.fase ? esc(P.FASES[p.fase - 1].nome) : 'Fica como está.'}</p></div>
      <div class="campo"><span class="rot">IA</span>${opcsPj('ia', [['sim', 'Sim'], ['não', 'Não']], p.ia)}</div>
      <div class="campo"><span class="rot">Entra no cenário</span>${opcsPj('cenarios', P.CENARIOS.map((c) => [c.id, c.nome]), p.cenarios, true)}</div>
      <div class="campo"><label for="pjObs">Observação</label><textarea class="txt" id="pjObs" data-pj="obs">${esc(p.obs || '')}</textarea></div>
      <div class="btns">
        <button class="btn principal" type="button" data-acao="fechar">Pronto</button>
        <button class="btn" type="button" data-acao="pj-centralizar">Mostrar no mapa (dá para arrastar o ponto)</button>
        <button class="btn perigo" type="button" data-acao="pj-excluir">Excluir este ponto do projeto</button>
      </div>`, { cheia: true, aoFechar: () => selecionar(null) });
    conteudo.scrollTop = rol;
  }
  const rerender = () => { const p = atual(); if (p && !folha.hidden) renderFicha(p, true); };
  acoesFolha['pj-campo'] = async (b) => {
    const p = atual(); if (!p) return;
    const c = b.dataset.campo, v = b.dataset.valor;
    if (c === 'cenarios') {
      const l = new Set(p.cenarios || []); if (l.has(v)) l.delete(v); else l.add(v);
      if (!l.size) { toast('O ponto precisa estar em pelo menos um cenário.'); return; }
      p.cenarios = P.CENARIOS.map((x) => x.id).filter((x) => l.has(x));
    } else if (c === 'fase') p.fase = v ? Number(v) : null;
    else p[c] = v;
    await salvar(p, true);
    if (!doCenario(p)) { toast(`Este ponto não aparece no cenário ${P.CENARIOS.find((x) => x.id === S.cenario).nome}.`); }
    rerender();
  };
  conteudo.addEventListener('input', (e) => {
    const el = e.target.closest('[data-pj]'); const p = atual();
    if (!el || !p || !S.ativo) return;
    const c = el.dataset.pj;
    if (c === 'tipo') { p.tipo = el.value; const t = P.tipoPJ(p.tipo); if (t.fase && !p.fase) p.fase = t.fase; salvar(p, true).then(rerender); return; }
    if (c === 'alcance' || c === 'abertura') { const n = parseInt(el.value, 10); if (!Number.isFinite(n)) return; p[c] = c === 'alcance' ? Math.max(2, Math.min(200, n)) : Math.max(10, Math.min(359, n)); }
    else if (c === 'codigo') p.codigo = el.value.trim().toUpperCase();
    else if (c === 'local') { p.local = el.value; p.localManual = true; }
    else p[c] = el.value;
    clearTimeout(p._t); p._t = setTimeout(() => { delete p._t; salvar(p, true); }, 400);
  });
  acoesFolha['pj-local-auto'] = async () => { const p = atual(); p.localManual = false; p.local = motor().localDe(...P.px(p.plano)); await salvar(p, true); rerender(); };
  acoesFolha['pj-rumo'] = async (b) => { const p = atual(); p.direcoes[Number(b.dataset.i)] = Number(b.dataset.b); await salvar(p, true); rerender(); };
  acoesFolha['pj-girar'] = async (b) => { const p = atual(); const i = Number(b.dataset.i); p.direcoes[i] = (p.direcoes[i] + Number(b.dataset.d) + 360) % 360; await salvar(p, true); rerender(); };
  acoesFolha['pj-mais-lente'] = async () => { const p = atual(); const ult = (p.direcoes || []).at(-1); p.direcoes = [...(p.direcoes || []), ult == null ? motor().RUMO.norte : (ult + 180) % 360]; await salvar(p, true); rerender(); };
  acoesFolha['pj-tirar-lente'] = async (b) => { const p = atual(); p.direcoes.splice(Number(b.dataset.i), 1); await salvar(p, true); rerender(); };
  acoesFolha['pj-dome'] = async (b) => { const p = atual(); if (b.dataset.v === '1') { p.abertura = 360; p.direcoes = []; } else { p.abertura = 60; p.direcoes = [motor().RUMO.norte]; } await salvar(p, true); rerender(); };
  acoesFolha['pj-passo'] = async (b) => { const p = atual(); const c = b.dataset.c; const n = (Number(p[c]) || (c === 'alcance' ? 25 : 60)) + Number(b.dataset.d); p[c] = c === 'alcance' ? Math.max(2, Math.min(200, n)) : Math.max(10, Math.min(359, n)); await salvar(p, true); rerender(); };
  acoesFolha['pj-centralizar'] = () => { const p = atual(); folha.hidden = true; map.setView(llDe(p.plano), Math.max(map.getZoom(), 19)); toast('Arraste o ponto para mudar de lugar. Toque nele para voltar à ficha.', 4500); };
  acoesFolha['pj-excluir'] = async () => {
    const p = atual(); if (!p || !confirm(`Excluir ${p.codigo} do projeto? A vistoria não muda.`)) return;
    const t = { id: p.id, kind: 'ponto', auto: p.auto, editado: true, apagado: true };
    S.sel = null;
    await salvar(t);
    const x = marc.get(p.id); if (x) { x.m.remove(); x.cones.forEach((c) => c.remove()); x.orig?.remove(); marc.delete(p.id); }
    fecharFolha();
    toast('Excluído do projeto. "Refazer proposta" não o traz de volta.');
  };

  // ---------------------------------------------------------------- novo ponto
  const PREFIXO = { existente_ok: 'EX', reposicionar: 'RP', substituir: 'SB', recuperar: 'RC', feirante_aproveitar: 'FEI', feirante_avaliar: 'FA', nova_corredor: 'CR', nova_dome: 'DM', nova_portao: 'NP', nova_placa: 'LPR', nova_estacionamento: 'EST' };
  function telaNovo() {
    abrirFolha(`${cabeca('Novo ponto do projeto', 'Escolha o tipo e toque no mapa')}
      <div class="menu-lista">${P.TIPOS_PJ.map((t) => `<button class="btn pj-tipo-btn" type="button" data-acao="pj-novo" data-t="${t.id}"><span class="pj-pino ${t.forma}" style="--c:${t.cor}"><span class="pj-f">${t.icone}</span></span>${esc(t.nome)}</button>`).join('')}</div>`, { cheia: true });
  }
  acoesFolha['pj-novo'] = (b) => {
    S.novoTipo = b.dataset.t; S.modo = 'pj-marcar';
    fecharFolha();
    const bar = $('#modoMapa');
    bar.innerHTML = `<span>Toque no lugar do novo ponto (${esc(P.tipoPJ(S.novoTipo).curto)})</span><button type="button" id="pjCancelarModo">Cancelar</button>`;
    bar.hidden = false;
    $('#pjCancelarModo').onclick = sairModo;
    map.getContainer().classList.add('marcando');
  };
  function sairModo() { if (S.modo !== 'pj-marcar') return; S.modo = null; $('#modoMapa').hidden = true; map.getContainer().classList.remove('marcando'); }
  map.on('click', async (e) => {
    if (!S.ativo || S.modo !== 'pj-marcar') return;
    const tipo = S.novoTipo; sairModo();
    const M = motor();
    const plano = llParaPlano([e.latlng.lat, e.latlng.lng]);
    const eq = { nova_corredor: P.EQUIP.corredor, nova_dome: P.EQUIP.dome, nova_portao: P.EQUIP.entrada, nova_placa: P.EQUIP.placa, nova_estacionamento: P.EQUIP.est, substituir: P.EQUIP.saida, feirante_aproveitar: P.EQUIP.feirante, feirante_avaliar: P.EQUIP.feirante }[tipo] || { alcance: 25, abertura: 70, altura: '', lente: '' };
    const pre = PREFIXO[tipo];
    const usados = new Set([...S.pontos.values()].map((p) => p.codigo));
    let n = 1; while (usados.has(`${pre}-M${String(n).padStart(2, '0')}`)) n++;
    const p = {
      id: `pj-m-${novoId()}`.slice(0, 64), kind: 'ponto', auto: false, editado: true, tipo, codigo: `${pre}-M${String(n).padStart(2, '0')}`,
      plano, local: M.localDe(...P.px(plano)), cenarios: [S.cenario],
      direcoes: tipo === 'nova_dome' ? [] : tipo === 'nova_corredor' ? [M.RUMO.norte, M.RUMO.sul] : [M.RUMO.norte],
      abertura: eq.abertura, alcance: eq.alcance, altura: eq.altura || '', lente: eq.lente || '', fase: P.tipoPJ(tipo).fase, ia: tipo.startsWith('feirante') ? 'não' : 'sim',
      acao: '', obs: '', criadoEm: agoraISO(),
    };
    await salvar(p);
    abrirFicha(p.id);
  });

  // ---------------------------------------------------------------- lista
  const filtros = { tipo: '', fase: '', busca: '' };
  function telaLista() {
    abrirFolha(`${cabeca('Pontos do projeto', `Cenário ${P.CENARIOS.find((c) => c.id === S.cenario).nome}`)}
      <input class="txt" type="search" placeholder="Buscar código, local ou ação" data-pj-filtro="busca" value="${esc(filtros.busca)}">
      <div class="filtros">
        <select class="txt" data-pj-filtro="tipo" aria-label="Tipo"><option value="">Tipo: todos</option>${P.TIPOS_PJ.map((t) => `<option value="${t.id}" ${filtros.tipo === t.id ? 'selected' : ''}>${esc(t.nome)}</option>`).join('')}</select>
        <select class="txt" data-pj-filtro="fase" aria-label="Fase"><option value="">Fase: todas</option>${P.FASES.map((f) => `<option value="${f.n}" ${String(filtros.fase) === String(f.n) ? 'selected' : ''}>Fase ${f.n}</option>`).join('')}<option value="0" ${filtros.fase === '0' ? 'selected' : ''}>Sem ação</option></select>
      </div><div data-pj-lista></div>`, { cheia: true });
    desenharLista();
  }
  function desenharLista() {
    const alvo = conteudo.querySelector('[data-pj-lista]'); if (!alvo) return;
    const b = filtros.busca.trim().toLowerCase();
    const itens = lista().filter((p) => (!filtros.tipo || p.tipo === filtros.tipo) && (!filtros.fase || (filtros.fase === '0' ? !p.fase : String(p.fase) === filtros.fase)) && (!b || `${p.codigo} ${p.local} ${p.acao} ${p.obs}`.toLowerCase().includes(b)))
      .sort((x, y) => (x.fase || 9) - (y.fase || 9) || x.codigo.localeCompare(y.codigo, 'pt-BR', { numeric: true }));
    const max = 300;
    alvo.innerHTML = `<p class="sub" style="margin-top:12px">${itens.length} ${itens.length === 1 ? 'ponto' : 'pontos'}${itens.length > max ? ` (mostrando ${max}; use os filtros)` : ''}</p>${itens.slice(0, max).map((p) => {
      const t = P.tipoPJ(p.tipo);
      return `<button class="item" type="button" data-acao="pj-ir" data-id="${esc(p.id)}"><span class="pj-pino ${t.forma} pj-lista-ico" style="--c:${t.cor}"><span class="pj-f">${t.icone}</span></span><span class="txt"><b>${esc(p.codigo)}</b><span>${esc(t.curto)}${p.fase ? ` · fase ${p.fase}` : ''} · ${esc(p.local || '')}</span></span></button>`;
    }).join('') || '<p class="vazio">Nada encontrado.</p>'}`;
  }
  conteudo.addEventListener('input', (e) => { const el = e.target.closest('[data-pj-filtro]'); if (!el) return; filtros[el.dataset.pjFiltro] = el.value; desenharLista(); });
  acoesFolha['pj-ir'] = (b) => { const p = S.pontos.get(b.dataset.id); if (!p) return; map.setView(llDe(p.plano), Math.max(map.getZoom(), 19)); abrirFicha(p.id); };

  // ---------------------------------------------------------------- resumo
  function tabelaResumo() {
    const rs = Object.fromEntries(P.CENARIOS.map((c) => [c.id, J.resumir([...S.pontos.values()], c.id)]));
    const cobs = Object.fromEntries(P.CENARIOS.map((c) => [c.id, J.cobertura(motor(), [...S.pontos.values()], c.id, S.config)]));
    const linha = (nome, f, cls = '') => `<tr class="${cls}"><td>${nome}</td>${P.CENARIOS.map((c) => `<td>${f(rs[c.id], c.id)}</td>`).join('')}</tr>`;
    const tipo = (id) => linha(`<span class="pj-pino ${P.tipoPJ(id).forma} pj-lista-ico pj-mini-ico" style="--c:${P.tipoPJ(id).cor}"><span class="pj-f">${P.tipoPJ(id).icone}</span></span> ${esc(P.tipoPJ(id).nome)}`, (r) => r.porTipo[id]);
    return `<div style="overflow-x:auto"><table class="tabela pj-tabela"><tr><th></th>${P.CENARIOS.map((c) => `<th>${c.nome}</th>`).join('')}</tr>
      ${['reposicionar', 'substituir', 'recuperar', 'feirante_avaliar', 'feirante_aproveitar', 'existente_ok'].map(tipo).join('')}
      <tr><td colspan="3" class="pj-sep">Câmeras novas por tipo</td></tr>
      ${['nova_corredor', 'nova_dome', 'nova_portao', 'nova_placa', 'nova_estacionamento'].map(tipo).join('')}
      ${linha('Total de câmeras novas', (r) => r.novas, 'total')}
      ${linha('Novas + substituídas (equipamentos a comprar)', (r) => r.camerasNovasEquip, 'total')}
      ${linha('Corredores cobertos (estimativa)', (r, c) => `${Math.round(cobs[c].pctCorredores)}%`)}
      ${linha('Praças e estacionamentos cobertos', (r, c) => `${Math.round(cobs[c].pctAreas)}%`)}
      <tr><td colspan="3" class="pj-sep">Pontos por fase</td></tr>
      ${P.FASES.map((f) => linha(`Fase ${f.n} · ${esc(f.nome)}`, (r) => r.porFase[f.n] || 0)).join('')}
      ${linha('Sem ação (existente OK)', (r) => r.porFase[''] || 0)}
      </table></div>`;
  }
  function telaResumo() {
    abrirFolha(`${cabeca('Resumo do projeto', 'Os dois cenários lado a lado')}
      <p class="pj-aviso">${esc(P.AVISO)}</p>
      ${tabelaResumo()}
      ${P.CENARIOS.map((c) => `<p class="nota"><b>${c.nome}:</b> ${esc(c.desc)}</p>`).join('')}
      <p class="nota">A cobertura é uma estimativa: cada câmera vê um cone pela direção e pelo alcance, e os boxes bloqueiam a visão entre uma rua e outra. Câmera de feirante "a avaliar" ainda não conta.</p>
      <div class="btns"><button class="btn" type="button" data-acao="pj-ajustes">Ajustes e proposta automática</button></div>`, { cheia: true });
  }
  acoesFolha['pj-ajustes'] = () => telaAjustes();

  // ---------------------------------------------------------------- ajustes e refazer
  function telaAjustes() {
    const c = S.config || configPadrao();
    abrirFolha(`${cabeca('Ajustes e proposta automática')}
      <h3>Portões com passagem de veículos</h3>
      <p class="sub">Nestes portões entra uma câmera de leitura de placa. Proposta inicial: 09, 10 e 11. Confirme com a administração.</p>
      <div class="opcs grade6">${P.DENTRO_PORTAO && Object.keys(P.DENTRO_PORTAO).map((n) => `<button class="opc" type="button" data-acao="pj-veiculo" data-n="${n}" aria-pressed="${(c.veiculos || []).includes(n)}">${n}</button>`).join('')}</div>
      <h3>Áreas de estacionamento da Fundac</h3>
      <p class="sub">Proposta: as duas áreas abaixo. Desligue a que não for da Fundac.</p>
      ${P.ESTACIONAMENTOS.map((e) => `<label class="chave">${esc(e.nome)}<input type="checkbox" data-pj-estac="${e.id}" ${c.estac?.[e.id] !== false ? 'checked' : ''}></label>`).join('')}
      <h3>Proposta automática</h3>
      <p>Refaz os pontos automáticos com os dados atuais da vistoria e estes ajustes. O que você editou, criou à mão ou excluiu fica como está.</p>
      <div class="btns"><button class="btn principal" type="button" data-acao="pj-refazer">Refazer proposta automática</button></div>
      <p class="nota">Ruas: 36 (Rua 01 a 36, de oeste para leste) mais o Corredor das lojas. Transversais: 14 vãos que cruzam as colunas de boxes (T1 a T14) mais o corredor norte (T0). Linhas tiradas da planta: confirme no mapa (camada "Ruas e transversais").</p>`, { cheia: true });
  }
  acoesFolha['pj-veiculo'] = async (b) => {
    const c = S.config; const n = b.dataset.n;
    c.veiculos = (c.veiculos || []).includes(n) ? c.veiculos.filter((x) => x !== n) : [...(c.veiculos || []), n].sort();
    await salvar(c); b.setAttribute('aria-pressed', String(c.veiculos.includes(n)));
    toast('Toque em "Refazer proposta automática" para aplicar.');
  };
  conteudo.addEventListener('change', async (e) => {
    const el = e.target.closest('[data-pj-estac]'); if (!el) return;
    S.config.estac = { ...(S.config.estac || {}), [el.dataset.pjEstac]: el.checked };
    await salvar(S.config);
    toast('Toque em "Refazer proposta automática" para aplicar.');
  });
  acoesFolha['pj-refazer'] = async (b) => {
    if (!confirm('Refazer a proposta automática? Pontos editados, criados à mão ou excluídos por você ficam como estão.')) return;
    b.disabled = true; b.textContent = 'Calculando…';
    const r = await gerar();
    fecharFolha();
    toast(`Proposta refeita: ${r.total} pontos${r.mantidos ? `, ${r.mantidos} editados mantidos` : ''}.`);
  };

  // ---------------------------------------------------------------- camadas
  function telaCamadas() {
    const ch = (k, rot) => `<label class="chave">${rot}<input type="checkbox" data-pj-camada="${k}" ${S.camadas[k] ? 'checked' : ''}></label>`;
    abrirFolha(`${cabeca('Camadas do projeto')}
      ${ch('pontos', 'Pontos do projeto')}${ch('complemento', 'Complemento: avenidas (feirante ou nova)')}${ch('recuperadas', 'Câmeras paradas recuperadas (entram no mapa de visão)')}${ch('feirantes', 'Esquinas para avaliar câmera de feirante')}${ch('cones', 'Cobertura estimada (cone de cada câmera)')}${ch('cegos', 'Trechos da malha sem cobertura (vermelho)')}${ch('ruas', 'Ruas e transversais')}
      <h3>Legenda</h3>${legendaHTML()}
      <p class="sub" style="margin-top:10px">Linha tracejada: da posição antiga para a nova (reposicionar e substituir). Ruas em azul, transversais em amarelo (contínuas: corredores que precisam de cobertura própria).</p>`);
  }
  conteudo.addEventListener('change', async (e) => {
    const el = e.target.closest('[data-pj-camada]'); if (!el) return;
    S.camadas[el.dataset.pjCamada] = el.checked;
    await kv.set('projetoCamadas', S.camadas);
    aplicar();
    if (el.dataset.pjCamada === 'cegos') atualizarCobertura();
    if (el.dataset.pjCamada === 'feirantes' || el.dataset.pjCamada === 'complemento') redesenhar();
  });
  const legendaHTML = () => `<div class="pj-legenda">${P.TIPOS_PJ.map((t) => `<span><span class="pj-pino ${t.forma} pj-lista-ico pj-mini-ico" style="--c:${t.cor}"><span class="pj-f">${t.icone}</span></span>${esc(t.nome)}</span>`).join('')}<span><i class="pj-cego"></i>Sem cobertura</span>${S.camadas.complemento ? PL.legendaPlacas(PL.gerarPlacas(lista())).map((t, i) => `<span class="pj-leg-placa">${i < 2 ? PL.svgPlaca(i === 0 ? 18 : 12) : ''}${esc(t)}</span>`).join('') : ''}</div>`;

  // ---------------------------------------------------------------- exportar
  function telaExportar() {
    const nome = P.CENARIOS.find((c) => c.id === S.cenario).nome;
    abrirFolha(`${cabeca('Exportar para o instalador', `Cenário ${nome}`)}
      <p class="pj-aviso">${esc(P.AVISO)}</p>
      <div class="menu-lista">
        <button class="btn principal" type="button" data-acao="pj-exp" data-t="plano1">PDF para a instalação · Plano 1 – Base</button>
        <button class="btn principal" type="button" data-acao="pj-exp" data-t="plano2">PDF para a instalação · Plano 2 – Completo</button>
        <button class="btn" type="button" data-acao="pj-exp" data-t="pdf">PDF com resumo, mapa e todos os pontos</button>
        <button class="btn" type="button" data-acao="pj-exp" data-t="csv">Planilha CSV</button>
        <button class="btn" type="button" data-acao="pj-exp" data-t="png">Imagem do mapa (PNG)</button>
        <button class="btn" type="button" data-acao="pj-exp" data-t="vistoria">Mapa da vistoria com as câmeras novas (PNG)</button>
        <button class="btn" type="button" data-acao="pj-exp" data-t="visao">Mapa de visão: o que as câmeras veem (PNG)</button>
        <p class="nota">Os mapas seguem as camadas ligadas: "+ Complemento" e "Câmeras paradas recuperadas" (em Camadas).</p>
        <button class="btn" type="button" data-acao="pj-exp" data-t="tudo">Baixar os 3 arquivos (PDF, planilha e mapa)</button>
      </div>
      <p class="nota">Para trocar de cenário, use "Mínimo" e "Completo" na barra de cima.</p>`);
  }
  async function estadoExport(cenario) {
    const M = motor();
    const pontos = lista(cenario).map((p) => ({ ...p, _ll: llDe(p.plano), _direcao: J.textoDirecao(p) }));
    return {
      ...(await estadoBase()), cenario, cenarioNome: P.CENARIOS.find((c) => c.id === cenario).nome, cenarioDesc: P.CENARIOS.find((c) => c.id === cenario).desc,
      pontos, resumo: J.resumir([...S.pontos.values()], cenario), cob: J.cobertura(M, [...S.pontos.values()], cenario, S.config),
      ruas: P.RUAS.map((r) => ({ a: llPx([r.x, r.y0]), b: llPx([r.x, r.y1]), larga: r.larga })), transversais: P.TRANSVERSAIS.map((t) => ({ a: llPx([t.x0, t.y]), b: llPx([t.x1, t.y]), exige: t.exige })),
      llPx, mostrarCegos: S.camadas.cegos, mostrarCones: S.camadas.cones, mostrarFeirantes: S.camadas.feirantes, mostrarComplemento: S.camadas.complemento,
    };
  }
  /**
   * Mapa da vistoria com o projeto por cima, "como vai ficar": câmeras dos portões no lugar das
   * antigas (sem marcação de substituir), reposicionadas na direção nova, novas em quadrados.
   * Com `visao`, pinta o mapa de calor do que as câmeras veem (identificação e detecção).
   */
  async function mapaVistoriaComNovas(cenario, { visao = false } = {}) {
    const comp = !!S.camadas.complemento, recup = !!S.camadas.recuperadas;
    const l = lista(cenario).filter((p) => p.tipo !== 'complemento' || comp);
    const r = J.resumir([...S.pontos.values()], cenario);
    const subst = l.filter((p) => p.tipo === 'substituir');
    const novasL = l.filter((p) => P.tipoPJ(p.tipo).grupo === 'nova' || p.tipo === 'complemento');
    const ocultarIds = new Set(subst.map((p) => p.origemId).filter(Boolean));
    const direcaoNova = new Map(l.filter((p) => p.tipo === 'reposicionar' && p.origemId).map((p) => [p.origemId, (p.direcoes || [])[0]]));
    const paradas = l.filter((p) => p.tipo === 'recuperar' && p.origemId).map((p) => p.origemId);
    const cinzaIds = visao && !recup ? new Set(paradas) : null;
    const tipos = P.TIPOS_PJ.filter((t) => novasL.some((p) => p.tipo === t.id));
    const nomeT = (t) => { const n = t.nome.replace('Nova – ', ''); return n[0].toUpperCase() + n.slice(1); };
    const muitos = (tipo) => novasL.filter((q) => q.tipo === tipo).length > 40;
    const novas = [
      ...subst.map((p) => ({ ll: llDe(p.plano), direcoes: p.direcoes || [], abertura: p.abertura, alcance: p.alcance, codigo: p.codigo, cor: '#22c55e', forma: 'circulo', pequeno: visao })),
      ...novasL.map((p) => ({ ll: llDe(p.plano), direcoes: p.direcoes || [], abertura: p.abertura, alcance: p.alcance, codigo: p.codigo, cor: P.tipoPJ(p.tipo).cor, pequeno: visao || muitos(p.tipo) })),
    ];
    const nomeCen = comp ? 'Enxuto + Complemento' : 'Enxuto';
    const base = `Base: ${r.novas} câmeras novas (+${r.porTipo.substituir} nos portões)${comp ? ` · Complemento: ${r.complemento} pontos (feirante ou nova)` : ''}`;
    let vis = null, subtitulo = base;
    if (visao) {
      const M = motor();
      const cams = l.filter((p) => p.tipo !== 'feirante_avaliar' && (p.tipo !== 'recuperar' || recup) && ((p.abertura || 0) >= 360 || (p.direcoes || []).length))
        .map((p) => { const [x, y] = P.px(p.plano); return { x, y, direcoes: p.direcoes || [], abertura: Number(p.abertura) || 60, ...J.alcancesVisao(p) }; });
      const m = J.mapaVisao(M, cams);
      const cv = document.createElement('canvas'); cv.width = m.w; cv.height = m.h;
      const c2 = cv.getContext('2d'); const im = c2.createImageData(m.w, m.h);
      for (let n = 0; n < m.w * m.h; n++) {
        const k = n * 4;
        if (m.id[n]) { im.data[k] = 34; im.data[k + 1] = 220; im.data[k + 2] = 94; im.data[k + 3] = Math.round(255 * Math.min(0.9, 0.5 + 0.16 * (m.id[n] - 1))); }
        else if (m.det[n]) { im.data[k] = 250; im.data[k + 1] = 204; im.data[k + 2] = 21; im.data[k + 3] = Math.round(255 * Math.min(0.75, 0.4 + 0.14 * (m.det[n] - 1))); }
      }
      c2.putImageData(im, 0, 0);
      vis = { img: cv, x0: m.x0, y0: m.y0, passo: m.passo, w: m.w, h: m.h };
      const pct = (v) => `${Math.round(v)}%`;
      subtitulo = `Identificação: ${pct(m.pctId)} da área da feira · Detecção: ${pct(m.pctDet)} · ${base}`;
    }
    // placas só na proposta completa (com complemento) e nunca no mapa de visão
    const placas = comp && !visao ? PL.gerarPlacas(lista(cenario)) : null;
    return ctx.pngVistoriaComNovas({
      placas: placas && placas.map((pl) => ({ ...pl, ll: llDe(pl.plano) })), legendaPlacas: placas && PL.legendaPlacas(placas),
      novas, visao: vis, ocultarIds, direcaoNova, cinzaIds, semCones: visao, iconesPequenos: visao,
      titulo: `Projeto de cobertura · Feira da Fundac, Caruaru · ${nomeCen}${visao ? ' · Visão' : ''}`,
      subtitulo,
      rotuloExistentes: visao ? 'Visão:' : 'Câmeras:',
      legendaExistentes: visao
        ? [['rgba(34,220,94,0.9)', 'Identificação (reconhece a pessoa)', 'faixa'], ['rgba(250,204,21,0.8)', 'Detecção (vê movimento)', 'faixa'], ['#22c55e', 'Câmera ativa'], ['#6b7280', recup ? 'Paradas recuperadas (ativas)' : 'Parada (desligada)']]
        : [['#22c55e', 'Funcionando (inclui as novas dos portões)'], ['#ff4d4d', 'Parada / sem sinal (a recuperar)'], ['#9ca3af', 'Não sei']],
      legendaNovas: tipos.map((t) => [t.cor, `${nomeT(t)} (${novasL.filter((p) => p.tipo === t.id).length})`]),
      notaLegenda: visao ? `Identificação até ~25 m (lente longa) e ~10 m (lente comum); detecção até ~50 m e ~30 m. Bancas e lonas bloqueiam a visão. ${P.AVISO}` : `Círculos: câmeras como vão ficar · quadrados: novas · ${P.AVISO}`,
      nomeArquivo: `fundac-projeto-${comp ? 'enxuto-complemento' : 'enxuto'}${visao ? '-visao' : ''}`,
    });
  }
  async function exportar(t, cenario) {
    if (t === 'vistoria') return mapaVistoriaComNovas(cenario);
    if (t === 'visao') return mapaVistoriaComNovas(cenario, { visao: true });
    if (t === 'plano1' || t === 'plano2') return exportarPlanoPDF({ base: await ctx.estadoPlano(), pontos: lista(cenario), completo: t === 'plano2', motor: motor() });
    const est = await estadoExport(cenario);
    if (t === 'csv') return exportarProjetoCSV(est);
    if (t === 'png') return exportarProjetoPNG(est);
    return exportarProjetoPDF(est);
  }
  acoesFolha['pj-exp'] = async (b) => {
    const t = b.dataset.t; const antes = b.textContent;
    b.disabled = true; b.textContent = 'Gerando…';
    try {
      if (t === 'tudo') {
        for (const c of P.CENARIOS) for (const x of ['pdf', 'csv', 'png']) { await compartilharOuBaixar(await exportar(x, c.id), false); await new Promise((r) => setTimeout(r, 400)); }
      } else await compartilharOuBaixar(await exportar(t, S.cenario), false);
      toast('Arquivo gerado.');
    } catch (err) { console.error(err); toast('Não foi possível gerar o arquivo.'); }
    b.disabled = false; b.textContent = antes;
  };

  // ---------------------------------------------------------------- dados vindos do aparelho e do sistema
  async function carregar() {
    for (const p of await db.todos()) { S.pontos.set(p.id, p); if (p.id === CONFIG_ID && !p.apagado) S.config = p; }
    if (!S.config) S.config = configPadrao();
    if (await kv.get('projetoAtivo')) await entrar();
  }
  function receber(itens) {
    for (const p of itens) { S.pontos.set(p.id, p); if (p.id === CONFIG_ID) S.config = p; }
    if (!S.ativo) return;
    redesenhar();
    if (S.sel && itens.some((p) => p.id === S.sel) && !folha.hidden && !conteudo.contains(document.activeElement)) rerender();
  }
  const ocultarFeirantes = () => map.getContainer().classList.toggle('pj-feirante-oculto', !!S.ativo && map.getZoom() < 18.5);
  map.on('zoomend', ocultarFeirantes);

  return { entrar, sair, carregar, receber, telaCamadas, get ativo() { return S.ativo; }, S, exportar, gerar };
}
