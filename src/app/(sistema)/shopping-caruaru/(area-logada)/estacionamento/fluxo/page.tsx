import { TituloPagina } from '@/components/shopping/Comum';
import { NotaLgpd } from '@/components/shopping/seguranca/Cena';
import { exigirAba } from '@/lib/sessaoServidor';
import { obterModulos } from '@/lib/shopping/modulos';
import { dadosReais } from '@/lib/shopping/estacPagina';
import { Fluxo } from '@/components/shopping/estacionamento/Estac';

export default async function Pagina() {
  const eu = await exigirAba('est-fluxo');
  const [cfg, real] = await Promise.all([obterModulos(eu.empresaId), dadosReais(eu.empresaId)]);
  return (
    <div>
      <TituloPagina titulo="Estacionamento · Entradas e saídas" descricao="Veículos que entraram e saíram por hora, pico do dia, comparação com outros dias e a relação entre pessoas e veículos." />
      <Fluxo real={real} setores={cfg.estac.setores} />
      <NotaLgpd className="mt-6" />
    </div>
  );
}
