import type { Metadata } from 'next';
import { Shell } from '@/components/fundac/Shell';
import './central.css';

// Central de monitoramento da Feira da Sulanca (FUNDAC). Primeira versão: só estrutura e
// navegação, com dados de exemplo (src/lib/fundac/dados.ts). Página oculta: fora do índice e do sitemap.
export const metadata: Metadata = {
  title: 'Central de monitoramento · Feira da Sulanca',
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  icons: { icon: '/aip-a.png' },
};

export default function FundacLayout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}
