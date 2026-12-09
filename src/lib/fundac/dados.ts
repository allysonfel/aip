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

// lng/lat: ponto aproximado do local informado no app (para o mapa tático)
export const DENUNCIAS = [
  { id: 'D-0412', titulo: 'Movimentação suspeita perto da banca', local: 'Quadra B · Rua 14', hora: '14:47', origem: 'App do feirante', lng: -35.971834, lat: -8.293754 },
  { id: 'D-0411', titulo: 'Porta de box arrombada', local: 'Quadra D · Rua 30', hora: '14:26', origem: 'App do feirante', lng: -35.970910, lat: -8.293864 },
  { id: 'D-0410', titulo: 'Venda ambulante bloqueando a passagem', local: 'Quadra A · Transv. 6', hora: '13:58', origem: 'App do feirante', lng: -35.972383, lat: -8.293705 },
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
// Lista negra Fundac: origem em texto livre; número do BO só quando existir.
export type RegistroLista = { id: string; identificacao: string; origem: string; fonte?: string; inclusao: string; ultima: string };
export const LISTA_NEGRA: RegistroLista[] = [
  { id: 'LN-0032', identificacao: 'Registro LN-0032 · masculino, 35–45 anos', origem: 'Ocorrência interna nº 2026-118', fonte: 'BO nº 26E0412000873', inclusao: '30/11/2026', ultima: 'Portão 02 · 08/12 14:44' },
  { id: 'LN-0029', identificacao: 'Registro LN-0029 · masculino, 25–35 anos', origem: 'Registro da administração', inclusao: '12/11/2026', ultima: 'Portão 11 · 07/12 11:46' },
  { id: 'LN-0021', identificacao: 'Registro LN-0021 · feminino, 30–40 anos', origem: 'Furto de mercadoria em box (Quadra A)', fonte: 'BO nº 26E0412000418', inclusao: '25/09/2026', ultima: 'Sem registro na feira' },
  { id: 'LN-0017', identificacao: 'Registro LN-0017 · masculino, 20–30 anos', origem: 'Pedido da associação de feirantes', inclusao: '02/09/2026', ultima: 'Quadra D · 21/11 09:15' },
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
  { id: 'B-221', titulo: 'Furtos de celular em ônibus de excursão no estacionamento da feira', fonte: 'g1 Caruaru e Região', regiao: 'Parque 18 de Maio', categoria: 'Furto/roubo', horasAtras: 4, resumo: 'Três relatos entre 5 h e 7 h, na chegada dos ônibus. Atenção às câmeras EN-P1 a EN-P3 no início da feira.' },
  { id: 'B-220', titulo: 'Operação contra receptação de celulares no centro de Caruaru', fonte: 'TV Asa Branca', regiao: 'Centro · Caruaru', categoria: 'Operação policial', horasAtras: 9, resumo: 'Ação em lojas de assistência técnica próximas à feira; reforço de viaturas na Av. Agamenon Magalhães durante a tarde.' },
  { id: 'B-219', titulo: 'Falsa cobrança de taxa de box circula por mensagem de celular', fonte: 'Rádio local de Caruaru', regiao: 'Feira da Sulanca', categoria: 'Golpe', horasAtras: 20, resumo: 'Mensagens pedem PIX em nome da administração. Orientar feirantes a não pagar fora dos canais oficiais.' },
  { id: 'B-218', titulo: 'Programação de Natal no Pátio do Forró começa no sábado', fonte: 'Blog de notícias do Agreste', regiao: 'Centro · Caruaru', categoria: 'Trânsito/evento', horasAtras: 28, resumo: 'Shows a partir das 18 h; prever saída mais lenta pelos Portões 01 e 02 no fim da tarde.' },
  { id: 'B-217', titulo: 'Interdição parcial da BR-104 para obras na quarta-feira', fonte: 'PRF', regiao: 'BR-104 · acesso norte', categoria: 'Trânsito/evento', horasAtras: 34, resumo: 'Desvio pelo acesso sul deve aumentar o fluxo de veículos no Portão 11 entre 6 h e 10 h.' },
  { id: 'B-216', titulo: 'Suspeito de roubos a feirantes é preso no Salgado', fonte: 'g1 Caruaru e Região', regiao: 'Salgado · Caruaru', categoria: 'Operação policial', horasAtras: 52, resumo: 'Suspeito abordava feirantes com o dinheiro do dia no caminho para o ponto de ônibus. Informação confirmada pela Polícia Civil.' },
  { id: 'B-215', titulo: 'Arrastão em feira de Santa Cruz do Capibaribe', fonte: 'Imprensa regional do Agreste', regiao: 'Santa Cruz do Capibaribe', categoria: 'Furto/roubo', horasAtras: 76, resumo: 'Grupo agiu em corredor com aglomeração. Padrão semelhante já foi visto em feiras da região.' },
  { id: 'B-214', titulo: 'Golpe da maquininha com valor alterado volta a ser registrado', fonte: 'TV Asa Branca', regiao: 'Caruaru', categoria: 'Golpe', horasAtras: 98, resumo: 'Compradores digitam valor maior no visor. O Procon orienta conferir o valor antes de digitar a senha.' },
  { id: 'B-213', titulo: 'Polícia Militar reforça policiamento nas feiras em dezembro', fonte: 'Polícia Militar de PE', regiao: 'Agreste', categoria: 'Operação policial', horasAtras: 120, resumo: 'Operação de fim de ano com rondas a pé nas feiras de Caruaru, Toritama e Santa Cruz.' },
  { id: 'B-212', titulo: 'Trânsito lento na Av. Agamenon Magalhães em dias de feira', fonte: 'Blog de trânsito de Caruaru', regiao: 'Centro · Caruaru', categoria: 'Trânsito/evento', horasAtras: 150, resumo: 'Fila de ônibus de excursão chega ao viaduto entre 4 h e 6 h; reflexo no acesso ao estacionamento.' },
];

// ------------------------------------------------------------------ boletim AIP · panorama da semana (exemplo)
export type Nivel = 'NORMAL' | 'ELEVADO' | 'ALTO';
export const PANORAMA = {
  semana: '07/12 a 13/12/2026',
  publicado: '07/12/2026 · 07:00',
  nivel: 'ELEVADO' as Nivel,
  motivo: 'Movimento de fim de ano acima da média e programação de Natal no Pátio do Forró no sábado.',
  resumo: [
    'A semana passada teve 11% mais pessoas nos portões e 8% menos alertas que a anterior.',
    'Os furtos no estacionamento caíram depois do reforço das câmeras EN-P1 a EN-P3 nas primeiras horas.',
    'Aglomeração segue concentrada na Transv. 6 (Quadra C) entre 9 h e 11 h.',
    'Começo do mês e 13º salário tendem a aumentar o fluxo de compradores e de ônibus de excursão.',
  ],
  tendencias: [
    { tipo: 'atencao' as const, descricao: 'Fluxo acima de 30 mil pessoas no sábado (12/12), com pico entre 8 h e 10 h nos Portões 02 e 04.', probabilidade: 80, confianca: 'Alta', base: 'Começo do mês + 13º salário + histórico dos sábados de dezembro de 2025' },
    { tipo: 'atencao' as const, descricao: 'Saída mais lenta pelos Portões 01 e 02 no sábado, das 17 h às 19 h.', probabilidade: 70, confianca: 'Média', base: 'Evento no Pátio do Forró + histórico de sábados com evento no centro' },
    { tipo: 'atencao' as const, descricao: 'Aglomeração na Transv. 6 (Quadra C) entre 9 h e 11 h na segunda e na terça.', probabilidade: 65, confianca: 'Média', base: '4 alertas de aglomeração no mesmo trecho e horário nas últimas 2 semanas' },
    { tipo: 'positiva' as const, descricao: 'Furtos no estacionamento seguem em queda (−30% em relação à média do mês).', probabilidade: 75, confianca: 'Média', base: 'Ocorrências das últimas 3 semanas depois do reforço de câmeras' },
    { tipo: 'positiva' as const, descricao: 'Menos veículos parados após o fechamento no estacionamento.', probabilidade: 60, confianca: 'Baixa', base: 'Queda de 3 para 1 caso por semana; poucos dados ainda' },
  ],
  numeros: [
    { rotulo: 'Alertas', valor: 142, anterior: 154 },
    { rotulo: 'Ocorrências', valor: 23, anterior: 22 },
    { rotulo: 'Pessoas nos portões', valor: 96420, anterior: 86870 },
    { rotulo: 'Veículos no estacionamento', valor: 7380, anterior: 6770 },
  ],
  acerto: { percentual: 72, confirmadas: 13, total: 18, periodo: 'novembro de 2026' },
  historico: [
    { semana: '30/11 a 06/12', descricao: 'Pico acima de 25 mil pessoas no sábado', probabilidade: 75, resultado: 'Confirmou' },
    { semana: '30/11 a 06/12', descricao: 'Aglomeração na Transv. 6 entre 9 h e 11 h', probabilidade: 60, resultado: 'Confirmou' },
    { semana: '30/11 a 06/12', descricao: 'Aumento de furtos no estacionamento', probabilidade: 40, resultado: 'Não confirmou' },
    { semana: '23/11 a 29/11', descricao: 'Fluxo maior no Portão 11 com a obra na BR-104', probabilidade: 70, resultado: 'Confirmou' },
    { semana: '23/11 a 29/11', descricao: 'Queda de alertas de câmera offline após manutenção', probabilidade: 80, resultado: 'Confirmou' },
    { semana: '16/11 a 22/11', descricao: 'Chuva concentrando público no Camelódromo', probabilidade: 55, resultado: 'Não confirmou' },
  ],
  fontes: ['Alertas, ocorrências e contagem de pessoas da própria central', 'Leitura de placas do Portão 11 e do estacionamento', 'Denúncias do app dos feirantes', 'g1 Caruaru e Região, TV Asa Branca, rádios e blogs locais', 'Agenda de eventos da Prefeitura de Caruaru', 'Avisos da PRF e da Polícia Militar de PE'],
};

// ------------------------------------------------------------------ boletim AIP · recomendações (geradas pelos dados do sistema)
export const RECOMENDACOES = {
  // Rondas: geradas principalmente por denúncias do app, avisos enviados, ocorrências registradas e
  // alertas confirmados; o fluxo de pessoas entra como fator complementar (peso menor).
  rondas: [
    { id: 'R1', trecho: 'Quadra A · Rua 06 → Transv. 3 → Rua 01 → Portão 01', quando: 'Seg a sáb · 9 h às 11 h', motivo: 'Furtos de mercadoria em boxes', origem: 'Denúncias + ocorrência', base: '2 denúncias de furto na Quadra A (app) + 1 ocorrência confirmada nesta semana (OC-2026-127)' },
    { id: 'R2', trecho: 'Quadra C · Transv. 6 (Ruas 19–27) → Transv. 9 → Camelódromo', quando: 'Seg e ter · 9 h às 11 h', motivo: 'Brigas e correria no corredor', origem: 'Ocorrência + alertas confirmados', base: '1 ocorrência de briga aberta (OC-2026-131) + 3 alertas de briga/correria confirmados em 2 semanas' },
    { id: 'R3', trecho: 'Quadra D · Ruas 30 a 33, entre Transv. 6 e 9', quando: 'Diário · 14 h às 16 h', motivo: 'Box arrombado e princípio de incêndio', origem: 'Denúncias + ocorrência', base: '2 denúncias do app (porta de box arrombada, box aberto) + 1 ocorrência de fumaça nesta semana (OC-2026-130)' },
    { id: 'R4', trecho: 'Estacionamento · pista central e cerca sul', quando: 'Seg a sáb · 5 h às 7 h', motivo: 'Furtos de celular na chegada dos ônibus', origem: 'Ocorrências + aviso enviado', base: '3 ocorrências de furto no horário este mês + aviso AV-086 enviado aos feirantes' },
    { id: 'R5', trecho: 'Portão 02 → Transv. 3 → Quadra B (Ruas 10–18)', quando: 'Sáb · 8 h às 10 h', motivo: 'Movimento suspeito no maior fluxo da semana', origem: 'Fluxo + denúncia', base: 'Fluxo acima da média no sábado (complementar) + 1 denúncia de movimentação suspeita (D-0412)' },
    { id: 'R6', trecho: 'Estacionamento → Portão 11 → ADM', quando: 'Diário · 17 h 30 às 18 h', motivo: 'Veículos parados após o fechamento', origem: 'Alertas confirmados', base: '3 alertas de veículo após o fechamento confirmados na semana passada, 1 nesta semana' },
  ],
  cameras: [
    { codigo: 'T06-3', local: 'Transv. 6 · Rua 20', motivo: 'Ponto quente de aglomeração', base: '6 alertas nas últimas 2 semanas, 2 de briga/correria' },
    { codigo: 'EN-P2', local: 'Estacionamento · pista central', motivo: 'Furtos na chegada dos ônibus', base: '3 ocorrências no mês entre 5 h e 7 h' },
    { codigo: 'P02-E', local: 'Portão 02 · vão do portão', motivo: 'Entrada de maior fluxo e reconhecimentos da Lista negra', base: '2 reconhecimentos no mês; 3.120 entradas ontem' },
    { codigo: 'C01-36', local: 'Rua 01 · Transv. 3–6', motivo: 'Câmera offline em área com denúncias', base: 'Offline desde 08/12 14:05; 2 denúncias do app na Quadra A na semana' },
  ],
  avisos: [
    { id: 'AS-1', texto: 'Movimento maior no sábado (12/12). Guarde o dinheiro do caixa em local seguro e evite contar valores à vista.', publico: 'Todos', base: 'Tendência de fluxo acima de 30 mil pessoas no sábado (80%)' },
    { id: 'AS-2', texto: 'Atenção a furtos de celular na chegada dos ônibus, entre 5 h e 7 h.', publico: 'Quadra A, Estacionamento', base: '3 furtos no estacionamento nesse horário no mês' },
    { id: 'AS-3', texto: 'A administração não cobra taxa por mensagem. Pague só no balcão da ADM.', publico: 'Todos', base: '5 denúncias do app sobre cobrança falsa nas últimas 2 semanas' },
  ],
};

// ------------------------------------------------------------------ notificações (sino)
export type TipoNotificacao = 'Alerta crítico' | 'Denúncia do app' | 'Panorama publicado' | 'Câmera offline';
export const NOTIFICACOES: { id: string; tipo: TipoNotificacao; texto: string; local: string; hora: string; lida: boolean; href: string }[] = [
  { id: 'N-12', tipo: 'Alerta crítico', texto: 'Briga/correria', local: 'Quadra C · Transv. 6', hora: '14:52', lida: false, href: '/fundac' },
  { id: 'N-11', tipo: 'Alerta crítico', texto: 'Radar AIP · reconhecimento', local: 'Portão 05', hora: '14:49', lida: false, href: '/fundac' },
  { id: 'N-10', tipo: 'Denúncia do app', texto: 'Movimentação suspeita perto da banca', local: 'Quadra B · Rua 14', hora: '14:47', lida: false, href: '/fundac/feirantes' },
  { id: 'N-09', tipo: 'Alerta crítico', texto: 'Fumaça e fogo', local: 'Quadra D · Rua 33', hora: '14:37', lida: false, href: '/fundac' },
  { id: 'N-08', tipo: 'Denúncia do app', texto: 'Porta de box arrombada', local: 'Quadra D · Rua 30', hora: '14:26', lida: false, href: '/fundac/feirantes' },
  { id: 'N-07', tipo: 'Câmera offline', texto: 'C01-36 sem sinal', local: 'Rua 01 · Transv. 3–6', hora: '14:05', lida: true, href: '/fundac/cameras' },
  { id: 'N-06', tipo: 'Panorama publicado', texto: 'Panorama da semana 07/12 a 13/12', local: 'Boletim AIP', hora: '07:00', lida: true, href: '/fundac/boletim' },
  { id: 'N-05', tipo: 'Câmera offline', texto: 'P10-S sem sinal', local: 'Portão 10', hora: '04:40', lida: true, href: '/fundac/cameras' },
  { id: 'N-04', tipo: 'Câmera offline', texto: 'QB16-01 sem sinal', local: 'Quadra B · Rua 16', hora: 'ontem 18:12', lida: true, href: '/fundac/cameras' },
  { id: 'N-03', tipo: 'Denúncia do app', texto: 'Furto de mercadoria', local: 'Quadra A · Rua 06', hora: 'ontem 10:02', lida: true, href: '/fundac/feirantes' },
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
