// Service worker da apresentação da Fundac: guarda tudo no primeiro acesso para funcionar sem internet.
const VERSAO = 'fundac-6e088889ba';
const LISTA = [
 "/proposta/fundac",
 "/proposta/fundac/app.css?v=6e088889ba",
 "/proposta/fundac/app.js?v=6e088889ba",
 "/proposta/fundac/img/aip-logo.webp",
 "/proposta/fundac/img/camera-ia-lente-limpa.webp",
 "/proposta/fundac/img/central-24h.webp",
 "/proposta/fundac/img/logo-fundac.webp",
 "/proposta/fundac/img/totem-frente.webp",
 "/proposta/fundac/mapas/antes4.webp",
 "/proposta/fundac/mapas/antes6.webp",
 "/proposta/fundac/mapas/depois6.webp",
 "/proposta/fundac/mapas/fundo9.webp",
 "/proposta/fundac/mapas/hoje-sem.webp",
 "/proposta/fundac/mapas/hoje.webp",
 "/proposta/fundac/mapas/instalar-base.webp",
 "/proposta/fundac/mapas/perimetro.webp",
 "/proposta/fundac/mapas/totens.webp",
 "/proposta/fundac/prints/painel-alertas.webp",
 "/proposta/fundac/prints/painel-busca.webp",
 "/proposta/fundac/prints/painel-mapa.webp"
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(LISTA)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('fundac-') && k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname === '/proposta/fundac' || u.pathname === '/proposta/fundac/') {
    // página: tenta a rede (para pegar atualizações) e cai no cache sem internet
    e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(VERSAO).then((k) => k.put('/proposta/fundac', c)); } return r; })
      .catch(() => caches.match('/proposta/fundac')));
    return;
  }
  if (!u.pathname.startsWith('/proposta/fundac/')) return;
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request)));
});
