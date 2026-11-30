import 'server-only';
import { sql } from '../db';
import type { Veiculo } from './simEstacionamento';

// Leituras reais do estacionamento (gravadas pelo motor em est_passagens),
// no mesmo formato da simulação, para as telas usarem o mesmo desenho.

const minutoBR = (d: Date) => {
  const x = new Date(d.getTime() - 3 * 3600000);
  return x.getUTCHours() * 60 + x.getUTCMinutes() + x.getUTCSeconds() / 60;
};

export async function passagensDoDia(empresaId: number, data: string): Promise<Veiculo[]> {
  const linhas = await sql<{ id: string; placa_hash: string; placa: string | null; tipo: string | null; cor: string | null; modelo: string | null; camera: string | null; setor: string | null; entrada: Date; saida: Date | null }[]>`
    SELECT id::text, placa_hash, placa, tipo, cor, modelo, camera, setor, entrada, saida FROM est_passagens
    WHERE empresa_id = ${empresaId} AND (entrada AT TIME ZONE 'America/Recife')::date = ${data}::date
    ORDER BY entrada LIMIT 20000
  `;
  const vistos = await sql<{ placa_hash: string }[]>`
    SELECT DISTINCT placa_hash FROM est_passagens WHERE empresa_id = ${empresaId}
      AND entrada < ${data}::date AND entrada > ${data}::date - interval '60 days'
      AND placa_hash IN ${sql(linhas.length ? linhas.map((l) => l.placa_hash) : [''])}
  `;
  const freq = new Set(vistos.map((v) => v.placa_hash));
  return linhas.map((l) => {
    const [marca, ...resto] = (l.modelo ?? '').split(' ');
    return {
      id: l.id, placa: l.placa ?? l.placa_hash, frequente: freq.has(l.placa_hash), tipo: (l.tipo as Veiculo['tipo']) ?? 'carro', cor: (l.cor as Veiculo['cor']) ?? 'prata',
      marca: marca || '?', modelo: resto.join(' ') || '?', setor: l.setor ?? '?', vaga: 0, entrada: minutoBR(l.entrada), saida: l.saida ? minutoBR(l.saida) : null,
      cancelaEntrada: l.camera ?? '?', cancelaSaida: null, ocupantes: 0, pago: null, cabine: null, circulouMin: 0,
    };
  });
}

export async function recorrenciaDb(empresaId: number, dias: number) {
  const linhas = await sql<{ n: number }[]>`
    SELECT count(DISTINCT (entrada AT TIME ZONE 'America/Recife')::date)::int AS n FROM est_passagens
    WHERE empresa_id = ${empresaId} AND entrada > now() - make_interval(days => ${dias}) GROUP BY placa_hash
  `;
  const v = linhas.map((l) => l.n);
  const recorrentes = v.filter((n) => n > 1).length;
  return {
    total: v.length,
    recorrentes,
    novos: v.length - recorrentes,
    visitasPorRecorrente: recorrentes ? v.filter((n) => n > 1).reduce((s, n) => s + n, 0) / recorrentes : 0,
    porFrequencia: [
      { rotulo: '1 visita', valor: v.filter((n) => n === 1).length },
      { rotulo: '2 visitas', valor: v.filter((n) => n === 2).length },
      { rotulo: '3 a 4', valor: v.filter((n) => n >= 3 && n <= 4).length },
      { rotulo: '5 ou mais', valor: v.filter((n) => n >= 5).length },
    ],
  };
}

export async function totalLeituras(empresaId: number): Promise<{ total: number; ultima: Date | null }> {
  const [l] = await sql<{ total: number; ultima: Date | null }[]>`SELECT count(*)::int AS total, max(entrada) AS ultima FROM est_passagens WHERE empresa_id = ${empresaId}`;
  return l;
}
