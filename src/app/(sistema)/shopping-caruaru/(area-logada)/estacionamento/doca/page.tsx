import { TituloPagina } from '@/components/shopping/Comum';
import { NotaLgpd } from '@/components/shopping/seguranca/Cena';
import { exigirAba } from '@/lib/sessaoServidor';
import { obterModulos } from '@/lib/shopping/modulos';
import { dadosReais } from '@/lib/shopping/estacPagina';
import { Doca } from '@/components/shopping/estacionamento/Estac';
import { AlertasPorModo } from '@/components/shopping/seguranca/ListaModo';
import { placasTela } from '@/lib/shopping/estacPagina';
import { listarAlertas } from '@/lib/shopping/segurancaDb';
import { serializarAlertas } from '@/lib/shopping/serializar';

export default async function Pagina() {
  const eu = await exigirAba('est-doca');
  const [cfg, real, liberados, alertas] = await Promise.all([obterModulos(eu.empresaId), dadosReais(eu.empresaId), placasTela(eu.empresaId, 'liberado'), listarAlertas(eu.empresaId, { dias: 7, tipos: ['doca_nao_cadastrado', 'doca_permanencia', 'doca_fora_horario'] })]);
  const fornecedores = liberados.filter((p) => p.categoria === 'fornecedor').map((p) => ({ placa: p.placa, nome: p.nome }));
  return (
    <div>
      <TituloPagina titulo="Carga e descarga" descricao={`Tempo de cada veículo na doca, fila de espera e histórico por fornecedor. Doca aberta das ${cfg.estac.docaAbre} às ${cfg.estac.docaFecha}. Fornecedores são cadastrados em Experiência do cliente · Acesso por placa (categoria Fornecedor).`} />
      <Doca real={real} setores={cfg.estac.setores} docaMaxMin={cfg.estac.limites.docaMaxMin} fornecedores={fornecedores} />
      <h2 className="mb-3 mt-8 text-lg font-bold text-on-surface">Alertas da doca</h2>
      <AlertasPorModo reais={await serializarAlertas(eu.empresaId, alertas)} autoridades={cfg.autoridades} grupos={['doca']} vazioReal="Nenhum alerta da doca nos últimos 7 dias." />
      <NotaLgpd className="mt-6" />
    </div>
  );
}
