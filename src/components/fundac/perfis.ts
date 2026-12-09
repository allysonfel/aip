// Perfis de acesso da central (demonstração: o perfil é escolhido no rodapé da barra lateral).
// Quando houver login de verdade, o perfil vem da sessão e o servidor também bloqueia as rotas.

export type PerfilId = 'operador' | 'admin' | 'gestor';
export type ItemId =
  | 'mapa'
  | 'indicadores'
  | 'alertas'
  | 'busca'
  | 'rastreio'
  | 'cameras'
  | 'listas'
  | 'veiculos'
  | 'movimento'
  | 'boletim'
  | 'feirantes'
  | 'ocorrencias'
  | 'usuarios';

export const PERFIS: { id: PerfilId; nome: string; usuario: string; itens: ItemId[] }[] = [
  {
    id: 'operador',
    nome: 'Operador da central',
    usuario: 'Operador 01',
    itens: ['mapa', 'indicadores', 'alertas', 'busca', 'cameras', 'veiculos', 'movimento', 'feirantes', 'ocorrencias'],
  },
  {
    id: 'admin',
    nome: 'Admin',
    usuario: 'Administrador AIP',
    itens: ['mapa', 'indicadores', 'alertas', 'busca', 'rastreio', 'cameras', 'listas', 'veiculos', 'movimento', 'boletim', 'feirantes', 'ocorrencias', 'usuarios'],
  },
  {
    id: 'gestor',
    nome: 'Gestor FUNDAC',
    usuario: 'Gestão FUNDAC',
    itens: ['mapa', 'indicadores', 'movimento', 'boletim', 'ocorrencias'],
  },
];

export const perfilDe = (id: PerfilId) => PERFIS.find((p) => p.id === id) ?? PERFIS[0];
export const pode = (id: PerfilId, item: ItemId) => perfilDe(id).itens.includes(item);
