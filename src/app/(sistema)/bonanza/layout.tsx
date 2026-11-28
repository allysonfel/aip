import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import { MenuLateral, MenuMovel } from '@/components/bonanza/Menu';
import '../shopping-caruaru/(area-logada)/tema.css';

// Protótipo de demonstração para o Bonanza Supermercados: sem login, sem
// banco, dados de exemplo gerados em src/lib/bonanza. Fora do índice.
export const metadata: Metadata = {
  title: 'AIP | Prevenção de Perdas · Bonanza',
  description: 'Protótipo: câmeras, autoatendimento e caixas cruzados para reduzir perdas no Bonanza Supermercados.',
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  icons: { icon: '/aip-a.png' },
};

const fonteTitulo = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-titulo', display: 'swap' });

export default function BonanzaLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`tema-shopping ${fonteTitulo.variable} min-h-screen bg-surface-dim`}>
      <MenuLateral />
      <MenuMovel />
      <main className="pb-24 lg:pl-64 print:pl-0">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8 lg:py-8">{children}</div>
      </main>
    </div>
  );
}
