'use server';

import { revalidatePath } from 'next/cache';
import { registrarAuditoria } from '@/lib/auditoria';
import { sql } from '@/lib/db';
import { getSessaoAtual } from '@/lib/sessaoServidor';
import { obterModulos } from '@/lib/shopping/modulos';
import { podeVer } from '@/lib/shopping/permissoes';
import { criarAlerta, registrarEvento } from '@/lib/shopping/segurancaDb';

const txt = (v: unknown, max = 200) => String(v ?? '').trim().slice(0, max);
const FOTO = /^data:image\/(png|jpeg|webp);base64,/;

export type DescricaoFurto = { cimaTipo: string; cimaCor: string; baixoTipo: string; baixoCor: string; bone: string; mochila: string; genero: string; idade: string; texto: string };

/** Lojista aperta "Avisar furto": avisa a Segurança, busca a pessoa e põe as saídas em atenção. */
export async function enviarFurto(f: { lojaId: number; oQue: string; horario: string; descricao: DescricaoFurto; foto: string | null }): Promise<{ ok: true } | { ok: false; erro: string }> {
  const eu = await getSessaoAtual();
  if (!eu || eu.trocarSenha) return { ok: false, erro: 'Entre de novo.' };
  const ehLojista = eu.role === 'LOJISTA';
  if (!ehLojista && !podeVer(eu, 'seg-furtos')) return { ok: false, erro: 'Sem permissão.' };
  const lojaId = ehLojista ? eu.lojaId : f.lojaId;
  const [loja] = await sql<{ id: number; nome: string; piso: string }[]>`SELECT id, nome, piso FROM shopping_lojas WHERE id = ${lojaId ?? 0} AND empresa_id = ${eu.empresaId} AND ativa`;
  if (!loja) return { ok: false, erro: 'Loja não encontrada. Fale com a administração do shopping.' };
  const oQue = txt(f.oQue, 200);
  if (!oQue) return { ok: false, erro: 'Conte o que aconteceu.' };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(f.horario)) return { ok: false, erro: 'Informe o horário.' };
  if (f.foto && (!FOTO.test(f.foto) || f.foto.length > 900_000)) return { ok: false, erro: 'Foto: JPG, PNG ou WebP de até 600 KB.' };
  const d = Object.fromEntries(Object.entries(f.descricao ?? {}).map(([k, v]) => [k, txt(v, k === 'texto' ? 300 : 30)])) as DescricaoFurto;
  const resumo = [d.genero, d.idade && `${d.idade} anos`, [d.cimaTipo, d.cimaCor].filter(Boolean).join(' '), [d.baixoTipo, d.baixoCor].filter(Boolean).join(' '), d.bone === 'sim' && 'boné', d.mochila === 'sim' && 'mochila ou bolsa', d.texto].filter(Boolean).join(', ');
  const cfg = await obterModulos(eu.empresaId);
  // Horário informado (hoje, fuso de Caruaru).
  const hoje = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const ocorrido = new Date(`${hoje}T${f.horario}:00-03:00`);

  const [furto] = await sql<{ id: number }[]>`
    INSERT INTO seg_furtos (empresa_id, loja_id, usuario_id, o_que, ocorrido_em, descricao, foto, status, atencao_ate)
    VALUES (${eu.empresaId}, ${loja.id}, ${eu.id}, ${oQue}, ${ocorrido}, ${sql.json(d as never)}, ${f.foto}, 'em_busca', now() + make_interval(mins => ${cfg.limites.furtoAtencaoMin}))
    RETURNING id
  `;
  const alertaId = await criarAlerta(
    eu.empresaId,
    { tipo: 'furto', origem: 'lojista', titulo: `Furto na ${loja.nome}: ${oQue}`, descricao: `Às ${f.horario}. Pessoa: ${resumo || 'sem descrição'}.`, foto: f.foto, local: { andar: loja.piso, nome: loja.nome }, dados: { furto_id: furto.id, descricao: d, lojista: eu.nome } },
    eu.id
  );
  await sql`UPDATE seg_furtos SET alerta_id = ${alertaId} WHERE id = ${furto.id}`;
  await registrarEvento(eu.empresaId, alertaId, 'busca_automatica', null, 'Câmeras próximas', null, { nota: `Busca de pessoas com a descrição, últimos ${cfg.limites.furtoJanelaMin} min` });
  await registrarEvento(eu.empresaId, alertaId, 'saidas_em_atencao', null, 'Câmeras das saídas', null, { nota: `por ${cfg.limites.furtoAtencaoMin} min` });
  await registrarAuditoria({ empresaId: eu.empresaId, usuarioId: eu.id, acao: 'furto_avisado', detalhes: { furtoId: furto.id, loja: loja.nome } });
  revalidatePath('/shopping-caruaru/lojista');
  revalidatePath('/shopping-caruaru/seguranca', 'layout');
  return { ok: true };
}
