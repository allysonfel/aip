'use server';

import { revalidatePath } from 'next/cache';
import { registrarAuditoria } from '@/lib/auditoria';
import { hashSenha, validarSenha } from '@/lib/auth';
import { sql } from '@/lib/db';
import { loginEmUso } from '@/lib/usuarios';
import { exigirAbaAcao } from '@/lib/sessaoServidor';

type R = { ok: true } | { ok: false; erro: string };
const txt = (v: unknown, max = 80) => String(v ?? '').trim().slice(0, max);

export async function salvarLoja(l: { id?: number; nome: string; piso: string; luc: string; ativa: boolean }): Promise<R> {
  const eu = await exigirAbaAcao('configuracoes');
  const nome = txt(l.nome);
  if (!nome) return { ok: false, erro: 'Informe o nome da loja.' };
  const piso = l.piso === 'P1' ? 'P1' : 'T';
  try {
    if (l.id) await sql`UPDATE shopping_lojas SET nome = ${nome}, piso = ${piso}, luc = ${txt(l.luc, 20) || null}, ativa = ${!!l.ativa} WHERE id = ${l.id} AND empresa_id = ${eu.empresaId}`;
    else await sql`INSERT INTO shopping_lojas (empresa_id, nome, piso, luc) VALUES (${eu.empresaId}, ${nome}, ${piso}, ${txt(l.luc, 20) || null})`;
  } catch {
    return { ok: false, erro: 'Já existe uma loja com esse nome.' };
  }
  await registrarAuditoria({ empresaId: eu.empresaId, usuarioId: eu.id, acao: 'loja_salva', detalhes: { nome } });
  revalidatePath('/shopping-caruaru/configuracoes');
  return { ok: true };
}

/** Lojista: usuário que só abre a página do botão de furto da própria loja. */
export async function salvarLojista(u: { id?: number; nome: string; username: string; senha?: string; lojaId: number; ativo: boolean }): Promise<R> {
  const eu = await exigirAbaAcao('configuracoes');
  const nome = txt(u.nome);
  const username = txt(u.username, 40).toLowerCase();
  if (!nome || !/^[a-z0-9._-]{3,40}$/.test(username)) return { ok: false, erro: 'Nome e usuário (3 a 40 letras, números, ponto ou traço).' };
  const [loja] = await sql`SELECT id FROM shopping_lojas WHERE id = ${u.lojaId} AND empresa_id = ${eu.empresaId}`;
  if (!loja) return { ok: false, erro: 'Escolha a loja.' };
  if (await loginEmUso(username, u.id)) return { ok: false, erro: 'Esse usuário já existe.' };
  if (!u.id || u.senha) {
    const e = validarSenha(u.senha ?? '');
    if (e) return { ok: false, erro: e };
  }
  try {
    if (u.id) {
      await sql`
        UPDATE usuarios SET nome = ${nome}, username = ${username}, loja_id = ${u.lojaId}, ativo = ${!!u.ativo}
          ${u.senha ? sql`, senha_hash = ${await hashSenha(u.senha)}, trocar_senha = true` : sql``}
        WHERE id = ${u.id} AND empresa_id = ${eu.empresaId} AND role = 'LOJISTA'`;
    } else {
      await sql`
        INSERT INTO usuarios (empresa_id, username, senha_hash, nome, role, abas, admin_geral, trocar_senha, loja_id)
        VALUES (${eu.empresaId}, ${username}, ${await hashSenha(u.senha!)}, ${nome}, 'LOJISTA', '{}', false, true, ${u.lojaId})`;
    }
  } catch {
    return { ok: false, erro: 'Esse usuário já existe.' };
  }
  await registrarAuditoria({ empresaId: eu.empresaId, usuarioId: eu.id, acao: 'lojista_salvo', detalhes: { username, lojaId: u.lojaId } });
  revalidatePath('/shopping-caruaru/configuracoes');
  return { ok: true };
}
