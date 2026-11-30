// SIMULAÇÃO da Segurança (modo Simulação do painel): pessoas com atributos
// para a Busca de pessoas, alertas do dia, avisos de furto, lista de
// restrição e eventos da cerca. Determinística: o mesmo dia gera sempre os
// mesmos dados. Roda no navegador. Nada aqui é real.

import { hash } from './demo';
import { CAMERAS, ENTRADAS, LOJAS, centroArea, type Andar } from './planta';
import { TIPOS_ALERTA, type StatusAlerta, type TipoAlerta } from './tiposAlerta';

export function rng(semente: string) {
  let s = Math.floor(hash(semente) * 2 ** 31) | 1;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const escolher = <T,>(r: () => number, l: readonly T[]): T => l[Math.floor(r() * l.length)];

// ---------- atributos de pessoa (os mesmos que o motor extrai) ----------

export const CORES = ['preto', 'branco', 'cinza', 'vermelho', 'laranja', 'amarelo', 'verde', 'azul', 'roxo', 'rosa', 'marrom', 'bege'] as const;
export type Cor = (typeof CORES)[number];
export const HEX_COR: Record<Cor, string> = {
  preto: '#1f1f1f', branco: '#f2f2f2', cinza: '#8a8a8a', vermelho: '#c62828', laranja: '#ef6c00', amarelo: '#f9c80e',
  verde: '#2e7d32', azul: '#1565c0', roxo: '#6a1b9a', rosa: '#e85d9a', marrom: '#6d4c41', bege: '#d6c3a1',
};
export const TIPOS_CIMA = ['camiseta', 'camisa', 'regata', 'blusa', 'casaco', 'vestido'] as const;
export const TIPOS_BAIXO = ['calça', 'bermuda', 'short', 'saia', 'legging'] as const;
export type TipoCima = (typeof TIPOS_CIMA)[number];
export type TipoBaixo = (typeof TIPOS_BAIXO)[number];
export const FAIXAS_IDADE = ['0-5', '6-12', '13-17', '18-29', '30-44', '45-59', '60+'] as const;
export type FaixaIdade = (typeof FAIXAS_IDADE)[number];
export const ehCrianca = (f: FaixaIdade | null | undefined) => f === '0-5' || f === '6-12';

export type Atributos = {
  cima: { tipo: TipoCima | null; cor: Cor | null };
  baixo: { tipo: TipoBaixo | null; cor: Cor | null };
  bone: boolean | null;
  mochila: boolean | null;
  bolsa: boolean | null;
  genero: 'masculino' | 'feminino' | null; // estimado
  faixa: FaixaIdade | null; // estimada
  alturaCm: number | null; // aproximada
};

/** Onde a pessoa foi vista (uma câmera, um intervalo). */
export type Avistamento = { camera: string; andar: Andar; x: number; y: number; ini: number; fim: number }; // minutos desde 00:00

export type PessoaSim = { id: number; atributos: Atributos; avistamentos: Avistamento[] };

const PESOS_FAIXA: [FaixaIdade, number][] = [['0-5', 0.06], ['6-12', 0.1], ['13-17', 0.1], ['18-29', 0.27], ['30-44', 0.25], ['45-59', 0.14], ['60+', 0.08]];
function sortearFaixa(r: () => number): FaixaIdade {
  let x = r();
  for (const [f, p] of PESOS_FAIXA) if ((x -= p) <= 0) return f;
  return '30-44';
}
const ALTURA: Record<FaixaIdade, [number, number]> = { '0-5': [80, 115], '6-12': [115, 150], '13-17': [150, 180], '18-29': [155, 190], '30-44': [152, 188], '45-59': [150, 185], '60+': [148, 180] };

/** Visitantes do dia com atributos e trajeto entre câmeras (até agoraMin). */
export function pessoasSimuladas(data: string, agoraMin: number, n = 420): PessoaSim[] {
  const r = rng(`pessoas-${data}`);
  const lista: PessoaSim[] = [];
  for (let i = 0; i < n; i++) {
    const faixa = sortearFaixa(r);
    const genero = r() < 0.52 ? 'feminino' : 'masculino';
    const [amin, amax] = ALTURA[faixa];
    const vestido = genero === 'feminino' && faixa !== '0-5' && r() < 0.12;
    const cimaTipo: TipoCima = vestido ? 'vestido' : escolher(r, ['camiseta', 'camiseta', 'camiseta', 'camisa', 'regata', 'blusa', 'casaco'] as const);
    const baixoTipo: TipoBaixo | null = vestido ? null : genero === 'feminino' ? escolher(r, ['calça', 'calça', 'short', 'saia', 'legging', 'bermuda'] as const) : escolher(r, ['calça', 'calça', 'bermuda', 'bermuda', 'short'] as const);
    const corCima = escolher(r, ['preto', 'preto', 'branco', 'branco', 'cinza', 'azul', 'azul', 'vermelho', 'verde', 'amarelo', 'rosa', 'roxo', 'laranja', 'bege', 'marrom'] as const);
    const corBaixo = vestido ? corCima : escolher(r, ['azul', 'azul', 'azul', 'preto', 'preto', 'cinza', 'bege', 'branco', 'marrom', 'verde'] as const);
    const atributos: Atributos = {
      cima: { tipo: cimaTipo, cor: corCima },
      baixo: { tipo: baixoTipo, cor: corBaixo },
      bone: r() < (genero === 'masculino' ? 0.22 : 0.06),
      mochila: r() < (faixa === '13-17' || faixa === '18-29' ? 0.3 : 0.12),
      bolsa: r() < (genero === 'feminino' && !ehCrianca(faixa) ? 0.55 : 0.04),
      genero,
      faixa,
      alturaCm: Math.round(amin + r() * (amax - amin)),
    };
    // Chega entre 10h e agora; passa por 2 a 6 câmeras.
    const chegada = 600 + r() * Math.max(30, agoraMin - 600 - 10);
    const cams = [...CAMERAS].sort(() => r() - 0.5).slice(0, 2 + Math.floor(r() * 5));
    let t = chegada;
    const avistamentos: Avistamento[] = [];
    for (const c of cams) {
      if (t > agoraMin) break;
      const dur = 0.3 + r() * 2.5;
      avistamentos.push({ camera: c.id, andar: c.andar, x: c.x, y: c.y, ini: t, fim: Math.min(agoraMin, t + dur) });
      t += dur + 2 + r() * 25;
    }
    if (avistamentos.length) lista.push({ id: 1000 + i, atributos, avistamentos });
  }
  // Pessoas de exemplo (as descrições sugeridas na tela), com trajeto completo.
  for (const [k, ex] of EXEMPLOS_SIM.entries()) {
    const cams = ex.cameras.map((id) => CAMERAS.find((c) => c.id === id) ?? CAMERAS[0]);
    let t = Math.max(600, agoraMin - 6 * cams.length);
    const avistamentos = cams.map((c) => {
      const a = { camera: c.id, andar: c.andar, x: c.x, y: c.y, ini: t, fim: Math.min(agoraMin, t + 1.5) };
      t += 5;
      return a;
    });
    lista.push({ id: 900 + k, atributos: ex.atributos, avistamentos: avistamentos.filter((a) => a.ini <= agoraMin) });
  }
  return lista;
}

/** Descrições de exemplo que a tela sugere e que existem na simulação. */
export const EXEMPLOS_SIM: { texto: string; crianca: boolean; atributos: Atributos; cameras: string[] }[] = [
  { texto: 'menina de 8 anos, camiseta rosa e short azul', crianca: true, cameras: ['CAM-T-05', 'CAM-T-06', 'CAM-T-08', 'CAM-T-10'], atributos: { cima: { tipo: 'camiseta', cor: 'rosa' }, baixo: { tipo: 'short', cor: 'azul' }, bone: false, mochila: true, bolsa: false, genero: 'feminino', faixa: '6-12', alturaCm: 128 } },
  { texto: 'menino de boné, camiseta vermelha e bermuda preta', crianca: true, cameras: ['CAM-T-02', 'CAM-T-03', 'CAM-P1-15'], atributos: { cima: { tipo: 'camiseta', cor: 'vermelho' }, baixo: { tipo: 'bermuda', cor: 'preto' }, bone: true, mochila: false, bolsa: false, genero: 'masculino', faixa: '6-12', alturaCm: 135 } },
  { texto: 'homem de boné preto, camiseta branca, bermuda jeans e mochila', crianca: false, cameras: ['CAM-T-11', 'CAM-T-09', 'CAM-T-04', 'CAM-T-01'], atributos: { cima: { tipo: 'camiseta', cor: 'branco' }, baixo: { tipo: 'bermuda', cor: 'azul' }, bone: true, mochila: true, bolsa: false, genero: 'masculino', faixa: '18-29', alturaCm: 176 } },
];

// ---------- alertas do dia ----------

export type FotoSim = { cor1: Cor; cor2: Cor; bone?: boolean; mochila?: boolean; pessoas?: number; veiculo?: boolean };
export type AlertaSim = {
  id: string;
  tipo: TipoAlerta;
  titulo: string;
  descricao: string;
  minuto: number; // minutos desde 00:00 do dia
  camera: string;
  cameraNome: string;
  andar: Andar;
  x: number;
  y: number;
  status: StatusAlerta;
  prioridade: 1 | 2 | 3;
  foto: FotoSim;
  historico: { minuto: number; texto: string }[];
};

/** Nome da câmera sem o número ("Ala Oeste (BIG · Smart Fit)"). */
export const nomeCurto = (nome: string) => nome.replace(/ · câm\. \d+$/, '');

const cam = (id: string) => CAMERAS.find((c) => c.id === id) ?? CAMERAS[0];

const MODELOS_FUNC: { tipo: TipoAlerta; titulo: (c: string) => string; descricao: string }[] = [
  { tipo: 'movimentacao_suspeita', titulo: (c) => `Pessoa rondando lojas · ${c}`, descricao: 'Passou 4 vezes em frente às mesmas lojas em 9 minutos, sem entrar.' },
  { tipo: 'movimentacao_suspeita', titulo: (c) => `Volta repetida ao mesmo ponto · ${c}`, descricao: 'Voltou 3 vezes ao mesmo quiosque em 7 minutos.' },
  { tipo: 'permanencia', titulo: (c) => `Parada no corredor de serviço · ${c}`, descricao: 'Pessoa parada há 14 minutos no corredor de serviço (limite 10).' },
  { tipo: 'permanencia', titulo: (c) => `Parada em saída de emergência · ${c}`, descricao: 'Pessoa parada há 5 minutos junto à saída de emergência (limite 3).' },
  { tipo: 'permanencia', titulo: (c) => `Parada na entrada da loja · ${c}`, descricao: 'Pessoa parada há 11 minutos na entrada da loja (limite 8).' },
  { tipo: 'aglomeracao', titulo: (c) => `Aglomeração · ${c}`, descricao: 'Densidade de 3,1 pessoas por m² (limite 2,5) por 4 minutos.' },
  { tipo: 'correria', titulo: (c) => `Correria · ${c}`, descricao: '6 pessoas correndo ao mesmo tempo no mesmo sentido.' },
  { tipo: 'briga', titulo: (c) => `Possível briga · ${c}`, descricao: 'Movimento brusco de luta entre 2 pessoas, com pessoas em volta.' },
  { tipo: 'aglomeracao', titulo: (c) => `Aglomeração · ${c}`, descricao: 'Fila acima do normal: 2,8 pessoas por m² por 6 minutos.' },
  { tipo: 'correria', titulo: (c) => `Correria · ${c}`, descricao: '4 pessoas correndo em direção à saída.' },
];

/** Alertas do dia até agora (funcionamento, restrição e cerca da madrugada). */
export function alertasSimulados(data: string, agoraMin: number): AlertaSim[] {
  const r = rng(`alertas-${data}`);
  const lista: AlertaSim[] = [];
  const nFunc = MODELOS_FUNC.length;
  for (let i = 0; i < nFunc; i++) {
    const m = MODELOS_FUNC[i];
    const minuto = Math.round(600 + ((i + 0.3 + r() * 0.6) / nFunc) * Math.max(60, agoraMin - 600));
    if (minuto > agoraMin) continue;
    const c = escolher(r, CAMERAS);
    lista.push(montar(`f${i}`, m.tipo, m.titulo(nomeCurto(c.nome)), m.descricao, minuto, c.id, r, agoraMin));
  }
  // Lista de restrição: um possível reconhecimento por dia.
  const mr = Math.round(600 + r() * Math.max(60, agoraMin - 620));
  if (mr <= agoraMin) {
    const e = ENTRADAS[Math.floor(r() * 4)];
    const c = CAMERAS.find((x) => x.andar === e.andar) ?? CAMERAS[0];
    lista.push(montar('r1', 'restricao', `Possível pessoa da lista de restrição · ${e.nome}`, 'Semelhança de 87% com o cadastro R-0003 (BO 2026/004512). Aguardando a Segurança confirmar ou descartar.', mr, c.id, r, agoraMin));
  }
  // Cerca digital: eventos da madrugada.
  const cercas: [TipoAlerta, string, string, number][] = [
    ['cerca_cruzamento', 'Cruzamento do perímetro · Doca', 'Pessoa cruzou a cerca da doca às 23:47, fora do horário. Não está nas exceções cadastradas.', 23 * 60 + 47 - 1440],
    ['cerca_veiculo', 'Veículo na doca fora do horário', 'Caminhão baú branco parado na doca às 02:13. Placa não cadastrada como fornecedor.', 133],
    ['cerca_pessoa', 'Pessoa dentro da cerca · Ala Oeste', 'Pessoa andando no corredor da Ala Oeste às 04:05. Equipe de limpeza só até 02:00.', 245],
  ];
  for (const [i, [tipo, titulo, descricao, minuto]] of cercas.entries()) {
    const c = tipo === 'cerca_pessoa' ? cam('CAM-T-01') : escolher(r, CAMERAS.filter((x) => x.andar === 'T'));
    lista.push(montar(`c${i}`, tipo, titulo, descricao, minuto, c.id, r, agoraMin, true));
  }
  return lista.sort((a, b) => b.minuto - a.minuto);
}

function montar(id: string, tipo: TipoAlerta, titulo: string, descricao: string, minuto: number, camera: string, r: () => number, agoraMin: number, resolvido = false): AlertaSim {
  const c = cam(camera);
  const idade = agoraMin - minuto;
  const status: StatusAlerta = resolvido || idade > 90 ? escolher(r, ['encerrado', 'descartado', 'confirmado', 'encerrado'] as const) : idade > 12 ? 'em_atendimento' : 'novo';
  const info = TIPOS_ALERTA[tipo];
  const historico: AlertaSim['historico'] = [
    { minuto, texto: 'Alerta gerado pelo motor de visão' },
    { minuto, texto: 'Aviso no painel e notificação no celular para a Central de Segurança' },
  ];
  if (status !== 'novo') {
    const conf = minuto + 1 + Math.floor(r() * 3);
    if (info.prioridade === 1 && r() < 0.4) historico.push({ minuto: conf, texto: 'Sem confirmação em 3 min: escalonado para o Supervisor de Segurança' });
    historico.push({ minuto: conf + 1, texto: `Confirmado por ${escolher(r, ['Carlos (Central)', 'Patrícia (Central)', 'Marcos (Supervisor)'])}` });
  }
  if (status === 'encerrado' || status === 'descartado' || status === 'confirmado') historico.push({ minuto: minuto + 6 + Math.floor(r() * 15), texto: status === 'descartado' ? 'Descartado: sem ocorrência no local' : status === 'confirmado' ? 'Confirmado: equipe acompanhou a pessoa' : 'Encerrado: ocorrência resolvida no local' });
  const veiculo = tipo === 'cerca_veiculo';
  return {
    id: `sim-${id}`,
    tipo,
    titulo,
    descricao,
    minuto,
    camera: c.id,
    cameraNome: c.nome,
    andar: c.andar,
    x: c.x,
    y: c.y,
    status,
    prioridade: info.prioridade,
    foto: { cor1: escolher(r, CORES), cor2: escolher(r, ['azul', 'preto', 'cinza', 'bege'] as const), bone: r() < 0.4, mochila: r() < 0.4, pessoas: tipo === 'aglomeracao' || tipo === 'correria' ? 6 : tipo === 'briga' ? 3 : 1, veiculo },
    historico,
  };
}

// ---------- avisos de furto (lojistas) ----------

export type StatusFurto = 'recebido' | 'em_busca' | 'localizado' | 'encerrado';
export const NOME_STATUS_FURTO: Record<StatusFurto, string> = { recebido: 'Recebido', em_busca: 'Em busca', localizado: 'Localizado', encerrado: 'Encerrado' };

export type FurtoSim = {
  id: string;
  loja: string;
  andar: Andar;
  oQue: string;
  minuto: number;
  descricao: Partial<Atributos> & { texto: string };
  status: StatusFurto;
  linha: { minuto: number; texto: string }[];
  ultimoLocal: { camera: string; cameraNome: string; minuto: number; saida: string | null } | null;
};

export function furtosSimulados(data: string, agoraMin: number): FurtoSim[] {
  const r = rng(`furtos-${data}`);
  const modelos = [
    { oQue: 'Levou 2 tênis sem pagar', descricao: { texto: 'Homem, 20 a 30 anos, boné preto, camiseta branca, bermuda jeans, mochila preta', cima: { tipo: 'camiseta', cor: 'branco' }, baixo: { tipo: 'bermuda', cor: 'azul' }, bone: true, mochila: true, genero: 'masculino', faixa: '18-29' } },
    { oQue: 'Perfume escondido na bolsa', descricao: { texto: 'Mulher, 30 a 45 anos, blusa vermelha, calça preta, bolsa grande', cima: { tipo: 'blusa', cor: 'vermelho' }, baixo: { tipo: 'calça', cor: 'preto' }, bolsa: true, genero: 'feminino', faixa: '30-44' } },
    { oQue: 'Fone de ouvido tirado do expositor', descricao: { texto: 'Adolescente, moletom cinza, calça preta', cima: { tipo: 'casaco', cor: 'cinza' }, baixo: { tipo: 'calça', cor: 'preto' }, genero: 'masculino', faixa: '13-17' } },
  ] as const;
  const lojas = LOJAS.filter((l) => /Moda|Eletro|Variedades|Perfum|Calçad/i.test(l.categoria));
  const lista: FurtoSim[] = [];
  modelos.forEach((m, i) => {
    const minuto = Math.round(640 + ((i + 0.5) / modelos.length) * Math.max(60, agoraMin - 660));
    if (minuto > agoraMin) return;
    const loja = lojas[Math.floor(r() * lojas.length)] ?? LOJAS[0];
    const idade = agoraMin - minuto;
    const status: StatusFurto = idade > 60 ? (i === 1 ? 'localizado' : 'encerrado') : idade > 3 ? 'em_busca' : 'recebido';
    const c = escolher(r, CAMERAS.filter((x) => x.andar === loja.andar));
    const saida = r() < 0.5 ? escolher(r, ENTRADAS.slice(0, 4)).nome : null;
    const linha = [
      { minuto, texto: `Aviso enviado pelo lojista da ${loja.nome}` },
      { minuto, texto: 'Segurança recebeu no painel e no celular' },
      { minuto: minuto + 1, texto: 'Busca automática nas câmeras próximas (últimos 15 min): 4 candidatos' },
      { minuto: minuto + 1, texto: 'Câmeras das saídas em atenção para esta descrição por 1 hora' },
    ];
    if (status === 'localizado' || status === 'encerrado') linha.push({ minuto: minuto + 7, texto: status === 'localizado' ? 'Pessoa localizada pela equipe no Corredor Central' : 'Encerrado: pessoa saiu antes da abordagem; imagens guardadas para o BO' });
    lista.push({
      id: `sim-furto-${i}`,
      loja: loja.nome,
      andar: loja.andar,
      oQue: m.oQue,
      minuto,
      descricao: m.descricao as FurtoSim['descricao'],
      status,
      linha: linha.filter((l) => l.minuto <= agoraMin),
      ultimoLocal: status === 'recebido' ? null : { camera: c.id, cameraNome: c.nome, minuto: Math.min(agoraMin, minuto + 4), saida },
    });
  });
  return lista.reverse();
}

// ---------- lista de restrição (exemplos fictícios) ----------

export type RestricaoSim = { id: string; codigo: string; bo: string; motivo: string; data: string; validade: string; criadoPor: string; cor: Cor };
export function restricaoSimulada(data: string): RestricaoSim[] {
  const ano = Number(data.slice(0, 4));
  return [
    { id: 'sim-r1', codigo: 'R-0001', bo: `${ano}/001877`, motivo: 'Furto em loja com ameaça a funcionário', data: `${ano}-03-14`, validade: `${ano + 1}-03-14`, criadoPor: 'Marcos (Supervisor)', cor: 'azul' },
    { id: 'sim-r2', codigo: 'R-0002', bo: `${ano}/002963`, motivo: 'Agressão no estacionamento', data: `${ano}-06-02`, validade: `${ano + 1}-06-02`, criadoPor: 'Marcos (Supervisor)', cor: 'verde' },
    { id: 'sim-r3', codigo: 'R-0003', bo: `${ano}/004512`, motivo: 'Furtos repetidos em 3 lojas', data: `${ano}-09-21`, validade: `${ano + 1}-09-21`, criadoPor: 'Patrícia (Coordenação)', cor: 'vermelho' },
  ];
}

/** Ponto de uma área na planta (para eventos que não vêm de uma câmera). */
export function pontoArea(areaId: string, andar: Andar): [number, number] {
  return centroArea(areaId, andar);
}
