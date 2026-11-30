'use server';

import { revalidatePath } from 'next/cache';
import { registrarAuditoria } from '@/lib/auditoria';
import { sql } from '@/lib/db';
import { exigirAbaAcao } from '@/lib/sessaoServidor';
import { obterModulos, salvarModulos } from '@/lib/shopping/modulos';
import type { CameraEstac, LimitesEstac, SetorEstac, VagaEspecial } from '@/lib/shopping/modulosTipos';
import { normalizarPlaca, placaValida } from '@/lib/shopping/placas';

type R = { ok: true; n?: number } | { ok: false; erro: string };
const S = '/shopping-caruaru/estacionamento';
const txt = (v: unknown, max = 120) => String(v ?? '').trim().slice(0, max);
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const CATEGORIAS = ['lojista', 'funcionario', 'fornecedor', 'vip', 'pcd', 'idoso', 'limpeza', 'seguranca', 'manutencao'];

export async function cadastrarPlaca(p: { lista: 'alerta' | 'liberado'; placa: string; categoria: string; nome: string; motivo: string; validade: string; inicio: string; fim: string; dias: number[] }): Promise<R> {
  const eu = await exigirAbaAcao(p.lista === 'alerta' ? 'est-seguranca' : 'est-cliente');
  const placa = normalizarPlaca(p.placa);
  if (!placaValida(placa)) return { ok: false, erro: 'Placa inválida (ex.: ABC1D23 ou ABC1234).' };
  if (p.lista === 'alerta' && !txt(p.motivo)) return { ok: false, erro: 'Informe o motivo.' };
  if (p.lista === 'liberado' && !CATEGORIAS.includes(p.categoria)) return { ok: false, erro: 'Escolha a categoria.' };
  if (p.validade && !/^\d{4}-\d{2}-\d{2}$/.test(p.validade)) return { ok: false, erro: 'Validade inválida.' };
  const horario = p.lista === 'liberado' && HORA.test(p.inicio) && HORA.test(p.fim) ? { inicio: p.inicio, fim: p.fim, dias: (p.dias ?? []).filter((d) => d >= 0 && d <= 6) } : null;
  await sql`
    INSERT INTO est_placas (empresa_id, lista, placa, categoria, nome, motivo, validade, horario, criado_por)
    VALUES (${eu.empresaId}, ${p.lista}, ${placa}, ${p.lista === 'liberado' ? p.categoria : null}, ${txt(p.nome, 80) || null}, ${txt(p.motivo, 300) || null}, ${p.validade || null}, ${horario ? sql.json(horario) : null}, ${eu.id})
  `;
  await registrarAuditoria({ empresaId: eu.empresaId, usuarioId: eu.id, acao: 'placa_cadastrada', detalhes: { lista: p.lista, placa: `${placa.slice(0, 3)}***` } });
  revalidatePath(S, 'layout');
  return { ok: true };
}

export async function removerPlaca(id: number, lista: 'alerta' | 'liberado'): Promise<R> {
  const eu = await exigirAbaAcao(lista === 'alerta' ? 'est-seguranca' : 'est-cliente');
  await sql`UPDATE est_placas SET removido_em = now() WHERE id = ${id} AND empresa_id = ${eu.empresaId} AND removido_em IS NULL`;
  await registrarAuditoria({ empresaId: eu.empresaId, usuarioId: eu.id, acao: 'placa_removida', detalhes: { id, lista } });
  revalidatePath(S, 'layout');
  return { ok: true };
}

/** CSV de tickets: ticket;placa;entrada;saida;cabine;valor;pago (separador ; ou ,). */
export async function importarTickets(csv: string): Promise<R> {
  const eu = await exigirAbaAcao('est-auditoria');
  if (csv.length > 5_000_000) return { ok: false, erro: 'Arquivo grande demais (até 5 MB).' };
  const linhas = csv.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (linhas.length < 2) return { ok: false, erro: 'O arquivo precisa do cabeçalho e de pelo menos uma linha.' };
  const sep = linhas[0].includes(';') ? ';' : ',';
  const cab = linhas[0].toLowerCase().split(sep).map((c) => c.trim());
  const col = (n: string) => cab.indexOf(n);
  for (const n of ['ticket', 'entrada', 'saida', 'pago']) if (col(n) < 0) return { ok: false, erro: `Coluna "${n}" não encontrada. Use o modelo.` };
  const data = (v: string) => {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})[ T](\d{2}):(\d{2})/.exec(v.trim()) ?? null;
    if (m) return new Date(`${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:00-03:00`);
    const d = new Date(v.trim());
    return Number.isNaN(d.getTime()) ? null : d;
  };
  const lote = `lote-${Date.now().toString(36)}`;
  const linhasOk: { ticket: string; placa: string | null; entrada: Date | null; saida: Date | null; cabine: string | null; valor: number | null; pago: boolean }[] = [];
  for (const l of linhas.slice(1, 50001)) {
    const c = l.split(sep);
    const g = (n: string) => (col(n) >= 0 ? (c[col(n)] ?? '').trim() : '');
    if (!g('ticket')) continue;
    const placa = normalizarPlaca(g('placa'));
    linhasOk.push({ ticket: g('ticket').slice(0, 40), placa: placaValida(placa) ? placa : null, entrada: data(g('entrada')), saida: data(g('saida')), cabine: g('cabine').slice(0, 40) || null, valor: Number(g('valor').replace(',', '.')) || null, pago: /^(s|sim|1|true|pago)$/i.test(g('pago')) });
  }
  if (!linhasOk.length) return { ok: false, erro: 'Nenhuma linha válida.' };
  for (let i = 0; i < linhasOk.length; i += 1000) {
    const parte = linhasOk.slice(i, i + 1000).map((x) => ({ empresa_id: eu.empresaId, lote, ...x, importado_por: eu.id }));
    await sql`INSERT INTO est_tickets ${sql(parte, 'empresa_id', 'lote', 'ticket', 'placa', 'entrada', 'saida', 'cabine', 'valor', 'pago', 'importado_por')}`;
  }
  await registrarAuditoria({ empresaId: eu.empresaId, usuarioId: eu.id, acao: 'tickets_importados', detalhes: { lote, linhas: linhasOk.length } });
  revalidatePath(`${S}/auditoria`);
  return { ok: true, n: linhasOk.length };
}

export async function salvarEstacionamento(p: { setores?: SetorEstac[]; cameras?: CameraEstac[]; vagasEspeciais?: VagaEspecial[]; limites?: LimitesEstac; painelEntradaAtivo?: boolean; ondepareiAtivo?: boolean; docaAbre?: string; docaFecha?: string }): Promise<R> {
  const eu = await exigirAbaAcao(p.painelEntradaAtivo !== undefined || p.ondepareiAtivo !== undefined || p.vagasEspeciais ? 'est-cliente' : 'est-config');
  const atual = (await obterModulos(eu.empresaId)).estac;
  const novo = { ...atual };
  if (p.setores) {
    if (!p.setores.length || p.setores.length > 30) return { ok: false, erro: 'De 1 a 30 setores.' };
    novo.setores = p.setores.map((s, i) => ({ id: txt(s.id, 8) || String.fromCharCode(65 + i), nome: txt(s.nome, 40) || `Setor ${i + 1}`, piso: s.piso === 'e50' ? 'e50' : 'externo', vagas: Math.max(1, Math.min(5000, Math.round(Number(s.vagas) || 0))), x: s.x, y: s.y, w: s.w, h: s.h }));
  }
  if (p.cameras) novo.cameras = p.cameras.slice(0, 80).map((c) => ({ id: txt(c.id, 40), nome: txt(c.nome, 60), papel: (['entrada', 'saida', 'setor', 'doca'] as const).includes(c.papel) ? c.papel : 'setor', setor: c.setor ? txt(c.setor, 8) : null, cancela: c.cancela ? txt(c.cancela, 30) : null, desenho: c.desenho }));
  if (p.vagasEspeciais) novo.vagasEspeciais = p.vagasEspeciais.slice(0, 200).map((v, i) => ({ id: txt(v.id, 20) || `v${i}`, setor: txt(v.setor, 8), tipo: v.tipo === 'idoso' ? 'idoso' : 'pcd', numero: txt(v.numero, 12) }));
  if (p.limites) {
    const n = (v: unknown, min: number, max: number, d: number) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : d);
    novo.limites = { circulandoMin: n(p.limites.circulandoMin, 2, 120, atual.limites.circulandoMin), paradoEntreCarrosS: n(p.limites.paradoEntreCarrosS, 10, 1800, atual.limites.paradoEntreCarrosS), carrosRondados: n(p.limites.carrosRondados, 2, 30, atual.limites.carrosRondados), docaMaxMin: n(p.limites.docaMaxMin, 5, 480, atual.limites.docaMaxMin), retencaoDias: n(p.limites.retencaoDias, 1, 180, atual.limites.retencaoDias) };
  }
  if (p.painelEntradaAtivo !== undefined) novo.painelEntradaAtivo = !!p.painelEntradaAtivo;
  if (p.ondepareiAtivo !== undefined) novo.ondepareiAtivo = !!p.ondepareiAtivo;
  if (p.docaAbre && HORA.test(p.docaAbre)) novo.docaAbre = p.docaAbre;
  if (p.docaFecha && HORA.test(p.docaFecha)) novo.docaFecha = p.docaFecha;
  await salvarModulos(eu.empresaId, { estac: novo });
  await registrarAuditoria({ empresaId: eu.empresaId, usuarioId: eu.id, acao: 'estacionamento_alterado', detalhes: { campos: Object.keys(p) } });
  revalidatePath(S, 'layout');
  return { ok: true };
}
