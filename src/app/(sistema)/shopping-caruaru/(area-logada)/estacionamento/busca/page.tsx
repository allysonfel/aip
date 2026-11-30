import { TituloPagina } from '@/components/shopping/Comum';
import { NotaLgpd } from '@/components/shopping/seguranca/Cena';
import { exigirAba } from '@/lib/sessaoServidor';
import { obterModulos } from '@/lib/shopping/modulos';
import { dadosReais } from '@/lib/shopping/estacPagina';
import { BuscaVeiculo } from '@/components/shopping/estacionamento/Estac';

export default async function Pagina() {
  const eu = await exigirAba('est-busca');
  const [cfg, real] = await Promise.all([obterModulos(eu.empresaId), dadosReais(eu.empresaId)]);
  return (
    <div>
      <TituloPagina titulo="Busca de veículo" descricao="Encontre um veículo pela placa completa ou parcial, cor, tipo, modelo, câmera e horário. Mostra entrada, saída e as câmeras por onde passou." />
      <BuscaVeiculo real={real} setores={cfg.estac.setores} />
      <NotaLgpd className="mt-6" />
    </div>
  );
}
