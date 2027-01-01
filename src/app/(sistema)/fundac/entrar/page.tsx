import { LogoAIP } from '@/components/shopping/Logo';
import { destinoFundac } from '@/lib/fundac/acesso';
import { Formulario } from './Formulario';

// Entrada da central (conta real ou de demonstração; cada uma entra no seu modo). A barra lateral não aparece aqui (ver Shell).
export default async function EntrarFundac({ searchParams }: { searchParams: Promise<{ volta?: string }> }) {
  const { volta } = await searchParams;
  return (
    <main className="fx-entrar">
      <div className="fx-entrar-caixa">
        <div className="fx-entrar-logos">
          <LogoAIP className="aip" />
          <span className="sep" />
          {/* eslint-disable-next-line @next/next/no-img-element -- logo do cliente (PNG pronto) */}
          <img src="/fundac/logo-fundac.png" alt="Feira da Sulanca · FUNDAC" />
        </div>
        <h1>Central de monitoramento</h1>
        <p className="sub">Feira da Sulanca · FUNDAC</p>
        <Formulario volta={destinoFundac(volta)} />
        <p className="nota">Conta cadastrada: modo Real. Conta de demonstração: dados de exemplo.</p>
      </div>
    </main>
  );
}
