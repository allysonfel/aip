// Catálogo dos alertas de Segurança e Estacionamento (usado no servidor e na
// tela). Cada tipo tem um grupo, uma prioridade padrão e a aba que o mostra.

import type { AbaId } from './permissoes';

export type GrupoAlerta = 'funcionamento' | 'furto' | 'busca' | 'restricao' | 'cerca' | 'estacionamento' | 'doca';

export type TipoAlerta =
  | 'movimentacao_suspeita'
  | 'permanencia'
  | 'briga'
  | 'correria'
  | 'aglomeracao'
  | 'furto'
  | 'busca_crianca'
  | 'busca_adulto'
  | 'restricao'
  | 'cerca_pessoa'
  | 'cerca_cruzamento'
  | 'cerca_veiculo'
  | 'placa_lista'
  | 'placa_clonada'
  | 'veiculo_circulando'
  | 'pessoa_entre_carros'
  | 'veiculo_fechamento'
  | 'vaga_especial'
  | 'doca_nao_cadastrado'
  | 'doca_permanencia'
  | 'doca_fora_horario';

export type InfoTipo = { nome: string; grupo: GrupoAlerta; prioridade: 1 | 2 | 3; aba: AbaId; explicacao: string };

// prioridade: 1 = máxima, 2 = alta, 3 = normal
export const TIPOS_ALERTA: Record<TipoAlerta, InfoTipo> = {
  movimentacao_suspeita: { nome: 'Movimentação suspeita', grupo: 'funcionamento', prioridade: 2, aba: 'seg-alertas', explicacao: 'Pessoa voltando várias vezes ao mesmo ponto, rondando lojas ou carros.' },
  permanencia: { nome: 'Permanência fora do comum', grupo: 'funcionamento', prioridade: 3, aba: 'seg-alertas', explicacao: 'Pessoa parada acima do limite numa área definida.' },
  briga: { nome: 'Briga', grupo: 'funcionamento', prioridade: 1, aba: 'seg-alertas', explicacao: 'Movimento brusco de luta entre pessoas.' },
  correria: { nome: 'Correria', grupo: 'funcionamento', prioridade: 1, aba: 'seg-alertas', explicacao: 'Várias pessoas correndo ao mesmo tempo.' },
  aglomeracao: { nome: 'Aglomeração', grupo: 'funcionamento', prioridade: 2, aba: 'seg-alertas', explicacao: 'Densidade de pessoas acima do limite numa área.' },
  furto: { nome: 'Aviso de furto (lojista)', grupo: 'furto', prioridade: 1, aba: 'seg-furtos', explicacao: 'Lojista apertou o botão de furto.' },
  busca_crianca: { nome: 'Busca de criança', grupo: 'busca', prioridade: 1, aba: 'busca-pessoas', explicacao: 'Criança perdida: prioridade máxima para todas as equipes.' },
  busca_adulto: { nome: 'Busca de pessoa', grupo: 'busca', prioridade: 2, aba: 'busca-pessoas', explicacao: 'Busca de adulto pela descrição.' },
  restricao: { nome: 'Pessoa da lista de restrição', grupo: 'restricao', prioridade: 1, aba: 'seg-restricao', explicacao: 'Possível pessoa da lista de restrição entrando. A Segurança confirma ou descarta.' },
  cerca_pessoa: { nome: 'Pessoa dentro da cerca', grupo: 'cerca', prioridade: 1, aba: 'seg-cerca', explicacao: 'Pessoa dentro de área fechada, fora do horário.' },
  cerca_cruzamento: { nome: 'Cruzamento de perímetro', grupo: 'cerca', prioridade: 1, aba: 'seg-cerca', explicacao: 'Cruzou o perímetro ou um acesso fora do horário.' },
  cerca_veiculo: { nome: 'Veículo dentro da cerca', grupo: 'cerca', prioridade: 1, aba: 'seg-cerca', explicacao: 'Veículo não cadastrado na doca ou no estacionamento fora do horário.' },
  placa_lista: { nome: 'Placa da lista de alerta', grupo: 'estacionamento', prioridade: 1, aba: 'est-seguranca', explicacao: 'Placa cadastrada pelo shopping foi lida.' },
  placa_clonada: { nome: 'Possível placa clonada', grupo: 'estacionamento', prioridade: 2, aba: 'est-seguranca', explicacao: 'Mesma placa com cor ou modelo diferentes do histórico.' },
  veiculo_circulando: { nome: 'Veículo circulando sem estacionar', grupo: 'estacionamento', prioridade: 2, aba: 'est-seguranca', explicacao: 'Veículo rodando no estacionamento acima do limite.' },
  pessoa_entre_carros: { nome: 'Pessoa rondando carros', grupo: 'estacionamento', prioridade: 2, aba: 'est-seguranca', explicacao: 'Pessoa parada entre carros ou passando por vários veículos.' },
  veiculo_fechamento: { nome: 'Veículo após o fechamento', grupo: 'estacionamento', prioridade: 2, aba: 'est-seguranca', explicacao: 'Veículo no estacionamento depois do horário.' },
  vaga_especial: { nome: 'Vaga especial sem credencial', grupo: 'estacionamento', prioridade: 3, aba: 'est-cliente', explicacao: 'Vaga PCD ou idoso ocupada por veículo sem credencial cadastrada.' },
  doca_nao_cadastrado: { nome: 'Veículo não cadastrado na doca', grupo: 'doca', prioridade: 2, aba: 'est-doca', explicacao: 'Placa que não é de fornecedor cadastrado.' },
  doca_permanencia: { nome: 'Permanência longa na doca', grupo: 'doca', prioridade: 3, aba: 'est-doca', explicacao: 'Veículo na doca acima do limite.' },
  doca_fora_horario: { nome: 'Movimento na doca fora do horário', grupo: 'doca', prioridade: 1, aba: 'est-doca', explicacao: 'Movimento na doca com o shopping fechado.' },
};

export const TIPOS_IDS = Object.keys(TIPOS_ALERTA) as TipoAlerta[];

export const NOME_GRUPO: Record<GrupoAlerta, string> = {
  funcionamento: 'Durante o funcionamento',
  furto: 'Furto (lojista)',
  busca: 'Busca de pessoas',
  restricao: 'Lista de restrição',
  cerca: 'Cerca digital',
  estacionamento: 'Estacionamento',
  doca: 'Carga e descarga',
};

export const NOME_PRIORIDADE: Record<1 | 2 | 3, string> = { 1: 'Máxima', 2: 'Alta', 3: 'Normal' };

export type StatusAlerta = 'novo' | 'em_atendimento' | 'confirmado' | 'descartado' | 'encerrado';
export const NOME_STATUS: Record<StatusAlerta, string> = {
  novo: 'Novo',
  em_atendimento: 'Em atendimento',
  confirmado: 'Confirmado',
  descartado: 'Descartado',
  encerrado: 'Encerrado',
};

export type Canal = 'painel' | 'celular' | 'whatsapp' | 'email' | 'sms';
export const NOME_CANAL: Record<Canal, string> = { painel: 'Painel', celular: 'Notificação no celular', whatsapp: 'WhatsApp', email: 'E-mail', sms: 'SMS' };
/** Canais com envio automático ligado hoje. Os outros ficam preparados. */
export const CANAIS_ATIVOS: Canal[] = ['painel', 'celular'];

export const AVISO_LGPD = 'Monitoramento para segurança e gestão do shopping, conforme a LGPD.';
