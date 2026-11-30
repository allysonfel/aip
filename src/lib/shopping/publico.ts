import 'server-only';
import { sql } from '../db';
import { obterModulos } from './modulos';
import { passagensDoDia } from './estacionamentoDb';

// Páginas públicas do estacionamento (sem login): sempre do shopping cadastrado.
export async function empresaDoShopping(): Promise<number | null> {
  const [l] = await sql<{ empresa_id: number }[]>`SELECT empresa_id FROM configuracoes_shopping ORDER BY empresa_id LIMIT 1`;
  return l?.empresa_id ?? null;
}

export async function dadosPublicos() {
  const emp = await empresaDoShopping();
  if (!emp) return null;
  const cfg = await obterModulos(emp);
  const data = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const veiculos = await passagensDoDia(emp, data);
  return { emp, cfg, data, veiculos };
}
