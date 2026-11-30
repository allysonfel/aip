// Abas do painel do shopping e permissões por usuário. Usado no servidor
// (bloqueio das páginas e ações) e na tela (sidebar, cadastro de usuários).

export type AbaId =
  | 'visao-geral' | 'cameras' | 'mapa-calor' | 'comparativo' | 'rotas' | 'busca-pessoas' | 'pergunte'
  | 'seg-alertas' | 'seg-furtos' | 'seg-restricao' | 'seg-cerca' | 'seg-avisos'
  | 'est-ocupacao' | 'est-fluxo' | 'est-permanencia' | 'est-veiculos' | 'est-seguranca' | 'est-busca' | 'est-auditoria' | 'est-cliente' | 'est-doca' | 'est-config'
  | 'usuarios' | 'configuracoes';

export type Aba = { id: AbaId; nome: string; rotas: string[]; descricao: string; soAdminGeral?: boolean; seguranca?: boolean; grupo: string };

const S = '/shopping-caruaru';
export const ABAS: Aba[] = [
  { id: 'visao-geral', grupo: 'Fluxo', nome: 'Visão geral', rotas: [S], descricao: 'Números do dia, entradas e corredores mais movimentados' },
  { id: 'mapa-calor', grupo: 'Fluxo', nome: 'Mapa de calor', rotas: [`${S}/mapa-calor`], descricao: 'Onde as pessoas circulam e ficam' },
  { id: 'comparativo', grupo: 'Fluxo', nome: 'Comparativos', rotas: [`${S}/comparativo`], descricao: 'Comparar períodos' },
  { id: 'rotas', grupo: 'Fluxo', nome: 'Rotas e fluxo', rotas: [`${S}/rotas`], descricao: 'Caminhos e fluxos entre áreas' },
  { id: 'pergunte', grupo: 'Fluxo', nome: 'Pergunte à AIP', rotas: [], descricao: 'Chat com perguntas sobre os dados das abas que o usuário vê' },
  { id: 'busca-pessoas', grupo: 'Segurança', nome: 'Busca de pessoas', rotas: [`${S}/busca-pessoas`, `${S}/crianca-perdida`], descricao: 'Procurar criança ou adulto pela descrição ou por foto', seguranca: true },
  { id: 'seg-alertas', grupo: 'Segurança', nome: 'Central de alertas', rotas: [`${S}/seguranca`], descricao: 'Movimentação suspeita, permanência, briga, correria, aglomeração e todos os alertas', seguranca: true },
  { id: 'seg-furtos', grupo: 'Segurança', nome: 'Avisos de furto', rotas: [`${S}/seguranca/furtos`], descricao: 'Avisos enviados pelos lojistas e busca automática', seguranca: true },
  { id: 'seg-restricao', grupo: 'Segurança', nome: 'Lista de restrição', rotas: [`${S}/seguranca/restricao`], descricao: 'Ver e editar a lista de restrição (permissão específica)', seguranca: true },
  { id: 'seg-cerca', grupo: 'Segurança', nome: 'Cerca digital', rotas: [`${S}/seguranca/cerca`], descricao: 'Cerca, horários de fechamento e exceções', seguranca: true },
  { id: 'seg-avisos', grupo: 'Segurança', nome: 'Avisos e autoridades', rotas: [`${S}/seguranca/avisos`], descricao: 'Quem recebe cada alerta, escalonamento e histórico', seguranca: true },
  { id: 'est-ocupacao', grupo: 'Estacionamento', nome: 'Ocupação', rotas: [`${S}/estacionamento`], descricao: 'Vagas livres e ocupadas por piso e setor' },
  { id: 'est-fluxo', grupo: 'Estacionamento', nome: 'Entradas e saídas', rotas: [`${S}/estacionamento/fluxo`], descricao: 'Veículos por hora, pico e pessoas por veículo' },
  { id: 'est-permanencia', grupo: 'Estacionamento', nome: 'Permanência e recorrência', rotas: [`${S}/estacionamento/permanencia`], descricao: 'Tempo de permanência e clientes que voltam' },
  { id: 'est-veiculos', grupo: 'Estacionamento', nome: 'Veículos', rotas: [`${S}/estacionamento/veiculos`], descricao: 'Tipo, cor e marca dos veículos' },
  { id: 'est-seguranca', grupo: 'Estacionamento', nome: 'Segurança do estacionamento', rotas: [`${S}/estacionamento/seguranca`], descricao: 'Lista de placas, placa clonada e alertas', seguranca: true },
  { id: 'est-busca', grupo: 'Estacionamento', nome: 'Busca de veículo', rotas: [`${S}/estacionamento/busca`], descricao: 'Procurar veículo por placa, cor, tipo e horário', seguranca: true },
  { id: 'est-auditoria', grupo: 'Estacionamento', nome: 'Auditoria de receita', rotas: [`${S}/estacionamento/auditoria`], descricao: 'Câmeras x tickets e saídas sem pagamento' },
  { id: 'est-cliente', grupo: 'Estacionamento', nome: 'Experiência do cliente', rotas: [`${S}/estacionamento/cliente`], descricao: 'Onde parei meu carro, acesso por placa e vagas especiais' },
  { id: 'est-doca', grupo: 'Estacionamento', nome: 'Carga e descarga', rotas: [`${S}/estacionamento/doca`], descricao: 'Tempo na doca, fila e fornecedores' },
  { id: 'est-config', grupo: 'Estacionamento', nome: 'Configurações do estacionamento', rotas: [`${S}/estacionamento/configuracoes`], descricao: 'Câmeras, vagas, setores, limites e retenção' },
  { id: 'cameras', grupo: 'Sistema', nome: 'Câmeras', rotas: [`${S}/ao-vivo`, `${S}/cameras`], descricao: 'Câmeras ao vivo e saúde do sistema', seguranca: true },
  { id: 'usuarios', grupo: 'Sistema', nome: 'Usuários', rotas: [`${S}/usuarios`], descricao: 'Cadastro de usuários e permissões', soAdminGeral: true },
  { id: 'configuracoes', grupo: 'Sistema', nome: 'Configurações', rotas: [`${S}/configuracoes`, `${S}/placas-aviso`], descricao: 'Dados do shopping, lojas e lojistas, horários, retenção e limites', soAdminGeral: true },
];

export const ABAS_IDS = ABAS.map((a) => a.id);

/** Perfis prontos: preenchem as abas; o administrador ajusta depois. */
export const PERFIS_MODELO: { id: string; nome: string; abas: AbaId[] }[] = [
  { id: 'seguranca', nome: 'Segurança', abas: ['visao-geral', 'cameras', 'busca-pessoas', 'seg-alertas', 'seg-furtos', 'seg-cerca', 'est-ocupacao', 'est-seguranca', 'est-busca', 'est-doca'] },
  { id: 'coord-seguranca', nome: 'Coordenação de Segurança', abas: ['visao-geral', 'cameras', 'busca-pessoas', 'seg-alertas', 'seg-furtos', 'seg-restricao', 'seg-cerca', 'seg-avisos', 'est-ocupacao', 'est-seguranca', 'est-busca', 'est-doca'] },
  { id: 'estacionamento', nome: 'Operação do estacionamento', abas: ['est-ocupacao', 'est-fluxo', 'est-permanencia', 'est-veiculos', 'est-busca', 'est-auditoria', 'est-cliente', 'est-doca', 'est-config'] },
  { id: 'administracao', nome: 'Administração do Shopping', abas: ['visao-geral', 'mapa-calor', 'comparativo', 'rotas', 'pergunte', 'cameras', 'est-ocupacao', 'est-fluxo', 'est-permanencia', 'est-veiculos', 'est-auditoria'] },
];

export type Permissoes = { adminGeral: boolean; abas: string[] };

export function podeVer(p: Permissoes, aba: AbaId): boolean {
  const a = ABAS.find((x) => x.id === aba);
  if (!a) return false;
  if (a.soAdminGeral) return p.adminGeral;
  return p.adminGeral || p.abas.includes(aba);
}

/** Aba de uma rota do painel (o prefixo mais longo que bate). */
export function abaDaRota(pathname: string): AbaId | undefined {
  let melhor: { id: AbaId; tam: number } | undefined;
  for (const a of ABAS)
    for (const r of a.rotas) {
      const bate = r === '/shopping-caruaru' ? pathname === '/shopping-caruaru' : pathname === r || pathname.startsWith(`${r}/`);
      if (bate && (!melhor || r.length > melhor.tam)) melhor = { id: a.id, tam: r.length };
    }
  return melhor?.id;
}

/** Primeira página que o usuário pode abrir (null = nenhuma aba do shopping). */
const EM_CONSTRUCAO: AbaId[] = ['seg-furtos', 'seg-restricao', 'seg-cerca', 'seg-avisos', 'est-ocupacao', 'est-fluxo', 'est-permanencia', 'est-veiculos', 'est-seguranca', 'est-busca', 'est-auditoria', 'est-cliente', 'est-doca', 'est-config'];

export function primeiraRota(p: Permissoes): string | null {
  for (const a of ABAS) if (a.rotas.length && !EM_CONSTRUCAO.includes(a.id) && podeVer(p, a.id)) return a.rotas[0];
  return null;
}

/** Limpa uma lista vinda de formulário: só abas conhecidas e que não sejam exclusivas do administrador geral. */
export function abasValidas(lista: string[]): AbaId[] {
  return ABAS.filter((a) => !a.soAdminGeral && lista.includes(a.id)).map((a) => a.id);
}
