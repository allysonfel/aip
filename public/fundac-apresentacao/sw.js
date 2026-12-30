// Service worker da apresentação da Fundac (versão sem valores): guarda tudo no primeiro acesso para funcionar sem internet.
const VERSAO = 'aipfa-67d610406e';
const LISTA = [
 "/fundac-apresentacao",
 "/fundac-apresentacao/app.css?v=67d610406e",
 "/fundac-apresentacao/app.js?v=67d610406e",
 "/fundac-apresentacao/img/aip-logo.webp",
 "/fundac-apresentacao/img/camera-ia-lente-limpa.webp",
 "/fundac-apresentacao/img/central-24h.webp",
 "/fundac-apresentacao/img/logo-fundac.webp",
 "/fundac-apresentacao/img/totem-frente.webp",
 "/fundac-apresentacao/mapas/antes4.webp",
 "/fundac-apresentacao/mapas/antes6.webp",
 "/fundac-apresentacao/mapas/depois6.webp",
 "/fundac-apresentacao/mapas/fundo9.webp",
 "/fundac-apresentacao/mapas/hoje-sem.webp",
 "/fundac-apresentacao/mapas/hoje.webp",
 "/fundac-apresentacao/mapas/instalar-base.webp",
 "/fundac-apresentacao/mapas/perimetro.webp",
 "/fundac-apresentacao/mapas/totens.webp",
 "/fundac-apresentacao/prints/painel-alertas.webp",
 "/fundac-apresentacao/prints/painel-busca.webp",
 "/fundac-apresentacao/prints/painel-mapa.webp"
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(LISTA)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('aipfa-') && k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname === '/fundac-apresentacao' || u.pathname === '/fundac-apresentacao/') {
    // página: tenta a rede (para pegar atualizações) e cai no cache sem internet
    e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(VERSAO).then((k) => k.put('/fundac-apresentacao', c)); } return r; })
      .catch(() => caches.match('/fundac-apresentacao')));
    return;
  }
  if (!u.pathname.startsWith('/fundac-apresentacao/')) return;
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
