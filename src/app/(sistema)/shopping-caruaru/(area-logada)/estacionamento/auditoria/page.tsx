import { TituloPagina } from '@/components/shopping/Comum';
import { NotaLgpd } from '@/components/shopping/seguranca/Cena';
import { exigirAba } from '@/lib/sessaoServidor';
import { obterModulos } from '@/lib/shopping/modulos';
import { dadosReais } from '@/lib/shopping/estacPagina';
import { Secao, Tabela } from '@/components/shopping/Comum';
import { AuditoriaSim } from '@/components/shopping/estacionamento/Estac';
import { ImportarTickets } from '@/components/shopping/estacionamento/Formularios';
import { resumoTickets } from '@/lib/shopping/segurancaDb';
import { horaBR } from '@/lib/shopping/serializar';

export default async function Pagina() {
  const eu = await exigirAba('est-auditoria');
  const [real, lotes] = await Promise.all([dadosReais(eu.empresaId), resumoTickets(eu.empresaId)]);
  void obterModulos;
  return (
    <div>
      <TituloPagina titulo="Estacionamento · Auditoria de receita" descricao="Compara os veículos que as câmeras viram entrar com os tickets e pagamentos registrados. Mostra a diferença por dia e por cabine e a lista de saídas sem pagamento, com imagem." />
      <AuditoriaSim />
      <Secao titulo="Tickets importados (modo Real)" descricao={`Leituras de placa gravadas: ${real.leituras}. A comparação real aparece quando houver tickets e leituras do mesmo dia.`} className="mt-8">
        <ImportarTickets />
        {lotes.length > 0 && (
          <div className="mt-4">
            <Tabela cabecalho={['Lote', 'Linhas', 'Pagos', 'Valor pago', 'Importado']} alinharDireita={[1, 2, 3]} linhas={lotes.map((l) => [l.lote, String(l.linhas), String(l.pagos), `R$ ${Number(l.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, `${horaBR(l.importado_em, true)} · ${l.importado_por ?? ''}`])} />
          </div>
        )}
      </Secao>
      <NotaLgpd className="mt-6" />
    </div>
  );
}
