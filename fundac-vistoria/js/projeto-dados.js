// Projeto de cobertura: geometria da feira medida na planta restaurada
// (img/planta-restaurada.jpg, 2560 x 1898 px) e tabelas dos tipos de ponto.
// As linhas das ruas e das transversais foram tiradas dos vãos entre as
// colunas de boxes da planta (contagem automática da imagem, conferida à vista).
// Os números escritos na planta são pequenos demais para ler: a numeração
// segue a ordem de oeste para leste, da Rua 01 à Rua 36.

export const PW = 2560, PH = 1898;
export const uv = (x, y) => [x / PW, y / PH];
export const px = ([u, v]) => [u * PW, v * PH];

// ------------------------------------------------------------------ ruas (norte-sul)
const XS = [312, 371, 423, 474, 525, 575, 625, 675, 723, 778, 828, 875, 922, 968, 1015, 1061, 1108, 1155, 1208, 1263, 1308, 1353, 1404, 1451, 1496, 1541, 1586, 1642, 1689, 1736, 1782, 1828, 1873, 1919, 1964, 2010];
export const X_DIVISA = 1190; // a oeste daqui (Quadras A e B) as ruas terminam no estacionamento
export const Y_NORTE = 195, Y_SUL_OESTE = 1280, Y_SUL_LESTE = 1588;
const QUADRA_AVENIDA = { 10: 'A/B', 19: 'B/C', 28: 'C/D' };
export const quadraDeX = (x) => (x < 778 ? 'A' : x < 1208 ? 'B' : x < 1642 ? 'C' : x < 2040 ? 'D' : 'Lojas');

/** Borda leste (muro das lojas), da esquina do Portão 06 à do Portão 08. */
export const xLeste = (y) => 2296 - ((y - 90) * 126) / 1510;

export const RUAS = [
  ...XS.map((x, i) => {
    const n = i + 1;
    return { id: `R${String(n).padStart(2, '0')}`, n, nome: `Rua ${String(n).padStart(2, '0')}`, x, y0: Y_NORTE, y1: x < X_DIVISA ? Y_SUL_OESTE : Y_SUL_LESTE, larga: !!QUADRA_AVENIDA[n], quadra: QUADRA_AVENIDA[n] || quadraDeX(x) };
  }),
  { id: 'RLJ', n: 37, nome: 'Corredor das lojas', x: 2066, y0: Y_NORTE, y1: Y_SUL_LESTE, larga: true, quadra: 'D/Lojas' },
];

// ------------------------------------------------------------------ transversais (leste-oeste)
// Vãos que atravessam as colunas de boxes de um lado ao outro da feira.
// T00 é o corredor junto ao muro norte; T11 fecha as Quadras A e B; T14 é o
// corredor sul das Quadras C e D. `exige`: corredor de circulação que precisa
// de cobertura própria (os outros vãos são passagens curtas entre duas ruas).
// Transversais com câmera (lente longa): nenhuma rua fica a mais de ~40 m de uma.
// T3 e T6 são as intermediárias da metade de cima; T6 passa ao lado das praças
// (Blocos A e B), T9 entre as praças e a ADM/Camelódromo, T11 ao sul deles.
const COM_CAMERA = [0, 3, 6, 9, 11, 14];
const YS = [185, 280, 372, 466, 560, 654, 750, 845, 945, 1050, 1160, 1265, 1365, 1465, 1575];
const NOMES_T = { 0: 'Corredor norte', 6: 'Transversal 6 (ao lado das praças)', 9: 'Transversal 9 (central)', 11: 'Transversal 11 (fim das Quadras A e B)', 14: 'Corredor sul' };
export const TRANSVERSAIS = YS.map((y, i) => ({
  id: `T${String(i).padStart(2, '0')}`, n: i, nome: NOMES_T[i] || `Transversal ${i}`, y,
  x0: y > Y_SUL_OESTE + 10 ? 1195 : 300, x1: xLeste(y) - 18, exige: COM_CAMERA.includes(i),
}));

// ------------------------------------------------------------------ áreas
const ret = (id, nome, r, extra = {}) => ({ id, nome, r, ...extra });
export const PRACAS = [
  ret('blocoA', 'Bloco A (praça)', [819, 762, 1098, 952]),
  ret('blocoB', 'Bloco B (praça)', [1702, 759, 1978, 949]),
];
export const PREDIOS = [
  ret('adm', 'ADM Feira', [776, 1070, 862, 1262]),
  ret('camelodromo', 'Camelódromo', [1366, 1066, 1645, 1259]),
];
// Estacionamentos: posições propostas (a confirmar com a administração).
export const ESTACIONAMENTOS = [
  ret('norte', 'Estacionamento norte (Portão 11 / ADM)', [255, 1295, 1185, 1385], {
    sigla: 'EN',
    entradas: [{ nome: 'Entrada e saída de veículos pelo Portão 11', pos: [340, 1352], olhaPara: [-1, 0.25], portao: '11' }],
    pistas: [{ nome: 'pista central do estacionamento norte', y: 1340, x0: 255, x1: 1185 }],
    perimetro: [
      { nome: 'Cerca sul do estacionamento norte (lado oeste), olhando para o norte', pos: [480, 1380], olhaPara: [0, -1] },
      { nome: 'Cerca sul do estacionamento norte (lado leste), olhando para o norte', pos: [960, 1380], olhaPara: [0, -1] },
    ],
    pedestres: [
      { nome: 'Acesso de pedestres junto ao muro oeste (V-3)', pos: [300, 1300], olhaPara: [1, 0.35] },
      { nome: 'Acesso de pedestres ao lado da ADM', pos: [819, 1300], olhaPara: [-1, 0.35] },
    ],
  }),
  ret('sul', 'Pátio sul (Portões 09 e 10)', [1045, 1660, 1760, 1800], {
    sigla: 'ES',
    entradas: [
      { nome: 'Acesso de veículos a oeste do pátio', pos: [1080, 1725], olhaPara: [-1, 0] },
      { nome: 'Acesso de veículos a leste do pátio', pos: [1725, 1725], olhaPara: [1, 0] },
    ],
    pistas: [{ nome: 'pista central do pátio sul', y: 1730, x0: 1045, x1: 1760 }],
    pedestres: [
      { nome: 'Passagem de pedestres do Portão 10 para o pátio', pos: [1196, 1665], olhaPara: [0, 1] },
      { nome: 'Passagem de pedestres do Portão 09 para o pátio', pos: [1660, 1665], olhaPara: [0, 1] },
    ],
    perimetro: [
      { nome: 'Cerca sul do pátio (lado oeste), olhando para o norte', pos: [1150, 1795], olhaPara: [0, -1] },
      { nome: 'Cerca sul do pátio (lado leste), olhando para o norte', pos: [1650, 1795], olhaPara: [0, -1] },
    ],
  }),
];

// ------------------------------------------------------------------ portões
// Sentido "para dentro da feira" em cada portão (vetor na planta: x para leste, y para o sul).
export const DENTRO_PORTAO = {
  '01': [0, 1], '02': [0, 1], '03': [0, 1], '04': [0, 1], '05': [0, 1], '06': [-0.5, 0.87],
  '07': [-1, 0], '08': [-0.7, -0.7], '09': [0, -1], '10': [0, -1], '11': [1, 0], '12': [1, 0],
};
// Cenário enxuto: só 6 domes (praças, ADM, Camelódromo e 2 cruzamentos grandes
// de avenida na metade norte, onde a malha tem mais vão entre transversais).
export const DOMES_ENXUTO = [
  { codigo: 'D-BA', pos: [958, 857], local: 'Bloco A (praça)', alcance: 22, oque: 'praça do Bloco A' },
  { codigo: 'D-BB', pos: [1840, 854], local: 'Bloco B (praça)', alcance: 22, oque: 'praça do Bloco B' },
  { codigo: 'D-ADM', pos: [819, 1052], local: 'Frente da ADM Feira (Transversal 9)', alcance: 15, oque: 'em volta da ADM' },
  { codigo: 'D-CAM', pos: [1353, 1052], local: 'Canto noroeste do Camelódromo (Rua 22 × Transversal 9)', alcance: 15, oque: 'em volta do Camelódromo' },
  { codigo: 'D-X1', pos: [778, 466], local: 'Rua 10 × Transversal 4', alcance: 15, oque: 'cruzamento grande de avenida' },
  { codigo: 'D-X2', pos: [1642, 466], local: 'Rua 28 × Transversal 4', alcance: 15, oque: 'cruzamento grande de avenida' },
];
// Câmeras existentes a reposicionar aprovadas pelo usuário (05/12/2026); as outras
// viradas para parede ficam como estão, com nota para conferir em campo.
export const REPOSICIONAR = ['ESC-07', 'ESC-03', 'P04-A', 'P05-B', 'P07-D', 'ESC-06', 'QC21-01', 'P06-H', 'QA10-01'];
// Avenidas verticais (corredores largos norte-sul): borda oeste (Rua 01, entre os boxes
// do muro e a Quadra A), entre as quadras (Ruas 10, 19 e 28) e borda leste (Corredor das lojas).
export const AVENIDAS = ['R01', 'R10', 'R19', 'R28', 'RLJ'];
export const MAX_COMPLEMENTO = 15;
/** Distância mínima entre câmeras novas que olham para o mesmo lado (metros). */
export const DIST_MIN_M = 25;

// Portões com passagem de veículos (proposta inicial; o usuário confirma no app).
export const PORTOES_VEICULOS_PADRAO = ['09', '10', '11'];

// Domes 360°: cruzamentos das avenidas (Ruas 10, 19, 28 e Corredor das lojas)
// com a Transversal 4 e a central (9), praças e em volta da ADM e do Camelódromo.
export const DOMES = [
  ...[778, 1208, 1642, 2066].flatMap((x) => [466, 1050].map((y) => ({ pos: [x, y], local: 'cruzamento', alcance: 15 }))),
  { pos: [958, 857], local: 'blocoA', alcance: 22 },
  { pos: [1840, 854], local: 'blocoB', alcance: 22 },
  { pos: [819, 1052], local: 'adm', alcance: 15 },
  { pos: [819, 1280], local: 'adm', alcance: 15 },
  { pos: [1352, 1052], local: 'camelodromo', alcance: 15 },
  { pos: [1660, 1052], local: 'camelodromo', alcance: 15 },
  { pos: [1352, 1268], local: 'camelodromo', alcance: 15 },
  { pos: [1660, 1268], local: 'camelodromo', alcance: 15 },
];

// ------------------------------------------------------------------ tipos de ponto
const ic = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const S = 'stroke="#000" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"';
export const TIPOS_PJ = [
  { id: 'existente_ok', nome: 'Existente OK', curto: 'Existente OK', cor: '#22c55e', forma: 'circulo', fase: null, grupo: 'existente', icone: ic(`<path d="M5 12.5l4.5 4.5L19 7.5" ${S}/>`) },
  { id: 'reposicionar', nome: 'Reposicionar', curto: 'Reposicionar', cor: '#fbbf24', forma: 'circulo', fase: 3, grupo: 'existente', icone: ic(`<path d="M19 12a7 7 0 1 1-2.1-5" ${S}/><path d="M18 3v4.5h-4.5" ${S}/>`) },
  { id: 'substituir', nome: 'Substituir', curto: 'Substituir', cor: '#fb923c', forma: 'circulo', fase: 1, grupo: 'existente', icone: ic(`<path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5" ${S}/>`) },
  { id: 'recuperar', nome: 'Recuperar', curto: 'Recuperar', cor: '#ef4444', forma: 'circulo', fase: 1, grupo: 'existente', icone: ic(`<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5Z" ${S}/><path d="M7 17l-1.5 1.5" ${S}/>`) },
  { id: 'feirante_aproveitar', nome: 'Feirante – aproveitar', curto: 'Feirante aproveitar', cor: '#a855f7', forma: 'losango', fase: 4, grupo: 'feirante', icone: ic(`<path d="M6 12.5l4 4L18 8" ${S}/>`) },
  { id: 'feirante_avaliar', nome: 'Feirante – avaliar', curto: 'Feirante avaliar', cor: '#e9d5ff', forma: 'losango', fase: 4, grupo: 'feirante', icone: ic('<text x="12" y="17.5" text-anchor="middle" font-size="16" font-weight="800" font-family="Barlow, sans-serif" fill="#000">?</text>') },
  { id: 'nova_corredor', nome: 'Nova – transversal (lente longa)', curto: 'Nova transversal', cor: '#5fd3ff', forma: 'quadrado', fase: 3, grupo: 'nova', icone: ic(`<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4" ${S}/>`) },
  { id: 'nova_dome', nome: 'Nova – dome 360°', curto: 'Nova dome 360°', cor: '#3b82f6', forma: 'quadrado', fase: 3, grupo: 'nova', icone: ic(`<circle cx="12" cy="12" r="7.5" ${S}/><circle cx="12" cy="12" r="2.2" fill="#000"/>`) },
  { id: 'nova_portao', nome: 'Nova – portão', curto: 'Nova portão', cor: '#ffffff', forma: 'quadrado', fase: 1, grupo: 'nova', icone: ic(`<path d="M5 20V6h14v14M9 20v-9h6v9" ${S}/>`) },
  { id: 'nova_placa', nome: 'Nova – leitura de placa', curto: 'Nova leitura de placa', cor: '#f472b6', forma: 'quadrado', fase: 2, grupo: 'nova', icone: ic('<rect x="3" y="7" width="18" height="10" rx="2" fill="none" stroke="#000" stroke-width="2.2"/><text x="12" y="15.3" text-anchor="middle" font-size="7.5" font-weight="800" font-family="Barlow, sans-serif" fill="#000">ABC</text>') },
  { id: 'nova_estacionamento', nome: 'Nova – estacionamento', curto: 'Nova estacionamento', cor: '#2dd4bf', forma: 'quadrado', fase: 2, grupo: 'nova', icone: ic(`<path d="M5 16v-4l2-4.5h10l2 4.5v4M4 16h16M7 16v2M17 16v2" ${S}/><circle cx="8" cy="13.5" r="1" fill="#000"/><circle cx="16" cy="13.5" r="1" fill="#000"/>`) },
  { id: 'complemento', nome: 'Complemento – feirante ou nova', curto: 'Complemento', cor: '#8b5cf6', forma: 'quadrado', fase: 4, grupo: 'complemento', icone: ic(`<path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4" ${S}/>`) },
];
export const tipoPJ = (id) => TIPOS_PJ.find((t) => t.id === id) || TIPOS_PJ[0];

export const FASES = [
  { n: 1, nome: 'Recuperar as paradas e substituir as câmeras dos 12 portões' },
  { n: 2, nome: 'Estacionamento: leitura de placa, domes e perímetro' },
  { n: 3, nome: 'Transversais principais (lente longa), domes e reposicionamento' },
  { n: 4, nome: 'Corredores internos: avaliar e integrar câmeras dos feirantes' },
];

export const CENARIOS = [
  { id: 'enxuto', nome: 'Enxuto', malha: true, desc: 'Cobre a malha da feira, não cada corredor: portões substituídos, câmeras de lente longa ao longo das transversais principais (uma a cada 50–60 m), 6 domes (Blocos A e B, ADM, Camelódromo e 2 cruzamentos grandes) e estacionamento. Os corredores internos ficam para as câmeras dos feirantes, avaliadas em campo.' },
];
export const CENARIO_PADRAO = 'enxuto';

// Padrões de equipamento por tipo (o que vai na planilha do instalador).
export const EQUIP = {
  corredor: { lente: 'IP 4 MP, lente longa 6–8 mm (identifica pessoa a 25–30 m)', altura: '3,5–4 m', alcance: 30, abertura: 35 },
  dome: { lente: 'Dome 360° (olho de peixe) IP 4 MP', altura: '3,5–4 m', alcance: 15, abertura: 360 },
  domeEst: { lente: 'Dome 360° (olho de peixe) IP 4 MP', altura: 'poste de 6–8 m', alcance: 20, abertura: 360 },
  saida: { lente: 'IP 4 MP, lente 4 mm', altura: '2,5–3 m', alcance: 15, abertura: 70 },
  entrada: { lente: 'IP 4 MP, lente 6 mm', altura: '2,5–3 m', alcance: 10, abertura: 45 },
  placa: { lente: 'Câmera de leitura de placa (LPR), varifocal 5–50 mm', altura: '1,5–2,5 m', alcance: 12, abertura: 30 },
  est: { lente: 'IP 4 MP, lente 2,8–4 mm', altura: '4–5 m', alcance: 25, abertura: 80 },
  complemento: { lente: 'Câmera de feirante que sirva (IP, RTSP/ONVIF, 2 MP ou mais, pega o corredor, dono autoriza) ou aparelho novo de lente dupla IP 4 MP, lente 6–8 mm', altura: '3 m', alcance: 25, abertura: 35 },
  feirante: { lente: 'Câmera do feirante (mínimo 2 MP, RTSP/ONVIF)', altura: '', alcance: 15, abertura: 70 },
};

// ------------------------------------------------------------------ câmera de feirante (vistoria)
export const FEIRANTE = {
  tipos: ['IP', 'Wi-Fi doméstica', 'analógica', 'não sei'],
  acesso: ['sim', 'não', 'não sei'],
  resolucoes: ['menos de 2 MP', '2 MP', '4 MP ou mais', 'não sei'],
  corredor: ['sim', 'não'],
  autoriza: ['sim', 'não', 'não perguntado'],
};
/**
 * Entra como "aproveitar" só se for IP, tiver RTSP ou ONVIF, no mínimo 2 MP,
 * pegar o corredor e o dono autorizar. Devolve { status, faltam, falhas }:
 * status 'aproveitar' | 'avaliar' (falta confirmar algo) | 'descartar'.
 */
export function avaliarFeirante(p) {
  const falhas = [], faltam = [];
  if (p.tipoCamF === 'IP') { /* ok */ } else if (!p.tipoCamF || p.tipoCamF === 'não sei') faltam.push('tipo da câmera'); else falhas.push(`é ${p.tipoCamF}, não IP`);
  if (p.acesso === 'sim') { /* ok */ } else if (p.acesso === 'não') falhas.push('sem acesso RTSP/ONVIF'); else faltam.push('acesso RTSP/ONVIF');
  if (p.resolucao === '2 MP' || p.resolucao === '4 MP ou mais') { /* ok */ } else if (p.resolucao === 'menos de 2 MP') falhas.push('menos de 2 MP'); else faltam.push('resolução');
  if (p.corredor === 'sim') { /* ok */ } else if (p.corredor === 'não') falhas.push('não pega o corredor'); else faltam.push('se pega o corredor');
  if (p.autoriza === 'sim') { /* ok */ } else if (p.autoriza === 'não') falhas.push('o dono não autoriza'); else faltam.push('autorização do dono');
  return { status: falhas.length ? 'descartar' : faltam.length ? 'avaliar' : 'aproveitar', faltam, falhas };
}

export const AVISO = 'Posições aproximadas. Confirmar em campo.';
