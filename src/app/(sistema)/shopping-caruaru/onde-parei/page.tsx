import type { Metadata } from 'next';
import { OndeParei } from '@/components/shopping/estacionamento/Publico';
import { dadosPublicos } from '@/lib/shopping/publico';
import '../(area-logada)/tema.css';

export const metadata: Metadata = { title: 'Onde parei meu carro? | Caruaru Shopping', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function OndePareiPage() {
  const d = await dadosPublicos();
  if (!d || !d.cfg.estac.ondepareiAtivo) return <main className="flex min-h-screen items-center justify-center p-6 text-center text-lg">Serviço indisponível no momento.</main>;
  // Nenhuma placa vai para o navegador: no modo real a busca é feita no servidor, uma placa por vez.
  return <OndeParei setores={d.cfg.estac.setores} temReal={d.veiculos.length > 0} />;
}
