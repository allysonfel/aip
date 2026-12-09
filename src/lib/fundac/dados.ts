// Dados de EXEMPLO da central da Feira da Sulanca (FUNDAC). Fictícios, mas coerentes com a feira:
// Portões 01 a 12, Quadras A a D, Transversais 1 a 14, Estacionamento, ADM e Camelódromo.
// Nada aqui vem de câmera real; a integração entra numa próxima etapa.

export type Gravidade = 'critico' | 'alto' | 'atencao';
export const GRAVIDADES: { id: Gravidade; nome: string; peso: number }[] = [
  { id: 'critico', nome: 'Crítico', peso: 3 },
  { id: 'alto', nome: 'Alto', peso: 2 },
  { id: 'atencao', nome: 'Atenção', peso: 1 },
];

export const TIPOS_ALERTA: { tipo: string; gravidade: Gravidade }[] = [
  { tipo: 'Fumaça e fogo', gravidade: 'critico' },
  { tipo: 'Briga/correria', gravidade: 'critico' },
  { tipo: 'Radar AIP', gravidade: 'critico' },
  { tipo: 'Cerca digital', gravidade: 'alto' },
  { tipo: 'Fora do horário', gravidade: 'alto' },
  { tipo: 'Veículo após fechamento', gravidade: 'alto' },
  { tipo: 'Lista negra Fundac', gravidade: 'alto' },
  { tipo: 'Aglomeração', gravidade: 'atencao' },
  { tipo: 'Câmera offline', gravidade: 'atencao' },
];
export const gravidadeDe = (tipo: string): Gravidade => TIPOS_ALERTA.find((t) => t.tipo === tipo)?.gravidade ?? 'atencao';

export type Alerta = { id: string; tipo: string; gravidade: Gravidade; local: string; camera: string; hora: string; data: string; status: 'Aberto' | 'Confirmado' | 'Descartado' | 'Acionado' };

const al = (id: string, tipo: string, local: string, camera: string, data: string, hora: string, status: Alerta['status'] = 'Aberto'): Alerta => ({ id, tipo, gravidade: gravidadeDe(tipo), local, camera, data, hora, status });

/** Fila ao vivo (abertos). */
export const FILA_ALERTAS: Alerta[] = [
  al('A-2611', 'Briga/correria', 'Quadra C · Transv. 6', 'T06-3', '08/12/2026', '14:52:08'),
  al('A-2610', 'Radar AIP', 'Portão 05', 'P05-S', '08/12/2026', '14:49:41'),
  al('A-2608', 'Fumaça e fogo', 'Quadra D · Rua 33', 'T09-5', '08/12/2026', '14:37:15'),
  al('A-2609', 'Lista negra Fundac', 'Portão 02', 'P02-E', '08/12/2026', '14:44:02'),
  al('A-2607', 'Cerca digital', 'ADM · acesso restrito', 'ESC-07', '08/12/2026', '14:31:50'),
  al('A-2606', 'Veículo após fechamento', 'Estacionamento · pista central', 'EN-P2', '08/12/2026', '14:22:33'),
  al('A-2605', 'Aglomeração', 'Quadra B · Transv. 9', 'T09-2', '08/12/2026', '14:18:12'),
  al('A-2604', 'Câmera offline', 'Quadra A · Rua 01', 'C01-36', '08/12/2026', '14:05:47'),
];

/** Histórico (para a página Alertas). */
export const HISTORICO_ALERTAS: Alerta[] = [
  ...FILA_ALERTAS,
  al('A-2603', 'Aglomeração', 'Camelódromo', 'T11-4', '08/12/2026', '13:58:20', 'Confirmado'),
  al('A-2602', 'Fora do horário', 'Quadra A · Transv. 3', 'T03-1', '08/12/2026', '05:12:09', 'Acionado'),
  al('A-2601', 'Câmera offline', 'Portão 10', 'P10-S', '08/12/2026', '04:40:51', 'Confirmado'),
  al('A-2598', 'Briga/correria', 'Portão 07', 'P07-S', '07/12/2026', '16:21:37', 'Acionado'),
  al('A-2597', 'Cerca digital', 'Quadra D · Corredor das lojas', 'CLJ-69', '07/12/2026', '15:02:11', 'Descartado'),
  al('A-2595', 'Lista negra Fundac', 'Portão 11', 'P11-E', '07/12/2026', '11:46:03', 'Confirmado'),
  al('A-2594', 'Aglomeração', 'Quadra C · Rua 19', 'C19-36', '07/12/2026', '10:15:44', 'Descartado'),
  al('A-2590', 'Veículo após fechamento', 'Estacionamento · entrada', 'EN-L1', '06/12/2026', '22:31:18', 'Acionado'),
  al('A-2588', 'Fumaça e fogo', 'Quadra B · Transv. 11', 'T11-2', '06/12/2026', '17:04:55', 'Descartado'),
  al('A-2587', 'Radar AIP', 'Portão 04', 'P04-S', '06/12/2026', '09:38:27', 'Confirmado'),
  al('A-2583', 'Fora do horário', 'Quadra D · Transv. 14', 'T14-3', '05/12/2026', '03:55:02', 'Acionado'),
  al('A-2580', 'Câmera offline', 'Estacionamento · cerca sul', 'EN-C2', '05/12/2026', '01:12:40', 'Confirmado'),
];

export const DENUNCIAS = [
  { id: 'D-0412', titulo: 'Movimentação suspeita perto da banca', local: 'Quadra B · Rua 14', hora: '14:47', origem: 'App do feirante' },
  { id: 'D-0411', titulo: 'Porta de box arrombada', local: 'Quadra D · Rua 30', hora: '14:26', origem: 'App do feirante' },
  { id: 'D-0410', titulo: 'Venda ambulante bloqueando a passagem', local: 'Quadra A · Transv. 6', hora: '13:58', origem: 'App do feirante' },
];

export const INDICADORES = { pessoas: 8742, alertasAtivos: FILA_ALERTAS.length, camerasOnline: 128, camerasTotal: 131, veiculos: 214, vagas: 380 };

// ------------------------------------------------------------------ câmeras
export type GrupoCamera = 'Portões' | 'Quadra A' | 'Quadra B' | 'Quadra C' | 'Quadra D' | 'Estacionamento' | 'Avenida' | 'ADM';
export const GRUPOS_CAMERA: GrupoCamera[] = ['Portões', 'Quadra A', 'Quadra B', 'Quadra C', 'Quadra D', 'Estacionamento', 'Avenida', 'ADM'];
export type Camera = { codigo: string; local: string; grupo: GrupoCamera; online: boolean };

const quadraDaRua = (n: number): GrupoCamera => (n <= 9 ? 'Quadra A' : n <= 18 ? 'Quadra B' : n <= 27 ? 'Quadra C' : 'Quadra D');
const p2 = (n: number) => String(n).padStart(2, '0');
const OFFLINE = new Set(['C01-36', 'P10-S', 'QB16-01']);

function montarCameras(): Camera[] {
  const l: Camera[] = [];
  const add = (codigo: string, local: string, grupo: GrupoCamera) => l.push({ codigo, local, grupo, online: !OFFLINE.has(codigo) });
  // portões: 2 câmeras novas por portão
  for (let n = 1; n <= 12; n++) {
    add(`P${p2(n)}-E`, `Portão ${p2(n)} · vão do portão`, 'Portões');
    add(`P${p2(n)}-S`, `Portão ${p2(n)} · dentro da feira`, 'Portões');
  }
  // transversais com câmera: 5 aparelhos de lente dupla em cada (T00, T03, T06, T09, T11) e 3 na T14
  const ruasT = [4, 12, 20, 28, 36];
  for (const t of [0, 3, 6, 9, 11]) ruasT.forEach((r, i) => add(`T${p2(t)}-${i + 1}`, `${t === 0 ? 'Corredor norte' : `Transv. ${t}`} · Rua ${p2(r)}`, quadraDaRua(r)));
  [22, 29, 36].forEach((r, i) => add(`T14-${i + 1}`, `Corredor sul · Rua ${p2(r)}`, quadraDaRua(r)));
  // complemento: verticais nas avenidas
  const comp: [string, string][] = [
    ['C01-03', 'Rua 01 · Corredor norte–Transv. 3'], ['C01-36', 'Rua 01 · Transv. 3–6'], ['C01-69', 'Rua 01 · Transv. 6–9'], ['C01-911', 'Rua 01 · Transv. 9–11'],
    ['C10-36', 'Rua 10 · Transv. 3–6'], ['C19-36', 'Rua 19 · Transv. 3–6'], ['C19-69', 'Rua 19 · Transv. 6–9'], ['C19-911', 'Rua 19 · Transv. 9–11'],
    ['C28-36', 'Rua 28 · Transv. 3–6'], ['C28-69', 'Rua 28 · Transv. 6–9'], ['C28-1114', 'Rua 28 · Transv. 11–Corredor sul'],
    ['CLJ-36', 'Corredor das lojas · Transv. 3–6'], ['CLJ-69', 'Corredor das lojas · Transv. 6–9'], ['CLJ-1114', 'Corredor das lojas · Transv. 11–sul'],
  ];
  for (const [c, local] of comp) add(c, local, 'Avenida');
  // estacionamento
  add('EN-L1', 'Estacionamento · entrada de veículos (Portão 11)', 'Estacionamento');
  add('EN-P1', 'Estacionamento · pista central oeste', 'Estacionamento');
  add('EN-P2', 'Estacionamento · pista central', 'Estacionamento');
  add('EN-P3', 'Estacionamento · pista central leste', 'Estacionamento');
  add('EN-C1', 'Estacionamento · cerca sul oeste', 'Estacionamento');
  add('EN-C2', 'Estacionamento · cerca sul leste', 'Estacionamento');
  // ADM e Camelódromo
  for (const [c, local] of [['ESC-02', 'ADM · entrada'], ['ESC-03', 'ADM · lateral norte'], ['ESC-05', 'ADM · pátio'], ['ESC-06', 'ADM · lateral sul'], ['ESC-07', 'ADM · acesso restrito'], ['ESC-08', 'ADM · corredor'], ['CML-01', 'Camelódromo · entrada']] as const) add(c, local, 'ADM');
  // câmeras que já existem nas quadras (completam 131)
  let k = 0;
  while (l.length < 131) {
    const rua = 2 + ((k * 7) % 34);
    const t = [2, 4, 5, 7, 8, 10, 12, 13][k % 8];
    const g = quadraDaRua(rua);
    add(`Q${g.slice(-1)}${p2(rua)}-${p2(1 + Math.floor(k / 34))}`, `${g} · Rua ${p2(rua)} × Transv. ${t}`, g);
    k++;
  }
  return l;
}
export const CAMERAS: Camera[] = montarCameras();

// ------------------------------------------------------------------ listas (acesso restrito)
// Radar AIP: pessoas divulgadas oficialmente pela polícia; lista permanente (sem prazo de validade).
export const RADAR_AIP = [
  { id: 'R-0147', identificacao: 'Indivíduo R-0147 · masculino, 25–35 anos', origem: 'Divulgação oficial da polícia', fonte: 'Portal SDS-PE · 28/11/2026', inclusao: '28/11/2026', ultima: 'Portão 05 · 08/12 14:49' },
  { id: 'R-0139', identificacao: 'Indivíduo R-0139 · masculino, 30–40 anos', origem: 'Divulgação oficial da polícia', fonte: 'Polícia Civil de PE · 19/11/2026', inclusao: '19/11/2026', ultima: 'Quadra C · 02/12 10:12' },
  { id: 'R-0128', identificacao: 'Indivíduo R-0128 · feminino, 20–30 anos', origem: 'Divulgação oficial da polícia', fonte: 'Portal SDS-PE · 04/11/2026', inclusao: '04/11/2026', ultima: 'Sem registro na feira' },
  { id: 'R-0114', identificacao: 'Indivíduo R-0114 · masculino, 18–25 anos', origem: 'Divulgação oficial da polícia', fonte: 'Polícia Militar de PE · 21/10/2026', inclusao: '21/10/2026', ultima: 'Estacionamento · 15/11 17:40' },
];
// Lista negra Fundac: origem sempre em boletim de ocorrência (número do BO).
export const LISTA_NEGRA = [
  { id: 'LN-0032', identificacao: 'Registro LN-0032 · masculino, 35–45 anos', origem: 'Boletim de ocorrência', fonte: 'BO nº 26E0412000873', inclusao: '30/11/2026', ultima: 'Portão 02 · 08/12 14:44' },
  { id: 'LN-0029', identificacao: 'Registro LN-0029 · masculino, 25–35 anos', origem: 'Boletim de ocorrência', fonte: 'BO nº 26E0412000751', inclusao: '12/11/2026', ultima: 'Portão 11 · 07/12 11:46' },
  { id: 'LN-0021', identificacao: 'Registro LN-0021 · feminino, 30–40 anos', origem: 'Boletim de ocorrência', fonte: 'BO nº 26E0412000418', inclusao: '25/09/2026', ultima: 'Sem registro na feira' },
];

// ------------------------------------------------------------------ veículos
export const VEICULOS = {
  entradasHoje: 1268,
  saidasHoje: 1054,
  noLocal: 214,
  permanenciaMedia: '2 h 18 min',
  porTipo: [
    { tipo: 'Carro', n: 812 },
    { tipo: 'Moto', n: 297 },
    { tipo: 'Caminhão', n: 121 },
    { tipo: 'Ônibus', n: 38 },
  ],
  porHora: [12, 38, 96, 164, 188, 171, 142, 118, 104, 92, 71, 44, 27],
  horaInicial: 5,
  recentes: [
    { placa: 'QYR4D21', tipo: 'Carro', evento: 'Entrada', hora: '14:51', acesso: 'Portão 11' },
    { placa: 'PFX7B03', tipo: 'Caminhão', evento: 'Saída', hora: '14:49', acesso: 'Portão 11' },
    { placa: 'RZK2E88', tipo: 'Moto', evento: 'Entrada', hora: '14:47', acesso: 'Portão 11' },
    { placa: 'OYD5C16', tipo: 'Ônibus', evento: 'Entrada', hora: '14:40', acesso: 'Portão 11' },
    { placa: 'QWM9A47', tipo: 'Carro', evento: 'Saída', hora: '14:38', acesso: 'Portão 11' },
    { placa: 'PGB1F62', tipo: 'Carro', evento: 'Entrada', hora: '14:35', acesso: 'Portão 11' },
  ],
};

// ------------------------------------------------------------------ movimento
export const MOVIMENTO = {
  porPortao: [
    { portao: 'Portão 01', entradas: 1840, saidas: 1512 },
    { portao: 'Portão 02', entradas: 3120, saidas: 2788 },
    { portao: 'Portão 03', entradas: 1406, saidas: 1290 },
    { portao: 'Portão 04', entradas: 2215, saidas: 1987 },
    { portao: 'Portão 05', entradas: 1978, saidas: 1830 },
    { portao: 'Portão 06', entradas: 1102, saidas: 1011 },
    { portao: 'Portão 07', entradas: 1654, saidas: 1497 },
    { portao: 'Portão 08', entradas: 988, saidas: 902 },
    { portao: 'Portão 09', entradas: 1267, saidas: 1140 },
    { portao: 'Portão 10', entradas: 744, saidas: 690 },
    { portao: 'Portão 11', entradas: 1530, saidas: 1366 },
    { portao: 'Portão 12', entradas: 812, saidas: 745 },
  ],
  porHora: [320, 1180, 2460, 3310, 3020, 2540, 2210, 1980, 1620, 1240, 810, 390],
  horaInicial: 5,
  rondas: [
    { rota: 'Ronda 1', trajeto: 'Portão 02 → Transv. 3 → Quadra B (Ruas 10–18) → Transv. 6', motivo: 'Maior fluxo de entrada do dia', janela: '15:00–15:30' },
    { rota: 'Ronda 2', trajeto: 'Quadra C · Transv. 6 → Transv. 9 → Camelódromo', motivo: '2 alertas de briga/correria nas últimas 48 h', janela: '15:30–16:00' },
    { rota: 'Ronda 3', trajeto: 'Estacionamento → Portão 11 → ADM', motivo: 'Veículos após o fechamento (3 casos na semana)', janela: '17:30–18:00' },
  ],
};

// ------------------------------------------------------------------ boletim AIP (exemplos)
export const BOLETIM = [
  { titulo: 'Furtos de celular em feiras do Agreste concentram-se entre 9 h e 11 h', fonte: 'Exemplo · fonte pública regional', data: '08/12/2026', resumo: 'Levantamento de exemplo sobre registros públicos aponta maior incidência nas primeiras horas de feira, em corredores com aglomeração.' },
  { titulo: 'Operação de fiscalização de mercadorias prevista para a próxima semana', fonte: 'Exemplo · comunicado público', data: '07/12/2026', resumo: 'Texto de exemplo: ação de fiscalização em feiras da região pode aumentar o fluxo de veículos oficiais nos portões principais.' },
  { titulo: 'Alerta de golpe com falsas cobranças de taxa a feirantes', fonte: 'Exemplo · nota pública', data: '05/12/2026', resumo: 'Exemplo de nota orientando feirantes a não pagar taxas cobradas fora dos canais oficiais da administração.' },
  { titulo: 'Previsão de chuva forte no fim de semana', fonte: 'Exemplo · boletim meteorológico', data: '04/12/2026', resumo: 'Exemplo: chuva pode concentrar o público nas áreas cobertas e no Camelódromo; reforçar a atenção às aglomerações.' },
];

// ------------------------------------------------------------------ feirantes
export const FEIRANTES = {
  denuncias: [
    { id: 'D-0412', assunto: 'Movimentação suspeita perto da banca', local: 'Quadra B · Rua 14', data: '08/12 14:47', status: 'Aguardando validação' },
    { id: 'D-0411', assunto: 'Porta de box arrombada', local: 'Quadra D · Rua 30', data: '08/12 14:26', status: 'Aguardando validação' },
    { id: 'D-0405', assunto: 'Furto de mercadoria', local: 'Quadra A · Rua 06', data: '07/12 10:02', status: 'Validada' },
    { id: 'D-0401', assunto: 'Briga entre ambulantes', local: 'Portão 07', data: '06/12 16:18', status: 'Descartada' },
  ],
  avisos: [
    { id: 'AV-088', texto: 'Reforço de ronda na Quadra C entre 15 h e 16 h', publico: 'Feirantes da Quadra C', data: '08/12 13:30' },
    { id: 'AV-087', texto: 'Portão 10 com câmera em manutenção', publico: 'Todos', data: '08/12 08:10' },
    { id: 'AV-085', texto: 'Atenção a falsas cobranças de taxa', publico: 'Todos', data: '05/12 09:00' },
  ],
  cadastrados: [
    { box: 'A-06-114', quadra: 'Quadra A', ramo: 'Confecção infantil', app: 'Ativo' },
    { box: 'B-14-032', quadra: 'Quadra B', ramo: 'Jeans', app: 'Ativo' },
    { box: 'C-19-207', quadra: 'Quadra C', ramo: 'Moda praia', app: 'Pendente' },
    { box: 'D-30-018', quadra: 'Quadra D', ramo: 'Calçados', app: 'Ativo' },
    { box: 'D-33-140', quadra: 'Quadra D', ramo: 'Tecidos', app: 'Inativo' },
  ],
  totais: { cadastrados: 1284, ativosApp: 917, denunciasMes: 63, avisosMes: 21 },
};

// ------------------------------------------------------------------ ocorrências
export const OCORRENCIAS = [
  { id: 'OC-2026-131', titulo: 'Briga entre clientes', local: 'Quadra C · Transv. 6', hora: '08/12 14:52', status: 'Em andamento', camera: 'T06-3' },
  { id: 'OC-2026-130', titulo: 'Princípio de incêndio em box', local: 'Quadra D · Rua 33', hora: '08/12 14:37', status: 'Em andamento', camera: 'T09-5' },
  { id: 'OC-2026-127', titulo: 'Furto de mercadoria', local: 'Quadra A · Rua 06', hora: '07/12 10:02', status: 'Concluída', camera: 'T03-1' },
  { id: 'OC-2026-124', titulo: 'Veículo no estacionamento após o fechamento', local: 'Estacionamento', hora: '06/12 22:31', status: 'Concluída', camera: 'EN-L1' },
  { id: 'OC-2026-118', titulo: 'Pessoa da lista negra no Portão 02', local: 'Portão 02', hora: '30/11 11:20', status: 'Arquivada', camera: 'P02-E' },
];

// ------------------------------------------------------------------ usuários
export const USUARIOS = [
  { usuario: 'Operador 01', perfil: 'Operador da central', turno: '06:00–14:00', ultimo: '08/12 14:52', ativo: true },
  { usuario: 'Operador 02', perfil: 'Operador da central', turno: '14:00–22:00', ultimo: '08/12 14:40', ativo: true },
  { usuario: 'Operador noturno', perfil: 'Operador da central', turno: '22:00–06:00', ultimo: '08/12 05:58', ativo: true },
  { usuario: 'Supervisor AIP', perfil: 'Admin', turno: 'Integral', ultimo: '08/12 13:12', ativo: true },
  { usuario: 'Gestão FUNDAC', perfil: 'Gestor FUNDAC', turno: 'Comercial', ultimo: '07/12 17:45', ativo: true },
  { usuario: 'Gestão FUNDAC 02', perfil: 'Gestor FUNDAC', turno: 'Comercial', ultimo: '28/11 10:03', ativo: false },
];

export const LOCAIS_FILTRO = ['Portões', 'Quadra A', 'Quadra B', 'Quadra C', 'Quadra D', 'Estacionamento', 'ADM', 'Camelódromo'];
