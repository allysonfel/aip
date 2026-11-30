import { TituloPagina } from '@/components/shopping/Comum';
import { NotaLgpd } from '@/components/shopping/seguranca/Cena';
import { exigirAba } from '@/lib/sessaoServidor';
import { obterModulos } from '@/lib/shopping/modulos';
import { dadosReais } from '@/lib/shopping/estacPagina';
import { ConfigEstac } from '@/components/shopping/estacionamento/Formularios';
import { chavePlacaConfigurada } from '@/lib/shopping/placasServidor';

export default async function Pagina() {
  const eu = await exigirAba('est-config');
  const cfg = await obterModulos(eu.empresaId);
  void dadosReais;
  return (
    <div>
      <TituloPagina titulo="Estacionamento · Configurações" descricao="Câmeras de entrada, saída, setor de vagas e doca; desenho de vagas, setores e linhas sobre a imagem de cada câmera; limites dos alertas e retenção." />
      {!chavePlacaConfigurada() && <p className="mb-4 rounded-sm bg-warning-container px-3 py-2 text-sm text-on-warning-container">A chave secreta para codificar as placas (AIP_CHAVE_PLACA) não está configurada no servidor.</p>}
      <ConfigEstac setores={cfg.estac.setores} cameras={cfg.estac.cameras} limites={cfg.estac.limites} docaAbre={cfg.estac.docaAbre} docaFecha={cfg.estac.docaFecha} />
      <NotaLgpd className="mt-6" />
    </div>
  );
}
