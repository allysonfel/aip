import { exigirUsuario } from '@/lib/auth';
import { Menu, MenuMovel } from '@/components/Menu';
import { alertasNaoLidos } from '@/lib/dados';
import { estadoIA } from '@/lib/ia';
import { ControleIA } from '@/components/ControleIA';

export const dynamic = 'force-dynamic';

export default async function PainelLayout({ children }: { children: React.ReactNode }) {
  const u = await exigirUsuario();
  const [alertas, ia] = await Promise.all([alertasNaoLidos(), estadoIA()]);
  return (
    <div className="min-h-screen bg-surface-dim">
      <Menu nome={u.nome} alertas={alertas} />
      <MenuMovel nome={u.nome} alertas={alertas} />
      <main className="pb-24 lg:pl-64 print:pl-0">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8 lg:py-8">
          <ControleIA estado={ia} admin={u.perfil === 'admin'} />
          {children}
        </div>
      </main>
    </div>
  );
}
