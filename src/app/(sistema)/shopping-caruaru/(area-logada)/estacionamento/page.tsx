import { TituloPagina } from '@/components/shopping/Comum';
import { NotaLgpd } from '@/components/shopping/seguranca/Cena';
import { exigirAba } from '@/lib/sessaoServidor';
import { obterModulos } from '@/lib/shopping/modulos';
import { dadosReais } from '@/lib/shopping/estacPagina';
import { Ocupacao } from '@/components/shopping/estacionamento/Estac';

export default async function EstacOcupacaoPage() {
  const eu = await exigirAba('est-ocupacao');
  const [cfg, real] = await Promise.all([obterModulos(eu.empresaId), dadosReais(eu.empresaId)]);
  return (
    <div>
      <TituloPagina titulo="Estacionamento · Ocupação" descricao="Vagas livres e ocupadas agora, por piso e por setor, contadas pelas câmeras do estacionamento." />
      <p className="-mt-4 mb-6 text-sm">
        <a href="/shopping-caruaru/painel-entrada" target="_blank" rel="noreferrer" className="font-medium text-primary hover:underline">Abrir o painel da entrada (monitor)</a>
      </p>
      <Ocupacao real={real} setores={cfg.estac.setores} especiais={cfg.estac.vagasEspeciais} />
      <NotaLgpd className="mt-6" />
    </div>
  );
}
