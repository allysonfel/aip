'use server';

import { sql } from '@/lib/db';
import { normalizarPlaca, placaValida } from '@/lib/shopping/placas';
import { empresaDoShopping } from '@/lib/shopping/publico';
import { obterModulos } from '@/lib/shopping/modulos';

/** Procura UMA placa completa no estacionamento agora. Nunca devolve listas nem foto. */
export async function localizarPlaca(p: string): Promise<{ setor: string; vaga: number; entrada: number } | null> {
  const placa = normalizarPlaca(p);
  if (!placaValida(placa)) return null;
  const emp = await empresaDoShopping();
  if (!emp || !(await obterModulos(emp)).estac.ondepareiAtivo) return null;
  const [l] = await sql<{ setor: string | null; entrada: Date }[]>`
    SELECT setor, entrada FROM est_passagens
    WHERE empresa_id = ${emp} AND placa = ${placa} AND saida IS NULL AND entrada > now() - interval '18 hours'
    ORDER BY entrada DESC LIMIT 1
  `;
  if (!l?.setor) return null;
  const x = new Date(l.entrada.getTime() - 3 * 3600000);
  return { setor: l.setor, vaga: 0, entrada: x.getUTCHours() * 60 + x.getUTCMinutes() };
}
