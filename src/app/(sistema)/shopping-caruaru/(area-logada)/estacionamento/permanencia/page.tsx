import { TituloPagina } from '@/components/shopping/Comum';
import { NotaLgpd } from '@/components/shopping/seguranca/Cena';
import { exigirAba } from '@/lib/sessaoServidor';
import { obterModulos } from '@/lib/shopping/modulos';
import { dadosReais } from '@/lib/shopping/estacPagina';
import { Permanencia } from '@/components/shopping/estacionamento/Estac';
import { recorrenciaDb } from '@/lib/shopping/estacionamentoDb';
import { chavePlacaConfigurada } from '@/lib/shopping/placasServidor';

export default async function Pagina() {
  const eu = await exigirAba('est-permanencia');
  const [cfg, real, semana, mes] = await Promise.all([obterModulos(eu.empresaId), dadosReais(eu.empresaId), recorrenciaDb(eu.empresaId, 7), recorrenciaDb(eu.empresaId, 30)]);
  return (
    <div>
      <TituloPagina titulo="Estacionamento · Permanência e recorrência" descricao="Quanto tempo os veículos ficam e quantos clientes voltam na semana e no mês. Usa a placa codificada, nunca a placa aberta." />
      <Permanencia real={real} setores={cfg.estac.setores} recReal={{ semana, mes }} chaveOk={chavePlacaConfigurada()} />
      <NotaLgpd className="mt-6" />
    </div>
  );
}
