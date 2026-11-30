import { TituloPagina } from '@/components/shopping/Comum';
import { NotaLgpd } from '@/components/shopping/seguranca/Cena';
import { EditorCerca } from '@/components/shopping/seguranca/Cerca';
import { AlertasPorModo } from '@/components/shopping/seguranca/ListaModo';
import { exigirAba } from '@/lib/sessaoServidor';
import { obterModulos } from '@/lib/shopping/modulos';
import { listarAlertas } from '@/lib/shopping/segurancaDb';
import { serializarAlertas } from '@/lib/shopping/serializar';

export default async function CercaPage() {
  const eu = await exigirAba('seg-cerca');
  const [cfg, alertas] = await Promise.all([obterModulos(eu.empresaId), listarAlertas(eu.empresaId, { dias: 7, tipos: ['cerca_pessoa', 'cerca_cruzamento', 'cerca_veiculo', 'doca_fora_horario', 'veiculo_fechamento'] })]);
  return (
    <div>
      <TituloPagina
        titulo="Cerca digital"
        descricao="Quando o shopping fecha, a cerca vigia o perímetro, os acessos, as saídas de emergência, a doca e o estacionamento. Fora do horário de cada área: alerta de pessoa ou veículo dentro da cerca, de cruzamento do perímetro ou de um acesso, e de veículo não cadastrado. Equipes de limpeza, segurança e manutenção cadastradas não geram alerta no horário delas."
      />
      <EditorCerca areas={cfg.cerca} excecoes={cfg.excecoes} />
      <h2 className="mb-3 mt-8 text-lg font-bold text-on-surface">Eventos da cerca</h2>
      <AlertasPorModo reais={await serializarAlertas(eu.empresaId, alertas)} autoridades={cfg.autoridades} grupos={['cerca', 'doca', 'estacionamento']} vazioReal="Nenhum evento da cerca nos últimos 7 dias." />
      <NotaLgpd className="mt-6" />
    </div>
  );
}
