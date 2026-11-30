// SIMULAÇÃO do Estacionamento (modo Simulação do painel): veículos do dia
// com placa fictícia, tipo, cor, marca, setor, entrada, saída e pagamento;
// ocupação, recorrência, alertas, doca e divergências de receita.
// Determinística por data. Roda no navegador. Nada aqui é real.

import { diaSemana, somarDias } from './demo';
import { rng } from './simSeguranca';
import { SETORES_PADRAO, type SetorEstac } from './modulosTipos';
import type { TipoAlerta, StatusAlerta } from './tiposAlerta';

export type TipoVeiculo = 'carro' | 'moto' | 'van' | 'caminhao';
export const NOME_TIPO_VEICULO: Record<TipoVeiculo, string> = { carro: 'Carro', moto: 'Moto', van: 'Van / utilitário', caminhao: 'Caminhão' };
export const CORES_VEICULO = ['prata', 'branco', 'preto', 'cinza', 'vermelho', 'azul', 'marrom', 'verde', 'amarelo'] as const;
export type CorVeiculo = (typeof CORES_VEICULO)[number];
export const HEX_VEICULO: Record<CorVeiculo, string> = { prata: '#c0c4c8', branco: '#f4f4f4', preto: '#1d1d1f', cinza: '#7b7f85', vermelho: '#b71c1c', azul: '#1e4f9c', marrom: '#5d4037', verde: '#2e6b34', amarelo: '#e3b505' };

const MODELOS: Record<TipoVeiculo, [string, string, number][]> = {
  carro: [
    ['Fiat', 'Strada', 9], ['Fiat', 'Argo', 6], ['Fiat', 'Mobi', 5], ['Fiat', 'Toro', 3], ['Volkswagen', 'Polo', 6], ['Volkswagen', 'Gol', 6], ['Volkswagen', 'T-Cross', 4],
    ['Chevrolet', 'Onix', 9], ['Chevrolet', 'Tracker', 4], ['Chevrolet', 'S10', 2], ['Hyundai', 'HB20', 8], ['Hyundai', 'Creta', 4], ['Toyota', 'Corolla', 3], ['Toyota', 'Hilux', 3],
    ['Renault', 'Kwid', 4], ['Jeep', 'Renegade', 3], ['Jeep', 'Compass', 3], ['Honda', 'HR-V', 2], ['Nissan', 'Kicks', 2], ['BYD', 'Dolphin', 1],
  ],
  moto: [['Honda', 'CG 160', 6], ['Honda', 'Biz', 4], ['Yamaha', 'Fazer 250', 2], ['Honda', 'Pop 110', 3]],
  van: [['Fiat', 'Fiorino', 4], ['Renault', 'Master', 2], ['Mercedes-Benz', 'Sprinter', 2]],
  caminhao: [['Volkswagen', 'Delivery', 3], ['Mercedes-Benz', 'Accelo', 2], ['Ford', 'Cargo', 1]],
};
function sortearPeso<T>(r: () => number, l: [...T[], number][] | T[][]): T[] {
  const lista = l as unknown as (unknown[])[];
  const total = lista.reduce((s, x) => s + (x.at(-1) as number), 0);
  let v = r() * total;
  for (const x of lista) if ((v -= x.at(-1) as number) <= 0) return x as T[];
  return lista[0] as T[];
}

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function placaAleatoria(r: () => number): string {
  const l = () => LETRAS[Math.floor(r() * 26)];
  const d = () => String(Math.floor(r() * 10));
  // Pernambuco: muitas placas começam com K, P ou Q.
  const primeira = r() < 0.7 ? 'KPQ'[Math.floor(r() * 3)] : l();
  return r() < 0.7 ? `${primeira}${l()}${l()}${d()}${l()}${d()}${d()}` : `${primeira}${l()}${l()}${d()}${d()}${d()}${d()}`;
}

export type Veiculo = {
  id: string;
  placa: string; // fictícia
  frequente: boolean;
  tipo: TipoVeiculo;
  cor: CorVeiculo;
  marca: string;
  modelo: string;
  setor: string;
  vaga: number;
  entrada: number; // minutos desde 00:00
  saida: number | null; // null = ainda no estacionamento
  cancelaEntrada: string;
  cancelaSaida: string | null;
  ocupantes: number;
  pago: boolean | null; // null = isento (credenciado) ou ainda dentro
  cabine: string | null;
  circulouMin: number; // tempo rodando até estacionar
};

// Frota de clientes frequentes (as mesmas placas voltam em dias diferentes).
const FROTA_FREQUENTE = (() => {
  const r = rng('frota-frequente');
  return Array.from({ length: 26000 }, () => {
    const tipo: TipoVeiculo = r() < 0.9 ? 'carro' : 'moto';
    const [marca, modelo] = sortearPeso<string>(r, MODELOS[tipo] as never);
    return { placa: placaAleatoria(r), tipo, cor: CORES_VEICULO[Math.floor(Math.pow(r(), 1.6) * CORES_VEICULO.length)], marca, modelo };
  });
})();

const PERFIL_CHEGADA: Record<number, number> = { 9: 0.15, 10: 0.55, 11: 0.75, 12: 1, 13: 0.9, 14: 0.75, 15: 0.8, 16: 0.9, 17: 1, 18: 1.05, 19: 0.95, 20: 0.6, 21: 0.25 };

const cache = new Map<string, Veiculo[]>();

/** Veículos de um dia (até agoraMin, se for hoje). */
export function veiculosDoDia(data: string, agoraMin = 24 * 60, setores: SetorEstac[] = SETORES_PADRAO): Veiculo[] {
  const chave = `${data}|${agoraMin}|${setores.map((s) => s.id + s.vagas).join()}`;
  const c = cache.get(chave);
  if (c) return c;
  const r = rng(`veiculos-${data}`);
  const ds = diaSemana(data);
  const base = ds === 6 ? 3300 : ds === 0 ? 2500 : ds === 5 ? 2900 : 2400;
  const total = Math.round(base * (0.92 + r() * 0.16));
  const pesosHora = Object.entries(PERFIL_CHEGADA);
  const somaH = pesosHora.reduce((s, [, p]) => s + p, 0);
  const vagasTot = setores.reduce((s, x) => s + x.vagas, 0);
  const lista: Veiculo[] = [];
  for (let i = 0; i < total; i++) {
    let v = r() * somaH;
    let hora = 12;
    for (const [h, p] of pesosHora) if ((v -= p) <= 0) {
      hora = Number(h);
      break;
    }
    const entrada = hora * 60 + r() * 60;
    if (entrada > agoraMin) continue;
    const frequente = r() < 0.55;
    let placa: string, tipo: TipoVeiculo, cor: CorVeiculo, marca: string, modelo: string;
    if (frequente) {
      // Os primeiros da frota voltam muito mais (poucos assíduos, muitos eventuais).
      const f = FROTA_FREQUENTE[Math.floor(Math.pow(r(), 2.4) * FROTA_FREQUENTE.length)];
      ({ placa, tipo, cor, marca, modelo } = f);
    } else {
      tipo = r() < 0.86 ? 'carro' : r() < 0.75 ? 'moto' : 'van';
      [marca, modelo] = sortearPeso<string>(r, MODELOS[tipo] as never);
      cor = CORES_VEICULO[Math.floor(Math.pow(r(), 1.6) * CORES_VEICULO.length)];
      placa = placaAleatoria(r);
    }
    // Permanência: mistura de rápidas (banco, farmácia), compras e cinema.
    const x = r();
    const perm = x < 0.22 ? 15 + r() * 45 : x < 0.62 ? 60 + r() * 60 : x < 0.9 ? 120 + r() * 120 : 240 + r() * 180;
    const saidaPrev = Math.min(23 * 60 + 30, entrada + perm);
    const saida = saidaPrev <= agoraMin ? saidaPrev : null;
    // Setor proporcional às vagas, com preferência pelos externos.
    let sv = r() * vagasTot;
    let setor = setores[0];
    for (const s of setores) if ((sv -= s.vagas) <= 0) {
      setor = s;
      break;
    }
    const credenciado = r() < 0.04;
    lista.push({
      id: `${data}-${i}`,
      placa,
      frequente,
      tipo,
      cor,
      marca,
      modelo,
      setor: setor.id,
      vaga: 1 + Math.floor(r() * setor.vagas),
      entrada,
      saida,
      cancelaEntrada: r() < 0.78 ? 'Cancela 1' : 'Cancela 4 (E-50)',
      cancelaSaida: saida == null ? null : setor.piso === 'e50' ? 'Cancela 3' : 'Cancela 2',
      ocupantes: tipo === 'moto' ? (r() < 0.25 ? 2 : 1) : 1 + Math.floor(Math.pow(r(), 0.9) * 3.4),
      pago: saida == null ? null : credenciado ? null : r() > 0.007,
      cabine: saida == null ? null : setor.piso === 'e50' ? 'Cabine E-50' : escolherCabine(r),
      circulouMin: r() < 0.94 ? 1 + r() * 5 : 6 + r() * 14,
    });
  }
  lista.sort((a, b) => a.entrada - b.entrada);
  cache.set(chave, lista);
  if (cache.size > 40) cache.delete(cache.keys().next().value!);
  return lista;
}
function escolherCabine(r: () => number) {
  const x = r();
  return x < 0.5 ? 'Cabine 1' : x < 0.82 ? 'Cabine 2' : 'Totem autoatendimento';
}

/** Ocupação por setor num instante (minuto). */
export function ocupacaoEm(veiculos: Veiculo[], minuto: number, setores: SetorEstac[] = SETORES_PADRAO): Record<string, number> {
  const o: Record<string, number> = Object.fromEntries(setores.map((s) => [s.id, 0]));
  for (const v of veiculos) if (v.entrada <= minuto && (v.saida == null || v.saida > minuto) && v.tipo !== 'caminhao') o[v.setor] = (o[v.setor] ?? 0) + 1;
  for (const s of setores) o[s.id] = Math.min(s.vagas, o[s.id]);
  return o;
}

/** Entradas e saídas por hora. */
export function fluxoPorHora(veiculos: Veiculo[]): { hora: number; entradas: number; saidas: number }[] {
  const h = Array.from({ length: 24 }, (_, i) => ({ hora: i, entradas: 0, saidas: 0 }));
  for (const v of veiculos) {
    h[Math.floor(v.entrada / 60)].entradas++;
    if (v.saida != null) h[Math.min(23, Math.floor(v.saida / 60))].saidas++;
  }
  return h.filter((x) => x.hora >= 9 && x.hora <= 23);
}

export const FAIXAS_PERMANENCIA = [
  { id: 'ate1', rotulo: 'Até 1 h', max: 60 },
  { id: '1a2', rotulo: '1 a 2 h', max: 120 },
  { id: '2a4', rotulo: '2 a 4 h', max: 240 },
  { id: '4mais', rotulo: 'Mais de 4 h', max: Infinity },
] as const;

/** Recorrência no período: placas (codificadas no modo real) que voltaram. */
export function recorrencia(fim: string, dias: number): { total: number; recorrentes: number; novos: number; visitasPorRecorrente: number; porFrequencia: { rotulo: string; valor: number }[] } {
  const cont = new Map<string, number>();
  for (let d = 0; d < dias; d++) for (const v of veiculosDoDia(somarDias(fim, -d))) cont.set(v.placa, (cont.get(v.placa) ?? 0) + 1);
  const valores = [...cont.values()];
  const recorrentes = valores.filter((n) => n > 1).length;
  const faixas = [
    { rotulo: '1 visita', f: (n: number) => n === 1 },
    { rotulo: '2 visitas', f: (n: number) => n === 2 },
    { rotulo: '3 a 4', f: (n: number) => n >= 3 && n <= 4 },
    { rotulo: '5 ou mais', f: (n: number) => n >= 5 },
  ];
  return {
    total: cont.size,
    recorrentes,
    novos: cont.size - recorrentes,
    visitasPorRecorrente: recorrentes ? valores.filter((n) => n > 1).reduce((s, n) => s + n, 0) / recorrentes : 0,
    porFrequencia: faixas.map((x) => ({ rotulo: x.rotulo, valor: valores.filter(x.f).length })),
  };
}

// ---------- alertas do estacionamento ----------

export type AlertaEstac = {
  id: string;
  tipo: TipoAlerta;
  titulo: string;
  descricao: string;
  minuto: number;
  camera: string;
  setor: string | null;
  placa: string | null;
  status: StatusAlerta;
  veiculo: { cor: CorVeiculo; tipo: TipoVeiculo; modelo: string } | null;
  comparar?: { antes: { cor: CorVeiculo; modelo: string; quando: string }; agora: { cor: CorVeiculo; modelo: string } };
};

export function alertasEstacionamento(data: string, agoraMin: number): AlertaEstac[] {
  const r = rng(`alertas-estac-${data}`);
  const vs = veiculosDoDia(data, agoraMin);
  const pega = () => vs[Math.floor(r() * vs.length)];
  const lista: AlertaEstac[] = [];
  const st = (m: number): StatusAlerta => (agoraMin - m > 60 ? 'encerrado' : agoraMin - m > 10 ? 'em_atendimento' : 'novo');
  const add = (a: Omit<AlertaEstac, 'status'>) => a.minuto <= agoraMin && a.minuto >= 0 && lista.push({ ...a, status: st(a.minuto) });
  if (vs.length > 10) {
    const v1 = pega();
    add({ id: 'sim-e1', tipo: 'placa_lista', titulo: 'Placa da lista de alerta na entrada', descricao: 'Placa cadastrada em 12/09 (veículo envolvido em furto no estacionamento). Lida na Cancela 1.', minuto: Math.round(v1.entrada), camera: 'est-entrada-1', setor: null, placa: v1.placa, veiculo: { cor: v1.cor, tipo: v1.tipo, modelo: `${v1.marca} ${v1.modelo}` } });
    const v2 = pega();
    add({ id: 'sim-e2', tipo: 'placa_clonada', titulo: 'Possível placa clonada', descricao: 'Esta placa sempre foi lida num carro prata. Hoje entrou num carro preto de outro modelo.', minuto: Math.round(v2.entrada), camera: 'est-entrada-1', setor: v2.setor, placa: v2.placa, veiculo: { cor: 'preto', tipo: 'carro', modelo: 'Toyota Corolla' }, comparar: { antes: { cor: 'prata', modelo: 'Fiat Argo', quando: '8 visitas nos últimos 60 dias' }, agora: { cor: 'preto', modelo: 'Toyota Corolla' } } });
    const circulando = vs.filter((v) => v.circulouMin > 12);
    for (const [k, v] of circulando.slice(0, 2).entries()) add({ id: `sim-e3${k}`, tipo: 'veiculo_circulando', titulo: `Veículo circulando há ${Math.round(v.circulouMin)} min sem estacionar`, descricao: `Passou ${3 + k} vezes pelo setor ${v.setor} sem parar (limite 12 min).`, minuto: Math.round(v.entrada + v.circulouMin), camera: v.setor === 'E' || v.setor === 'F' ? 'est-patio-e' : 'est-patio-a', setor: v.setor, placa: v.placa, veiculo: { cor: v.cor, tipo: v.tipo, modelo: `${v.marca} ${v.modelo}` } });
    for (const k of [0, 1]) {
      const m = Math.round(620 + r() * Math.max(30, agoraMin - 640));
      add({ id: `sim-e4${k}`, tipo: 'pessoa_entre_carros', titulo: 'Pessoa rondando carros', descricao: k ? 'Parada há 2 min entre dois carros, abaixada junto à porta.' : 'Passou por 6 carros em 3 min, olhando pelas janelas.', minuto: m, camera: k ? 'est-patio-e' : 'est-patio-a', setor: k ? 'E' : 'A', placa: null, veiculo: null });
    }
    add({ id: 'sim-e5', tipo: 'veiculo_fechamento', titulo: 'Veículo no estacionamento após o fechamento', descricao: 'Carro parado no setor C às 23:40, 40 min depois do fechamento. Sem credencial de funcionário.', minuto: 5, camera: 'est-patio-a', setor: 'C', placa: placaAleatoria(r), veiculo: { cor: 'branco', tipo: 'carro', modelo: 'Hyundai HB20' } });
    for (const k of [0, 1, 2]) {
      const v = pega();
      add({ id: `sim-e6${k}`, tipo: 'vaga_especial', titulo: `Vaga ${k === 1 ? 'de idoso' : 'PCD'} ocupada sem credencial`, descricao: `Vaga ${k === 1 ? 'A-010' : k ? 'E-001' : 'A-001'} ocupada por veículo sem credencial cadastrada.`, minuto: Math.round(v.entrada + 3), camera: k === 2 ? 'est-patio-e' : 'est-patio-a', setor: k === 2 ? 'E' : 'A', placa: v.placa, veiculo: { cor: v.cor, tipo: v.tipo, modelo: `${v.marca} ${v.modelo}` } });
    }
  }
  return lista.sort((a, b) => b.minuto - a.minuto);
}

// ---------- doca ----------

export const FORNECEDORES = [
  { nome: 'Solar Coca-Cola', placa: 'PEX3F21' },
  { nome: 'Ambev', placa: 'QYA7B45' },
  { nome: 'BRF', placa: 'KLM2C88' },
  { nome: 'Nestlé', placa: 'PFR9A03' },
  { nome: 'Correios', placa: 'QHC4E67' },
  { nome: 'Transportadora Agreste', placa: 'PGT6D12' },
  { nome: 'Distribuidora Nordeste Moda', placa: 'QZK1H90' },
];

export type EventoDoca = { id: string; placa: string; fornecedor: string | null; tipo: TipoVeiculo; cor: CorVeiculo; chegada: number; inicio: number | null; fim: number | null };

export function docaDoDia(data: string, agoraMin: number): EventoDoca[] {
  const r = rng(`doca-${data}`);
  const lista: EventoDoca[] = [];
  let livreEm = 6 * 60;
  for (let i = 0; i < 26; i++) {
    const chegada = 6 * 60 + 20 + i * 34 + r() * 25;
    if (chegada > agoraMin) break;
    const f = r() < 0.9 ? FORNECEDORES[Math.floor(r() * FORNECEDORES.length)] : null;
    const inicio = Math.max(chegada, livreEm);
    const dur = 18 + r() * (r() < 0.1 ? 90 : 40);
    const fim = inicio + dur;
    livreEm = fim - (r() < 0.6 ? dur : 0); // duas docas: nem sempre há fila
    lista.push({ id: `doca-${i}`, placa: f?.placa ?? placaAleatoria(r), fornecedor: f?.nome ?? null, tipo: r() < 0.7 ? 'caminhao' : 'van', cor: r() < 0.7 ? 'branco' : 'prata', chegada, inicio: inicio <= agoraMin ? inicio : null, fim: fim <= agoraMin ? fim : null });
  }
  return lista;
}

// ---------- auditoria de receita ----------

export type Divergencia = { id: string; tipo: 'saida_sem_pagamento' | 'ticket_sem_entrada' | 'valor_divergente'; placa: string; cabine: string; minuto: number; valor: number; descricao: string };

export function auditoriaDoDia(data: string): { entradasCamera: number; tickets: number; pagos: number; isentos: number; divergencias: Divergencia[]; porCabine: { cabine: string; saidas: number; pagos: number; semPagamento: number }[] } {
  const vs = veiculosDoDia(data);
  const r = rng(`audit-${data}`);
  const saidas = vs.filter((v) => v.saida != null);
  const div: Divergencia[] = [];
  const porCabine = new Map<string, { saidas: number; pagos: number; semPagamento: number }>();
  for (const v of saidas) {
    const c = v.cabine ?? 'Cabine 1';
    const x = porCabine.get(c) ?? { saidas: 0, pagos: 0, semPagamento: 0 };
    x.saidas++;
    if (v.pago) x.pagos++;
    if (v.pago === false) {
      x.semPagamento++;
      div.push({ id: `d-${v.id}`, tipo: 'saida_sem_pagamento', placa: v.placa, cabine: c, minuto: v.saida!, valor: valorTicket(v.saida! - v.entrada), descricao: `Saiu pela ${v.cancelaSaida} sem ticket pago. Permanência de ${(Math.round(((v.saida! - v.entrada) / 60) * 10) / 10).toLocaleString('pt-BR')} h.` });
    }
    porCabine.set(c, x);
  }
  // Tickets com tempo menor que o visto pela câmera (troca de ticket).
  for (let k = 0; k < 3 && saidas.length; k++) {
    const v = saidas[Math.floor(r() * saidas.length)];
    const real = valorTicket(v.saida! - v.entrada);
    if (real > 8) div.push({ id: `dv-${k}`, tipo: 'valor_divergente', placa: v.placa, cabine: v.cabine ?? 'Cabine 1', minuto: v.saida!, valor: real - 8, descricao: `Câmera viu ${(Math.round((v.saida! - v.entrada) / 6) / 10).toLocaleString('pt-BR')} h de permanência; o ticket pago marca menos de 1 h.` });
  }
  const isentos = saidas.filter((v) => v.pago == null).length;
  return {
    entradasCamera: vs.length,
    tickets: vs.length - isentos - div.filter((d) => d.tipo === 'saida_sem_pagamento').length,
    pagos: saidas.filter((v) => v.pago).length,
    isentos,
    divergencias: div.sort((a, b) => b.minuto - a.minuto),
    porCabine: [...porCabine.entries()].map(([cabine, x]) => ({ cabine, ...x })).sort((a, b) => b.saidas - a.saidas),
  };
}

/** Tabela de exemplo: R$ 8 até 3 h, mais R$ 3 por hora adicional. */
export function valorTicket(min: number): number {
  if (min <= 15) return 0;
  return 8 + Math.max(0, Math.ceil((min - 180) / 60)) * 3;
}

export const fmtMin = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
