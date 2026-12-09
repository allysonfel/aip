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
// Pessoas por portão hoje e no mesmo dia da semana anterior (comparação).
export const MOVIMENTO = {
  porPortao: [
    { portao: 'Portão 01', entradas: 1840, saidas: 1512, anterior: 1765 },
    { portao: 'Portão 02', entradas: 3120, saidas: 2788, anterior: 2894 },
    { portao: 'Portão 03', entradas: 1406, saidas: 1290, anterior: 1452 },
    { portao: 'Portão 04', entradas: 2215, saidas: 1987, anterior: 2048 },
    { portao: 'Portão 05', entradas: 1978, saidas: 1830, anterior: 1903 },
    { portao: 'Portão 06', entradas: 1102, saidas: 1011, anterior: 1187 },
    { portao: 'Portão 07', entradas: 1654, saidas: 1497, anterior: 1590 },
    { portao: 'Portão 08', entradas: 988, saidas: 902, anterior: 1021 },
    { portao: 'Portão 09', entradas: 1267, saidas: 1140, anterior: 1198 },
    { portao: 'Portão 10', entradas: 744, saidas: 690, anterior: 812 },
    { portao: 'Portão 11', entradas: 1530, saidas: 1366, anterior: 1406 },
    { portao: 'Portão 12', entradas: 812, saidas: 745, anterior: 779 },
  ],
  porHora: [320, 1180, 2460, 3310, 3020, 2540, 2210, 1980, 1620, 1240, 810, 390],
  porHoraAnterior: [290, 1050, 2310, 3180, 3090, 2410, 2050, 1890, 1570, 1180, 760, 330],
  horaInicial: 5,
  diaAnterior: 'terça, 01/12',
  rondas: [
    { horario: '15:00–15:30', trecho: 'Portão 02 → Transv. 3 → Quadra B (Ruas 10–18) → Transv. 6', motivo: 'Maior fluxo de entrada do dia (+8% sobre a semana passada)' },
    { horario: '15:30–16:00', trecho: 'Quadra C · Transv. 6 → Transv. 9 → Camelódromo', motivo: '2 alertas de briga/correria nas últimas 48 h' },
    { horario: '16:00–16:30', trecho: 'Quadra A · Rua 01 → Corredor norte → Portão 04', motivo: 'Furtos de celular registrados no Boletim AIP para o horário' },
    { horario: '17:30–18:00', trecho: 'Estacionamento → Portão 11 → ADM', motivo: 'Veículos após o fechamento (3 casos na semana)' },
  ],
};

// ------------------------------------------------------------------ boletim AIP (exemplos)
// `horasAtras` é relativo ao momento em que a página abre, para os filtros de período fazerem sentido.
export const CATEGORIAS_BOLETIM = ['Operação policial', 'Furto/roubo', 'Golpe', 'Trânsito/evento'] as const;
export type CategoriaBoletim = (typeof CATEGORIAS_BOLETIM)[number];
export const BOLETIM: { id: string; titulo: string; fonte: string; regiao: string; categoria: CategoriaBoletim; horasAtras: number; resumo: string }[] = [
  { id: 'B-218', titulo: 'Operação contra receptação de celulares no centro de Caruaru', fonte: 'Polícia Civil de PE', regiao: 'Centro · Caruaru', categoria: 'Operação policial', horasAtras: 3, resumo: 'Ação em lojas de assistência técnica próximas à feira; reforço de viaturas na Av. Agamenon Magalhães durante a tarde.' },
  { id: 'B-217', titulo: 'Furtos de celular em ônibus de excursão no estacionamento', fonte: 'Grupo de segurança dos feirantes', regiao: 'Parque 18 de Maio', categoria: 'Furto/roubo', horasAtras: 9, resumo: 'Três relatos entre 5 h e 7 h, na chegada dos ônibus. Atenção às câmeras EN-P1 a EN-P3 no início da feira.' },
  { id: 'B-216', titulo: 'Falsa cobrança de taxa de box por mensagem de celular', fonte: 'Administração da feira', regiao: 'Feira da Sulanca', categoria: 'Golpe', horasAtras: 20, resumo: 'Mensagens pedem PIX em nome da administração. Orientar feirantes a não pagar fora dos canais oficiais.' },
  { id: 'B-215', titulo: 'Interdição parcial da BR-104 para obras na quarta-feira', fonte: 'PRF', regiao: 'BR-104 · acesso norte', categoria: 'Trânsito/evento', horasAtras: 30, resumo: 'Desvio pelo acesso sul deve aumentar o fluxo de veículos no Portão 11 entre 6 h e 10 h.' },
  { id: 'B-214', titulo: 'Preso suspeito de roubos a feirantes na saída da feira', fonte: 'Polícia Militar de PE', regiao: 'Salgado · Caruaru', categoria: 'Operação policial', horasAtras: 52, resumo: 'Suspeito abordava feirantes com dinheiro do dia no caminho para o ponto de ônibus.' },
  { id: 'B-213', titulo: 'Arrastão em feira de Santa Cruz do Capibaribe', fonte: 'Imprensa regional', regiao: 'Santa Cruz do Capibaribe', categoria: 'Furto/roubo', horasAtras: 76, resumo: 'Grupo agiu em corredor com aglomeração. Padrão semelhante já foi visto em feiras da região.' },
  { id: 'B-212', titulo: 'Golpe da maquininha com valor alterado', fonte: 'Procon Caruaru', regiao: 'Caruaru', categoria: 'Golpe', horasAtras: 120, resumo: 'Compradores digitam valor maior no visor. Orientar conferência do valor antes da senha.' },
  { id: 'B-211', titulo: 'Evento de fim de ano no Pátio do Forró aumenta movimento', fonte: 'Prefeitura de Caruaru', regiao: 'Centro · Caruaru', categoria: 'Trânsito/evento', horasAtras: 150, resumo: 'Público extra no sábado; prever reforço na saída pelos Portões 01 e 02 após as 17 h.' },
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
    { id: 'AV-088', texto: 'Reforço de ronda na Quadra C entre 15 h e 16 h', publico: 'Quadra C', data: '08/12 13:30', situacao: 'Enviado', alcance: 236, lidos: 171 },
    { id: 'AV-089', texto: 'Portões abrem às 4 h na próxima segunda (feira de fim de ano)', publico: 'Todos', data: '09/12 08:00', situacao: 'Agendado', alcance: 917, lidos: 0 },
    { id: 'AV-087', texto: 'Câmera do Portão 10 em manutenção até amanhã', publico: 'Todos', data: '08/12 08:10', situacao: 'Enviado', alcance: 917, lidos: 604 },
    { id: 'AV-086', texto: 'Atenção a furtos de celular na chegada dos ônibus de excursão', publico: 'Quadra A, Estacionamento', data: '07/12 05:40', situacao: 'Enviado', alcance: 312, lidos: 268 },
    { id: 'AV-085', texto: 'Não pague taxas cobradas por mensagem: só no balcão da ADM', publico: 'Todos', data: '05/12 09:00', situacao: 'Enviado', alcance: 917, lidos: 801 },
  ],
  cadastrados: [
    { box: 'A-02-031', quadra: 'Quadra A', ramo: 'Confecção infantil', app: 'Ativo', ultimo: '08/12 14:12', denuncias: 2 },
    { box: 'A-06-114', quadra: 'Quadra A', ramo: 'Moda íntima', app: 'Ativo', ultimo: '08/12 09:41', denuncias: 1 },
    { box: 'B-11-078', quadra: 'Quadra B', ramo: 'Jeans', app: 'Ativo', ultimo: '08/12 13:55', denuncias: 0 },
    { box: 'B-14-032', quadra: 'Quadra B', ramo: 'Moda evangélica', app: 'Ativo', ultimo: '08/12 14:47', denuncias: 3 },
    { box: 'C-19-207', quadra: 'Quadra C', ramo: 'Moda praia', app: 'Pendente', ultimo: '—', denuncias: 0 },
    { box: 'C-23-015', quadra: 'Quadra C', ramo: 'Fardamento escolar', app: 'Ativo', ultimo: '07/12 16:20', denuncias: 0 },
    { box: 'D-30-018', quadra: 'Quadra D', ramo: 'Calçados', app: 'Ativo', ultimo: '08/12 14:26', denuncias: 1 },
    { box: 'D-33-140', quadra: 'Quadra D', ramo: 'Tecidos e aviamentos', app: 'Inativo', ultimo: '12/10 07:03', denuncias: 0 },
    { box: 'CML-044', quadra: 'Camelódromo', ramo: 'Acessórios de celular', app: 'Ativo', ultimo: '08/12 11:18', denuncias: 1 },
    { box: 'CML-102', quadra: 'Camelódromo', ramo: 'Bonés e chapéus', app: 'Pendente', ultimo: '—', denuncias: 0 },
  ],
  totais: { cadastrados: 1284, ativosApp: 917, denunciasMes: 63, avisosMes: 21 },
};

// ------------------------------------------------------------------ ocorrências
export const SITUACOES_OCORRENCIA = ['Aberta', 'Em análise', 'Encaminhada', 'Encerrada'] as const;
export type SituacaoOcorrencia = (typeof SITUACOES_OCORRENCIA)[number];
export const OCORRENCIAS: {
  id: string; tipo: string; local: string; camera: string; dataHora: string; situacao: SituacaoOcorrencia; responsavel: string; resumo: string;
  linha: { hora: string; texto: string }[];
}[] = [
  { id: 'OC-2026-131', tipo: 'Briga/correria', local: 'Quadra C · Transv. 6', camera: 'T06-3', dataHora: '08/12 14:52', situacao: 'Aberta', responsavel: 'Operador 02', resumo: 'Correria detectada no corredor; duas pessoas em confronto perto da Rua 22.',
    linha: [{ hora: '14:52', texto: 'Alerta gerado pela câmera T06-3' }, { hora: '14:53', texto: 'Ocorrência aberta pelo Operador 02' }] },
  { id: 'OC-2026-130', tipo: 'Fumaça e fogo', local: 'Quadra D · Rua 33', camera: 'T09-5', dataHora: '08/12 14:37', situacao: 'Encaminhada', responsavel: 'Supervisor AIP', resumo: 'Fumaça saindo de box fechado. Brigada da feira e Corpo de Bombeiros acionados.',
    linha: [{ hora: '14:37', texto: 'Alerta de fumaça na câmera T09-5' }, { hora: '14:38', texto: 'Confirmado pelo Operador 02' }, { hora: '14:39', texto: 'Brigada da feira acionada por rádio' }, { hora: '14:44', texto: 'Encaminhada ao Corpo de Bombeiros' }] },
  { id: 'OC-2026-129', tipo: 'Lista negra Fundac', local: 'Portão 02', camera: 'P02-E', dataHora: '08/12 14:44', situacao: 'Em análise', responsavel: 'Operador 02', resumo: 'Registro LN-0032 reconhecido na entrada. Equipe da portaria acompanhando.',
    linha: [{ hora: '14:44', texto: 'Reconhecimento na câmera P02-E' }, { hora: '14:45', texto: 'Equipe da portaria avisada' }, { hora: '14:47', texto: 'Imagens separadas para conferência' }] },
  { id: 'OC-2026-128', tipo: 'Denúncia do app', local: 'Quadra B · Rua 14', camera: 'T06-2', dataHora: '08/12 14:47', situacao: 'Em análise', responsavel: 'Operador 01', resumo: 'Feirante relatou movimentação suspeita perto da banca.',
    linha: [{ hora: '14:47', texto: 'Denúncia D-0412 recebida pelo app' }, { hora: '14:50', texto: 'Câmeras da área revisadas' }] },
  { id: 'OC-2026-127', tipo: 'Furto/roubo', local: 'Quadra A · Rua 06', camera: 'T03-1', dataHora: '07/12 10:02', situacao: 'Encerrada', responsavel: 'Operador 01', resumo: 'Furto de mercadoria em box. Suspeito identificado nas imagens e entregue à PM.',
    linha: [{ hora: '10:02', texto: 'Denúncia D-0405 recebida' }, { hora: '10:09', texto: 'Suspeito localizado na câmera T03-1' }, { hora: '10:21', texto: 'Encaminhada à Polícia Militar' }, { hora: '11:40', texto: 'Encerrada com BO registrado' }] },
  { id: 'OC-2026-124', tipo: 'Veículo após fechamento', local: 'Estacionamento', camera: 'EN-L1', dataHora: '06/12 22:31', situacao: 'Encerrada', responsavel: 'Operador noturno', resumo: 'Caminhão parado após o horário. Motorista retirou o veículo após contato da portaria.',
    linha: [{ hora: '22:31', texto: 'Alerta de veículo após o fechamento' }, { hora: '22:40', texto: 'Portaria contatou o motorista' }, { hora: '23:05', texto: 'Veículo saiu; encerrada' }] },
  { id: 'OC-2026-121', tipo: 'Cerca digital', local: 'ADM · acesso restrito', camera: 'ESC-07', dataHora: '05/12 06:12', situacao: 'Encerrada', responsavel: 'Supervisor AIP', resumo: 'Entrada em área restrita da ADM. Era funcionário sem crachá; liberado.',
    linha: [{ hora: '06:12', texto: 'Alerta de cerca digital' }, { hora: '06:15', texto: 'Segurança da ADM verificou no local' }, { hora: '06:20', texto: 'Encerrada: funcionário identificado' }] },
  { id: 'OC-2026-118', tipo: 'Lista negra Fundac', local: 'Portão 02', camera: 'P02-E', dataHora: '30/11 11:20', situacao: 'Encaminhada', responsavel: 'Supervisor AIP', resumo: 'Reconhecimento confirmado; caso encaminhado à Polícia Civil com as imagens.',
    linha: [{ hora: '11:20', texto: 'Reconhecimento na câmera P02-E' }, { hora: '11:26', texto: 'Confirmado pelo supervisor' }, { hora: '12:05', texto: 'Relatório enviado à Polícia Civil' }] },
];

// ------------------------------------------------------------------ usuários
export const USUARIOS = [
  { nome: 'Operador 01', perfil: 'Operador', ultimo: '08/12 14:52', ativo: true },
  { nome: 'Operador 02', perfil: 'Operador', ultimo: '08/12 14:40', ativo: true },
  { nome: 'Operador noturno', perfil: 'Operador', ultimo: '08/12 05:58', ativo: true },
  { nome: 'Supervisor AIP', perfil: 'Admin', ultimo: '08/12 13:12', ativo: true },
  { nome: 'Administrador AIP', perfil: 'Admin', ultimo: '08/12 09:30', ativo: true },
  { nome: 'Gestão FUNDAC', perfil: 'Gestor FUNDAC', ultimo: '07/12 17:45', ativo: true },
  { nome: 'Gestão FUNDAC 02', perfil: 'Gestor FUNDAC', ultimo: '28/11 10:03', ativo: false },
];

export const LOCAIS_FILTRO = ['Portões', 'Quadra A', 'Quadra B', 'Quadra C', 'Quadra D', 'Estacionamento', 'ADM', 'Camelódromo'];
