import 'server-only';
import { sql } from '../db';
import { mesclarConfig, type ConfigModulos } from './modulosTipos';

// Configuração dos módulos Segurança e Estacionamento (JSON por empresa).

export async function obterModulos(empresaId: number): Promise<ConfigModulos> {
  const [l] = await sql<{ dados: Partial<ConfigModulos> }[]>`SELECT dados FROM shopping_modulos WHERE empresa_id = ${empresaId}`;
  return mesclarConfig(l?.dados);
}

/** Grava só as chaves enviadas (as outras continuam como estavam). */
export async function salvarModulos(empresaId: number, parte: Partial<ConfigModulos>): Promise<void> {
  await sql`
    INSERT INTO shopping_modulos (empresa_id, dados) VALUES (${empresaId}, ${sql.json(parte as never)})
    ON CONFLICT (empresa_id) DO UPDATE SET dados = shopping_modulos.dados || EXCLUDED.dados, atualizado_em = now()
  `;
}
