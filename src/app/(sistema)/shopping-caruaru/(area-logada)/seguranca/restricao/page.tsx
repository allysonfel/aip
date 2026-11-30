import { TituloPagina } from '@/components/shopping/Comum';
import { Restricao } from '@/components/shopping/seguranca/Restricao';
import { exigirAba } from '@/lib/sessaoServidor';
import { obterModulos } from '@/lib/shopping/modulos';
import { listarAlertas, listarRestricao } from '@/lib/shopping/segurancaDb';
import { horaBR, serializarAlertas } from '@/lib/shopping/serializar';

export default async function RestricaoPage() {
  const eu = await exigirAba('seg-restricao');
  const [cfg, lista, alertas] = await Promise.all([obterModulos(eu.empresaId), listarRestricao(eu.empresaId, true), listarAlertas(eu.empresaId, { dias: 30, tipos: ['restricao'] })]);
  return (
    <div>
      <TituloPagina
        titulo="Lista de restrição"
        descricao="Pessoas cadastradas pelo shopping com ocorrência registrada (boletim de ocorrência obrigatório). Quando alguém da lista entra de novo, a Segurança recebe a foto do cadastro e a do momento, lado a lado, com o grau de semelhança, e decide: confirmar ou descartar. Nenhuma ação é automática."
      />
      <p className="mb-6 rounded-sm border border-warning bg-warning-container px-4 py-3 text-sm font-medium text-on-warning-container">Módulo sujeito a validação jurídica e às regras da LGPD.</p>
      <Restricao
        validadePadrao={cfg.limites.restricaoValidadeMeses}
        semelhancaMin={cfg.limites.restricaoSemelhancaMin}
        cadastros={lista.map((r) => ({
          id: r.id,
          codigo: `R-${String(r.id).padStart(4, '0')}`,
          nome: r.nome,
          bo: r.bo,
          motivo: r.motivo,
          foto: r.foto || null,
          data: r.data_ocorrencia,
          validade: r.validade,
          vencido: r.validade < new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10),
          criadoPor: r.criado_por_nome ?? '—',
          criadoEm: horaBR(r.criado_em, true),
          removido: r.removido_em ? `${horaBR(r.removido_em, true)} por ${r.removido_por_nome ?? '—'}: ${r.remocao_motivo ?? ''}` : null,
        }))}
        reconhecimentos={await serializarAlertas(eu.empresaId, alertas)}
        autoridades={cfg.autoridades}
      />
    </div>
  );
}
