import { TituloPagina } from '@/components/shopping/Comum';
import { NotaLgpd } from '@/components/shopping/seguranca/Cena';
import { exigirAba } from '@/lib/sessaoServidor';
import { obterModulos } from '@/lib/shopping/modulos';
import { dadosReais } from '@/lib/shopping/estacPagina';
import { Secao } from '@/components/shopping/Comum';
import { ListaPlacas } from '@/components/shopping/estacionamento/Formularios';
import { AlertasPorModo } from '@/components/shopping/seguranca/ListaModo';
import { placasTela } from '@/lib/shopping/estacPagina';
import { listarAlertas } from '@/lib/shopping/segurancaDb';
import { serializarAlertas } from '@/lib/shopping/serializar';

export default async function Pagina() {
  const eu = await exigirAba('est-seguranca');
  const [cfg, placas, alertas] = await Promise.all([obterModulos(eu.empresaId), placasTela(eu.empresaId, 'alerta'), listarAlertas(eu.empresaId, { dias: 7, tipos: ['placa_lista', 'placa_clonada', 'veiculo_circulando', 'pessoa_entre_carros', 'veiculo_fechamento'] })]);
  void dadosReais;
  return (
    <div>
      <TituloPagina titulo="Estacionamento · Segurança" descricao="Lista de alerta de placas, possível placa clonada (mesma placa com cor ou modelo diferentes do histórico), veículo circulando sem estacionar, pessoa rondando carros e veículo após o fechamento. Todos os alertas também entram na Central e seguem as regras de aviso." />
      <AlertasPorModo reais={await serializarAlertas(eu.empresaId, alertas)} autoridades={cfg.autoridades} grupos={['estacionamento']} vazioReal="Nenhum alerta do estacionamento nos últimos 7 dias." />
      <Secao titulo="Lista de alerta de placas" descricao="Placas cadastradas pelo shopping. Quando uma delas é lida em qualquer câmera, a Segurança recebe o alerta na hora, com foto, câmera e horário." className="mt-8">
        <ListaPlacas lista="alerta" placas={placas} />
      </Secao>
      <NotaLgpd className="mt-6" />
    </div>
  );
}
