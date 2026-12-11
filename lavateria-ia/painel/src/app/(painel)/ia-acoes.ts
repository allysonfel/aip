'use server';

import { revalidatePath } from 'next/cache';
import { exigirAdmin } from '@/lib/auth';
import { sql } from '@/lib/db';

// Liga e pausa a IA. Só grava a vontade no banco; o supervisor do motor
// obedece em até 5 s (liga o motor ou para com segurança).

export async function ativarIA(horas: number) {
  const u = await exigirAdmin();
  const h = Number.isFinite(horas) ? Math.min(24, Math.max(0, horas)) : 4;
  const desligarEm = h > 0 ? new Date(Date.now() + h * 3600_000).toISOString() : null;
  await sql`UPDATE config SET valor = ${sql.json({ ativa: true, desde: new Date().toISOString(), desligar_em: desligarEm })} WHERE chave = 'ia'`;
  await sql`INSERT INTO config (chave, valor) VALUES ('ia_auto_desligar_h', ${sql.json(h)}) ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor`;
  await sql`INSERT INTO ia_registro (acao, usuario_id, usuario_nome, detalhe) VALUES ('ativar', ${u.id}, ${u.nome}, ${h > 0 ? `desligamento automático em ${h} h` : 'sem desligamento automático'})`;
  revalidatePath('/', 'layout');
}

export async function pausarIA() {
  const u = await exigirAdmin();
  await sql`UPDATE config SET valor = ${sql.json({ ativa: false, desde: new Date().toISOString(), desligar_em: null })} WHERE chave = 'ia'`;
  await sql`INSERT INTO ia_registro (acao, usuario_id, usuario_nome, detalhe) VALUES ('pausar', ${u.id}, ${u.nome}, 'pausado pelo painel')`;
  revalidatePath('/', 'layout');
}
