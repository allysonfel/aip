import { TituloPagina } from '@/components/shopping/Comum';
import { NotaLgpd } from '@/components/shopping/seguranca/Cena';
import { exigirAba } from '@/lib/sessaoServidor';
import { obterModulos } from '@/lib/shopping/modulos';
import { dadosReais } from '@/lib/shopping/estacPagina';
import { Veiculos } from '@/components/shopping/estacionamento/Estac';

export default async function Pagina() {
  const eu = await exigirAba('est-veiculos');
  const [cfg, real] = await Promise.all([obterModulos(eu.empresaId), dadosReais(eu.empresaId)]);
  return (
    <div>
      <TituloPagina titulo="Estacionamento · Veículos" descricao="Tipo, cor, marca e modelo estimados dos veículos de hoje." />
      <Veiculos real={real} setores={cfg.estac.setores} />
      <NotaLgpd className="mt-6" />
    </div>
  );
}
