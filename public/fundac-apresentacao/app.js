(() => {
  'use strict';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const slides = [...document.querySelectorAll('.pg')];
  const N = slides.length;
  const MM = 96 / 25.4, SW = 384 * MM, SH = 216 * MM;
  const $ = (s, r = document) => r.querySelector(s);

  // ---------- escala do palco 16:9
  const escala = () => document.documentElement.style.setProperty('--k', Math.min(innerWidth / SW, innerHeight / SH));
  addEventListener('resize', escala); escala();

  // ---------- marcação das animações de entrada
  const TXT = '.kicker, h1, h2, .grande, .apptit, .selo-opc, .capa .logos, .lema';
  const SEL = [TXT, '.etapa, .eseta, .faixa-hoje, .faixa-hoje > div, .cartao, .impacto, .ben, .tl-no, .tf, .tl5 li, .pp, .mapa, .legenda, .notebook, .celular, figure, .ref, .ad-frase, .perimetro, .cartao.ia li, .tl-canais li, .comp-ctrl, table.inv thead tr, table.inv tbody tr, .total-inv, .tv, .pa, .capa .area > div:last-child, .capa .area > div > p, .capa img[style]'].join(',');
  slides.forEach((pg) => {
    let t = 0.1;
    const els = [...pg.querySelectorAll(SEL)];
    let total = null;
    els.forEach((el) => {
      if (el.classList.contains('total-inv')) { total = el; return; }
      const linha = el.tagName === 'TR';
      el.dataset.e = el.matches(TXT) ? 'sobe' : linha ? 'linha' : 'pop';
      el.style.setProperty('--d', Math.min(t, 2.4).toFixed(2) + 's');
      t += linha ? 0.035 : el.matches('.cartao.ia li, .pp, .tl-canais li, .tl5 li, .pa, .tv') ? 0.06 : 0.08;
    });
    if (total) { total.dataset.e = 'total'; total.style.setProperty('--d', Math.min(t + 0.15, 2.8).toFixed(2) + 's'); }
  });

  // ---------- contadores
  const NUM = /(\d{1,3}(?:\.\d{3})+|\d+)(,\d+)?/;
  const contadores = [];
  slides.forEach((pg, i) => pg.querySelectorAll('.num:not([data-nc]), .faixa-hoje b, .impacto b2, .tv b, .cartao p > b[style*="17pt"]').forEach((el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let no; while ((no = w.nextNode()) && !NUM.test(no.nodeValue));
    if (!no) return;
    const m = no.nodeValue.match(NUM);
    const dec = m[2] ? m[2].length - 1 : 0, agrupa = m[1].includes('.');
    const valor = parseFloat(m[1].replace(/\./g, '') + (m[2] ? '.' + m[2].slice(1) : ''));
    const antes = no.nodeValue.slice(0, m.index), depois = no.nodeValue.slice(m.index + m[0].length);
    const fmt = (v) => antes + v.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: agrupa }) + depois;
    const host = el.closest('[data-e]');
    contadores.push({ pg: i, no, valor, fmt, final: no.nodeValue, atraso: host ? parseFloat(host.style.getPropertyValue('--d')) || 0 : 0 });
  }));
  let rafCont = 0;
  function contar(i) {
    cancelAnimationFrame(rafCont);
    const lista = contadores.filter((c) => c.pg === i);
    if (RM) { lista.forEach((c) => (c.no.nodeValue = c.final)); return; }
    lista.forEach((c) => (c.no.nodeValue = c.fmt(0)));
    const t0 = performance.now(), dur = 1100;
    const passo = (agora) => {
      let vivo = false;
      for (const c of lista) {
        const p = Math.min(1, Math.max(0, (agora - t0 - c.atraso * 1000 - 150) / dur));
        if (p < 1) vivo = true;
        c.no.nodeValue = p >= 1 ? c.final : c.fmt(c.valor * (1 - Math.pow(1 - p, 3)));
      }
      if (vivo) rafCont = requestAnimationFrame(passo);
    };
    rafCont = requestAnimationFrame(passo);
  }

  // ---------- interface
  const titulo = (pg, i) => {
    if (i === 0) return 'Capa';
    const h = pg.querySelector('h2');
    if (h) { const c = h.cloneNode(true); c.querySelectorAll('br').forEach((b) => b.replaceWith(' ')); return c.textContent.replace(/\s+/g, ' ').trim(); }
    return (pg.querySelector('.kicker')?.textContent || '').replace(/^\s*\d+\s*·\s*/, '').trim();
  };
  const ui = document.createElement('div');
  ui.innerHTML = `
    <div class="ui progresso"><i></i></div>
    <button class="ui some bt-ui bt-menu" type="button" aria-label="Páginas (M)" title="Páginas (M)"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>
    <div class="ui some botoes"><button class="bt-ui bt-tela" type="button" aria-label="Tela cheia (F)" title="Tela cheia (F)"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button></div>
    <div class="ui some setas"><button class="bt-ui bt-ant" type="button" aria-label="Anterior"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button><button class="bt-ui bt-prox" type="button" aria-label="Próxima"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></button></div>
    <div class="ui contador"><b>01</b> / ${String(N).padStart(2, '0')}</div>
    <div class="ui aviso-off">Apresentação salva: funciona sem internet</div>
    <nav class="menu" aria-label="Páginas"><div class="mt"><img src="img/aip-logo.webp" alt="AIP"><button class="bt-ui bt-fecha" type="button" aria-label="Fechar"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
      <ol>${slides.map((pg, i) => `<li><button type="button" data-ir="${i}"><span>${String(i + 1).padStart(2, '0')}</span>${titulo(pg, i)}</button></li>`).join('')}</ol>
      <div class="dicas"><kbd>←</kbd> <kbd>→</kbd> navegar · <kbd>F</kbd> tela cheia · <kbd>M</kbd> páginas</div></nav>`;
  document.body.append(...ui.children);
  const prog = $('.progresso i'), cont = $('.contador b'), menuBts = [...document.querySelectorAll('.menu [data-ir]')];
  const menu = (abrir) => document.body.classList.toggle('menu-aberto', abrir);
  $('.bt-menu').onclick = () => menu(!document.body.classList.contains('menu-aberto'));
  $('.bt-fecha').onclick = () => menu(false);
  menuBts.forEach((b) => (b.onclick = () => { ir(+b.dataset.ir); menu(false); }));
  const telaCheia = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}));
  $('.bt-tela').onclick = telaCheia;
  $('.bt-ant').onclick = () => ir(atual - 1);
  $('.bt-prox').onclick = () => ir(atual + 1);

  let ocioso;
  const acorda = () => { document.body.classList.remove('ocioso'); clearTimeout(ocioso); ocioso = setTimeout(() => document.body.classList.add('ocioso'), 2600); };
  addEventListener('pointermove', acorda); acorda();

  // ---------- navegação
  let atual = -1, timers = [], saindo = null;
  const limpa = () => { timers.forEach((t) => { clearInterval(t); clearTimeout(t); }); timers = []; cancelAnimationFrame(rafComp); };
  function ir(n, inicial) {
    n = Math.max(0, Math.min(N - 1, n));
    if (n === atual) return;
    limpa();
    if (atual >= 0) {
      const velho = slides[atual];
      velho.classList.remove('ativo', 'on'); velho.classList.add('saindo');
      clearTimeout(saindo); saindo = setTimeout(() => velho.classList.remove('saindo'), 520);
    }
    atual = n;
    const pg = slides[n];
    pg.classList.add('ativo'); void pg.offsetWidth; pg.classList.add('on');
    contar(n);
    prog.style.setProperty('--p', N > 1 ? n / (N - 1) : 1);
    cont.textContent = String(n + 1).padStart(2, '0');
    menuBts.forEach((b, i) => b.classList.toggle('atual', i === n));
    if (!inicial) history.replaceState(null, '', '#' + (n + 1));
    if (pg.querySelector('.tl')) linhaTempo(pg);
    if (pg.querySelector('.comp')) comparar(pg);
    if (pg.querySelector('.vivo')) filaAlertas(pg);
  }

  addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key;
    if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); ir(atual + 1); }
    else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); ir(atual - 1); }
    else if (k === 'Home') ir(0);
    else if (k === 'End') ir(N - 1);
    else if (k === 'f' || k === 'F') telaCheia();
    else if (k === 'm' || k === 'M') menu(!document.body.classList.contains('menu-aberto'));
    else if (k === 'Escape') menu(false);
    else if (/^[1-9]$/.test(k)) ir(+k - 1);
  });

  // clique e swipe
  let toque = null;
  const palco = $('.palco');
  palco.addEventListener('pointerdown', (e) => { toque = e.target.closest('[data-nonav]') ? null : { x: e.clientX, y: e.clientY, t: Date.now() }; });
  palco.addEventListener('pointerup', (e) => {
    if (!toque) return;
    const dx = e.clientX - toque.x, dy = e.clientY - toque.y;
    const t = toque; toque = null;
    if (document.body.classList.contains('menu-aberto')) { menu(false); return; }
    if (Math.abs(dx) > 50 && Math.abs(dy) < Math.abs(dx) * 0.7) { ir(atual + (dx < 0 ? 1 : -1)); return; }
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8 && Date.now() - t.t < 600) ir(atual + (e.clientX < innerWidth * 0.3 ? -1 : 1));
  });

  // ---------- linha do tempo da resposta (acende em sequência e reinicia)
  function linhaTempo(pg) {
    const tl = pg.querySelector('.tl'), nos = [...tl.querySelectorAll('.tl-no')], barra = tl.querySelector('.tl-linha');
    if (RM) { nos.forEach((n) => n.classList.add('aceso')); barra.style.setProperty('--tp', 1); return; }
    tl.classList.add('anima');
    let i = -1;
    const zera = () => { nos.forEach((n) => n.classList.remove('aceso')); barra.style.setProperty('--tp', 0); i = -1; };
    zera();
    const passo = () => {
      i++;
      if (i < nos.length) { nos[i].classList.add('aceso'); barra.style.setProperty('--tp', (i + 0.5) / nos.length); timers.push(setTimeout(passo, i === nos.length - 1 ? 3200 : 1300)); }
      else { zera(); timers.push(setTimeout(passo, 700)); }
    };
    timers.push(setTimeout(passo, 1600));
  }

  // ---------- antes e depois: slider arrastável + modo automático
  let rafComp = 0;
  function comparar(pg) {
    const comp = pg.querySelector('.comp'), bt = pg.querySelector('.bt-auto');
    const pos = (v) => comp.style.setProperty('--pos', v.toFixed(2) + '%');
    let auto = !RM;
    const marca = () => bt.classList.toggle('ligado', auto);
    const ciclo = () => {
      const t0 = performance.now();
      // segura em "hoje" (linha à direita), desliza para "depois", segura, volta
      const fases = [[50, 50, 900], [50, 88, 1600], [88, 88, 1800], [88, 12, 2600], [12, 12, 2400], [12, 50, 1500]];
      const totalCiclo = fases.reduce((a, f) => a + f[2], 0);
      const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
      const quadro = (agora) => {
        if (!auto) return;
        let t = (agora - t0) % totalCiclo;
        for (const [a, b, d] of fases) { if (t <= d) { pos(a + (b - a) * ease(t / d)); break; } t -= d; }
        rafComp = requestAnimationFrame(quadro);
      };
      rafComp = requestAnimationFrame(quadro);
    };
    pos(50); marca(); if (auto) timers.push(setTimeout(ciclo, 1400));
    bt.onclick = (e) => { e.stopPropagation(); auto = !auto; marca(); cancelAnimationFrame(rafComp); if (auto) ciclo(); };
    let arrasta = false;
    const mover = (e) => { const r = comp.getBoundingClientRect(); pos(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100))); };
    comp.onpointerdown = (e) => { arrasta = true; auto = false; marca(); cancelAnimationFrame(rafComp); comp.setPointerCapture(e.pointerId); mover(e); };
    comp.onpointermove = (e) => arrasta && mover(e);
    comp.onpointerup = comp.onpointercancel = () => (arrasta = false);
  }

  // ---------- painel vivo: alertas chegando na fila
  const ALERTAS = [
    ['Briga/correria', 'Quadra C · Transv. 6', 'CAM T06-3', 'CRÍTICO', '#ff3b3b'],
    ['Lista negra Fundac', 'Portão 02', 'CAM P02-E', 'ALTO', '#ff8a3d'],
    ['Fumaça e fogo', 'Quadra D · Rua 33', 'CAM T09-5', 'CRÍTICO', '#ff3b3b'],
    ['Cerca digital', 'ADM · acesso restrito', 'CAM ESC-07', 'ALTO', '#ff8a3d'],
    ['Veículo após fechamento', 'Estacionamento · pista central', 'CAM EN-P2', 'ALTO', '#ff8a3d'],
    ['Aglomeração', 'Quadra B · Transv. 9', 'CAM T09-2', 'ATENÇÃO', '#facc15'],
    ['Câmera offline', 'Quadra A · Rua 01', 'CAM Q01-36', 'ATENÇÃO', '#facc15'],
    ['Pessoa após fechamento', 'Portão 07', 'CAM P07-S', 'CRÍTICO', '#ff3b3b'],
  ];
  function filaAlertas(pg) {
    const fila = pg.querySelector('.vivo .fila');
    let min = 14 * 60 + 40, k = 0;
    const hora = () => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
    const item = (novo) => {
      const [t, l, c, g, cor] = ALERTAS[k++ % ALERTAS.length];
      min += 1 + (k % 3);
      const d = document.createElement('div');
      d.className = 'al' + (novo ? ' novo' : ''); d.style.setProperty('--cor', cor);
      d.innerHTML = `<div class="l1">${t}<span>${hora()}</span></div><div class="l2">${l} · ${c}</div><div class="l3"><b>■ ${g}</b><i>CONFIRMAR</i><em>DESCARTAR</em></div>`;
      fila.prepend(d);
      while (fila.children.length > 9) fila.lastElementChild.remove();
    };
    fila.innerHTML = '';
    for (let i = 0; i < 8; i++) item(false);
    if (!RM) timers.push(setInterval(() => item(true), 3400));
  }

  // ---------- início
  const h = parseInt(location.hash.slice(1), 10);
  ir(Number.isFinite(h) ? h - 1 : 0, true);

  // ---------- offline (service worker, só na versão publicada)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && document.documentElement.dataset.sw) {
    navigator.serviceWorker.register(document.documentElement.dataset.sw, { scope: document.documentElement.dataset.escopo }).then((reg) => {
      const avisa = () => { const a = $('.aviso-off'); a.classList.add('mostra'); setTimeout(() => a.classList.remove('mostra'), 3500); };
      if (!navigator.serviceWorker.controller) {
        const w = reg.installing || reg.waiting;
        if (w) w.addEventListener('statechange', () => w.state === 'activated' && avisa());
      }
    }).catch(() => {});
  }
})();
