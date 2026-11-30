import { redirect } from 'next/navigation';

// Endereço antigo: a tela virou "Busca de pessoas".
export default function CriancaPerdidaPage() {
  redirect('/shopping-caruaru/busca-pessoas');
}
