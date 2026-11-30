import { TituloPagina } from '@/components/shopping/Comum';
import { LogoAIP } from '@/components/shopping/Logo';
import { BotaoImprimir } from '@/components/shopping/estacionamento/Imprimir';
import { exigirAba } from '@/lib/sessaoServidor';
import { obterConfiguracoes } from '@/lib/shopping/configuracoes';

// Modelos de placas de aviso (A4 em pé) no estilo AIP, para imprimir.
function Placa({ titulo, subtitulo, linhas, logo, icone }: { titulo: string; subtitulo: string; linhas: string[]; logo: string; icone: 'camera' | 'placa' }) {
  return (
    <section className="placa-aviso mx-auto flex aspect-[210/297] w-full max-w-[560px] flex-col justify-between rounded-md bg-[#0b1220] p-10 text-white print:max-w-none print:rounded-none" style={{ breakAfter: 'page' }}>
      <div className="flex items-center justify-between">
        <LogoAIP className="h-9 text-white" />
        <img src={logo} alt="" className="h-14 w-14 rounded-md bg-white object-contain p-1" />
      </div>
      <div>
        <div className="mb-8 flex h-28 w-28 items-center justify-center rounded-full bg-[#5FD3FF]">
          {icone === 'camera' ? (
            <svg viewBox="0 0 24 24" className="h-16 w-16" fill="none" stroke="#0b1220" strokeWidth="1.8"><path d="M3 8h11v9H3z" /><path d="m14 11 6-3v9l-6-3" /><circle cx="8.5" cy="12.5" r="2" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" className="h-16 w-16" fill="none" stroke="#0b1220" strokeWidth="1.8"><rect x="2" y="7" width="20" height="10" rx="1.5" /><path d="M2 9.5h20" /><path d="M6 14h3M11 14h2M15 14h3" /></svg>
          )}
        </div>
        <h2 className="text-4xl font-bold leading-tight">{titulo}</h2>
        <p className="mt-3 text-xl text-[#5FD3FF]">{subtitulo}</p>
        <ul className="mt-8 flex flex-col gap-2 text-base text-white/85">
          {linhas.map((l) => <li key={l}>{l}</li>)}
        </ul>
      </div>
      <p className="text-xs text-white/60">Monitoramento para segurança e gestão do shopping, conforme a LGPD (Lei 13.709/2018). Dúvidas e pedidos do titular: administração do shopping.</p>
    </section>
  );
}

export default async function PlacasAvisoPage() {
  const eu = await exigirAba('configuracoes');
  const cfg = await obterConfiguracoes(eu.empresaId);
  const logo = cfg.logo ?? '/caruaru-simbolo.png';
  return (
    <div>
      <div className="print:hidden">
        <TituloPagina titulo="Placas de aviso" descricao="Modelos para imprimir em A4 (ou ampliar em gráfica): entrada do shopping e entrada do estacionamento.">
          <BotaoImprimir />
        </TituloPagina>
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 print:block">
        <Placa logo={logo} icone="camera" titulo="Ambiente monitorado com inteligência artificial" subtitulo={cfg.nome} linhas={['Câmeras com análise automática para a sua segurança.', 'Não identificamos visitantes pelo nome.', 'Imagens guardadas pelo prazo mínimo necessário.']} />
        <Placa logo={logo} icone="placa" titulo="Leitura de placas" subtitulo={`Estacionamento · ${cfg.nome}`} linhas={['As câmeras leem a placa na entrada e na saída.', 'Usadas para segurança, controle de vagas e do estacionamento.', 'Placas apagadas após o prazo de retenção.']} />
      </div>
    </div>
  );
}
