import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: {
    // AVIF primeiro: mesma nitidez com arquivos bem menores que JPEG/WebP.
    formats: ['image/avif', 'image/webp'],
    // 85 para as fotos grandes do site; 75 continua sendo o padrão.
    qualities: [75, 85],
  },
  // O painel do Shopping Caruaru fica todo em /shopping-caruaru (login
  // incluso). Os endereços antigos continuam funcionando e levam para lá.
  // Apresentação oculta da proposta da Fundac (arquivos estáticos em
  // public/proposta/fundac, com service worker para funcionar offline).
  // /fundac-apresentacao é a mesma apresentação sem valores (public/fundac-apresentacao).
  async rewrites() {
    return { beforeFiles: [
      { source: '/proposta/fundac', destination: '/proposta/fundac/index.html' },
      { source: '/fundac-apresentacao', destination: '/fundac-apresentacao/index.html' },
    ], afterFiles: [], fallback: [] };
  },
  async headers() {
    const oculta = { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' };
    return [
      { source: '/proposta/fundac', headers: [oculta, { key: 'Cache-Control', value: 'no-cache' }] },
      { source: '/proposta/fundac/:caminho*', headers: [oculta] },
      { source: '/fundac-apresentacao', headers: [oculta, { key: 'Cache-Control', value: 'no-cache' }] },
      { source: '/fundac-apresentacao/:caminho*', headers: [oculta] },
      // Landing de campanha e painel de leads: fora dos buscadores.
      { source: '/forms', headers: [oculta] },
      { source: '/proposta/difusora', headers: [oculta] },
      { source: '/proposta/agrestina', headers: [oculta] },
      { source: '/bonanza-proposta', headers: [oculta] },
      { source: '/admin/:caminho*', headers: [oculta] },
      { source: '/proposta/fundac/sw.js', headers: [oculta, { key: 'Service-Worker-Allowed', value: '/proposta/fundac' }, { key: 'Cache-Control', value: 'no-cache' }] },
      { source: '/fundac-apresentacao/sw.js', headers: [oculta, { key: 'Service-Worker-Allowed', value: '/fundac-apresentacao' }, { key: 'Cache-Control', value: 'no-cache' }] },
    ];
  },
  async redirects() {
    return [
      { source: '/shopping', destination: '/shopping-caruaru', permanent: false },
      { source: '/shopping/:caminho*', destination: '/shopping-caruaru/:caminho*', permanent: false },
      { source: '/login', destination: '/shopping-caruaru/login', permanent: false },
      { source: '/trocar-senha', destination: '/shopping-caruaru/trocar-senha', permanent: false },
      { source: '/sem-acesso', destination: '/shopping-caruaru/sem-acesso', permanent: false },
      // Páginas antigas do site (antes eram páginas com permanentRedirect).
      { source: '/empresas', destination: '/solucoes/shoppings-e-varejo', permanent: true },
      { source: '/setor-publico', destination: '/solucoes/setor-publico', permanent: true },
      { source: '/tecnologia', destination: '/', permanent: true },
      // Prévia da identidade nova, que agora vale no site todo.
      { source: '/previa-identidade', destination: '/', permanent: false },
      { source: '/solucoes/estacionamentos', destination: '/', permanent: true },
    ];
  },
};

export default nextConfig;
