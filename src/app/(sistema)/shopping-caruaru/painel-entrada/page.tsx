import type { Metadata } from 'next';
import { PainelEntrada } from '@/components/shopping/estacionamento/Publico';
import { dadosPublicos } from '@/lib/shopping/publico';
import '../(area-logada)/tema.css';

export const metadata: Metadata = { title: 'Vagas livres | Caruaru Shopping', robots: { index: false } };
export const dynamic = 'force-dynamic';

// Monitor na entrada do estacionamento: tela cheia, sem login, só leitura.
export default async function PainelEntradaPage() {
  const d = await dadosPublicos();
  if (!d || !d.cfg.estac.painelEntradaAtivo) return <main className="flex min-h-screen items-center justify-center bg-black text-2xl text-white">Painel desligado.</main>;
  return <PainelEntrada setores={d.cfg.estac.setores} veiculosReais={d.veiculos} />;
}
