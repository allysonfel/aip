'use server';

import { revalidatePath } from 'next/cache';
import { registrarAuditoria } from '@/lib/auditoria';
import { sql } from '@/lib/db';
import { exigirAbaAcao } from '@/lib/sessaoServidor';
import { obterModulos, salvarModulos } from '@/lib/shopping/modulos';
import type { AreaCerca, Autoridade, ExcecaoCerca, RegraAviso, Responsavel } from '@/lib/shopping/modulosTipos';
import { criarAlerta, mudarStatusAlerta, registrarEvento } from '@/lib/shopping/segurancaDb';
import { TIPOS_ALERTA, TIPOS_IDS, type Canal, type StatusAlerta, type TipoAlerta } from '@/lib/shopping/tiposAlerta';

type R = { ok: true; id?: number } | { ok: false; erro: string };
const S = '/shopping-caruaru';
const STATUS: StatusAlerta[] = ['novo', 'em_atendimento', 'confirmado', 'descartado', 'encerrado'];
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const FOTO = /^data:image\/(png|jpeg|webp);base64,/;
const FOTO_MAX = 700_000;
const txt = (v: unknown, max = 300) => String(v ?? '').trim().slice(0, max);

// ---------- central de alertas ----------

export async function mudarStatus(id: number, status: StatusAlerta, nota?: string): Promise<R> {
  const eu = await exigirAbaAcao('seg-alertas');
  if (!STATUS.includes(status)) return { ok: false, erro: 'Situação inválida.' };
  await mudarStatusAlerta(eu.empresaId, id, status, eu.id, nota ? txt(nota, 500) : null);
  revalidatePath(`${S}/seguranca`, 'layout');
  return { ok: true };
}

/** "Acionar autoridade": registra para quem foi o resumo e por qual canal. */
export async function registrarAcionamento(alertaId: number | null, autoridade: string, canal: 'telefone' | 'whatsapp' | 'email' | 'copia', resumo: string): Promise<R> {
  const eu = await exigirAbaAcao('seg-alertas');
  await registrarEvento(eu.empresaId, alertaId, 'autoridade_acionada', canal, txt(autoridade, 80), eu.id, { resumo: txt(resumo, 1200) });
  await registrarAuditoria({ empresaId: eu.empresaId, usuarioId: eu.id, acao: 'autoridade_acionada', detalhes: { alertaId, autoridade, canal } });
  revalidatePath(`${S}/seguranca`, 'layout');
  return { ok: true };
}

/** Alerta de teste: confere se os avisos e o escalonamento estão chegando. */
export async function enviarAlertaTeste(tipo: TipoAlerta): Promise<R> {
  const eu = await exigirAbaAcao('seg-avisos');
  if (!TIPOS_IDS.includes(tipo)) return { ok: false, erro: 'Tipo inválido.' };
  const id = await criarAlerta(eu.empresaId, { tipo, origem: 'teste', titulo: `Teste: ${TIPOS_ALERTA[tipo].nome}`, descricao: `Alerta de teste enviado por ${eu.nome}. Pode encerrar.` }, eu.id);
  revalidatePath(`${S}/seguranca`, 'layout');
  return { ok: true, id };
}

// ---------- busca de pessoas ----------

export async function abrirBusca(b: { crianca: boolean; texto: string; filtros: Record<string, unknown>; alertarTodos: boolean }): Promise<R> {
  const eu = await exigirAbaAcao('busca-pessoas');
  const texto = txt(b.texto, 400) || 'sem descrição em texto';
  const id = await criarAlerta(
    eu.empresaId,
    {
      tipo: b.crianca ? 'busca_crianca' : 'busca_adulto',
      origem: 'busca',
      titulo: b.crianca ? `Criança perdida: ${texto}` : `Busca de pessoa: ${texto}`,
      descricao: b.crianca ? 'Prioridade máxima. Todas as equipes avisadas e câmeras das saídas em atenção até a criança ser encontrada.' : 'Busca aberta pela Segurança.',
      dados: { filtros: b.filtros, aberta_por: eu.nome },
      prioridade: b.crianca ? 1 : 2,
    },
    eu.id
  );
  if (b.crianca || b.alertarTodos) await registrarEvento(eu.empresaId, id, 'todas_equipes', 'painel', 'Todas as equipes', eu.id);
  if (b.crianca) await registrarEvento(eu.empresaId, id, 'saidas_em_atencao', null, 'Câmeras das saídas', eu.id, { ate: 'encontrada' });
  await registrarAuditoria({ empresaId: eu.empresaId, usuarioId: eu.id, acao: 'busca_pessoa', detalhes: { alertaId: id, crianca: b.crianca, texto } });
  revalidatePath(`${S}/seguranca`, 'layout');
  return { ok: true, id };
}

export async function encerrarBusca(id: number, encontrada: boolean, nota: string): Promise<R> {
  const eu = await exigirAbaAcao('busca-pessoas');
  await mudarStatusAlerta(eu.empresaId, id, 'encerrado', eu.id, `${encontrada ? 'Pessoa encontrada' : 'Busca encerrada sem encontrar'}${nota ? `: ${txt(nota, 300)}` : ''}`);
  await registrarEvento(eu.empresaId, id, 'saidas_liberadas', null, 'Câmeras das saídas', eu.id);
  revalidatePath(`${S}/seguranca`, 'layout');
  return { ok: true };
}

// ---------- lista de restrição ----------

export async function cadastrarRestricao(f: { nome: string; bo: string; motivo: string; data: string; validadeMeses: number; foto: string }): Promise<R> {
  const eu = await exigirAbaAcao('seg-restricao');
  const bo = txt(f.bo, 40);
  const motivo = txt(f.motivo, 300);
  if (!bo) return { ok: false, erro: 'O número do boletim de ocorrência é obrigatório.' };
  if (!motivo) return { ok: false, erro: 'Informe o motivo.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.data)) return { ok: false, erro: 'Informe a data da ocorrência.' };
  if (!FOTO.test(f.foto) || f.foto.length > FOTO_MAX) return { ok: false, erro: 'Foto obrigatória: JPG, PNG ou WebP de até 500 KB.' };
  const meses = Math.min(24, Math.max(1, Math.round(f.validadeMeses || 12)));
  const [l] = await sql<{ id: number }[]>`
    INSERT INTO seg_restricao (empresa_id, nome, bo, motivo, foto, data_ocorrencia, validade, criado_por)
    VALUES (${eu.empresaId}, ${txt(f.nome, 80) || null}, ${bo}, ${motivo}, ${f.foto}, ${f.data}, (CURRENT_DATE + make_interval(months => ${meses}))::date, ${eu.id})
    RETURNING id
  `;
  await registrarAuditoria({ empresaId: eu.empresaId, usuarioId: eu.id, acao: 'restricao_cadastrada', detalhes: { id: l.id, bo, meses } });
  revalidatePath(`${S}/seguranca/restricao`);
  return { ok: true, id: l.id };
}

export async function removerRestricao(id: number, motivo: string): Promise<R> {
  const eu = await exigirAbaAcao('seg-restricao');
  if (!txt(motivo)) return { ok: false, erro: 'Informe o motivo da remoção.' };
  await sql`UPDATE seg_restricao SET removido_em = now(), removido_por = ${eu.id}, remocao_motivo = ${txt(motivo)}, foto = '' WHERE id = ${id} AND empresa_id = ${eu.empresaId} AND removido_em IS NULL`;
  await registrarAuditoria({ empresaId: eu.empresaId, usuarioId: eu.id, acao: 'restricao_removida', detalhes: { id, motivo: txt(motivo) } });
  revalidatePath(`${S}/seguranca/restricao`);
  return { ok: true };
}

/** A Segurança confirma ou descarta um possível reconhecimento. Nada é automático. */
export async function decidirReconhecimento(alertaId: number, confirmar: boolean, nota: string): Promise<R> {
  const eu = await exigirAbaAcao('seg-restricao');
  await mudarStatusAlerta(eu.empresaId, alertaId, confirmar ? 'confirmado' : 'descartado', eu.id, txt(nota, 300) || null);
  await registrarAuditoria({ empresaId: eu.empresaId, usuarioId: eu.id, acao: 'restricao_decisao', detalhes: { alertaId, confirmar } });
  revalidatePath(`${S}/seguranca/restricao`);
  return { ok: true };
}

// ---------- cerca digital ----------

export async function salvarCerca(areas: AreaCerca[], excecoes: ExcecaoCerca[]): Promise<R> {
  const eu = await exigirAbaAcao('seg-cerca');
  if (!Array.isArray(areas) || areas.length > 60) return { ok: false, erro: 'No máximo 60 áreas.' };
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= -50 && v <= 1050;
  const limpas: AreaCerca[] = [];
  for (const a of areas) {
    if (!['perimetro', 'acesso', 'emergencia', 'doca', 'estacionamento'].includes(a.tipo) || !['T', 'P1'].includes(a.andar)) return { ok: false, erro: 'Área inválida.' };
    if (!Array.isArray(a.pontos) || a.pontos.length < 3 || a.pontos.length > 80 || !a.pontos.every((p) => Array.isArray(p) && num(p[0]) && num(p[1]))) return { ok: false, erro: `"${a.nome}": precisa de 3 a 80 pontos.` };
    if (!HORA.test(a.fecha) || !HORA.test(a.abre)) return { ok: false, erro: `"${a.nome}": horários no formato HH:MM.` };
    limpas.push({ id: txt(a.id, 40) || `a${limpas.length}`, nome: txt(a.nome, 60) || 'Área', tipo: a.tipo, andar: a.andar, pontos: a.pontos.map(([x, y]) => [Math.round(x), Math.round(y)]), fecha: a.fecha, abre: a.abre, ativa: !!a.ativa });
  }
  const exc: ExcecaoCerca[] = [];
  for (const e of excecoes ?? []) {
    if (!['limpeza', 'seguranca', 'manutencao'].includes(e.equipe) || !HORA.test(e.inicio) || !HORA.test(e.fim)) return { ok: false, erro: 'Exceção inválida.' };
    exc.push({ id: txt(e.id, 40), nome: txt(e.nome, 60) || 'Equipe', equipe: e.equipe, areas: (e.areas ?? []).map((x) => txt(x, 40)), inicio: e.inicio, fim: e.fim, dias: (e.dias ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) });
  }
  await salvarModulos(eu.empresaId, { cerca: limpas, excecoes: exc });
  await registrarAuditoria({ empresaId: eu.empresaId, usuarioId: eu.id, acao: 'cerca_alterada', detalhes: { areas: limpas.length, excecoes: exc.length } });
  revalidatePath(`${S}/seguranca/cerca`);
  return { ok: true };
}

// ---------- avisos ----------

const CANAIS: Canal[] = ['painel', 'celular', 'whatsapp', 'email', 'sms'];

export async function salvarAvisos(responsaveis: Responsavel[], regras: Record<string, RegraAviso>, autoridades: Autoridade[]): Promise<R> {
  const eu = await exigirAbaAcao('seg-avisos');
  if (!responsaveis.length || responsaveis.length > 20) return { ok: false, erro: 'Cadastre de 1 a 20 responsáveis.' };
  const resp = responsaveis.map((r, i) => ({ id: txt(r.id, 40) || `r${i}`, nome: txt(r.nome, 60) || 'Responsável', cargo: txt(r.cargo, 60), telefone: txt(r.telefone, 30), whatsapp: txt(r.whatsapp, 30), email: txt(r.email, 120) }));
  const ids = new Set(resp.map((r) => r.id));
  const reg = {} as Record<TipoAlerta, RegraAviso>;
  for (const t of TIPOS_IDS) {
    const r = regras[t];
    if (!r) continue;
    const min = Math.round(Number(r.escalonarMin));
    if (!Number.isFinite(min) || min < 1 || min > 120) return { ok: false, erro: `${TIPOS_ALERTA[t].nome}: escalonamento de 1 a 120 minutos.` };
    reg[t] = { ativo: !!r.ativo, canais: r.canais.filter((c) => CANAIS.includes(c)), destinatarios: r.destinatarios.filter((d) => ids.has(d)), escalonarMin: min };
  }
  const aut = autoridades.slice(0, 10).map((a, i) => ({ id: txt(a.id, 40) || `a${i}`, nome: txt(a.nome, 60) || 'Contato', telefone: txt(a.telefone, 30), whatsapp: txt(a.whatsapp, 30), email: txt(a.email, 120) }));
  await salvarModulos(eu.empresaId, { responsaveis: resp, regras: reg, autoridades: aut });
  await registrarAuditoria({ empresaId: eu.empresaId, usuarioId: eu.id, acao: 'avisos_alterados' });
  revalidatePath(`${S}/seguranca/avisos`);
  return { ok: true };
}

export async function salvarLimitesSeguranca(l: Record<string, unknown>): Promise<R> {
  const eu = await exigirAbaAcao('seg-avisos');
  const atual = (await obterModulos(eu.empresaId)).limites;
  const n = (v: unknown, min: number, max: number, padrao: number) => {
    const x = Number(v);
    return Number.isFinite(x) ? Math.min(max, Math.max(min, x)) : padrao;
  };
  const p = (l.permanenciaMin ?? {}) as Record<string, unknown>;
  await salvarModulos(eu.empresaId, {
    limites: {
      rondaVoltas: n(l.rondaVoltas, 2, 10, atual.rondaVoltas),
      rondaJanelaMin: n(l.rondaJanelaMin, 2, 60, atual.rondaJanelaMin),
      permanenciaMin: { servico: n(p.servico, 1, 120, atual.permanenciaMin.servico), emergencia: n(p.emergencia, 1, 60, atual.permanenciaMin.emergencia), estacionamento: n(p.estacionamento, 1, 120, atual.permanenciaMin.estacionamento), loja: n(p.loja, 1, 60, atual.permanenciaMin.loja) },
      correriaPessoas: n(l.correriaPessoas, 2, 30, atual.correriaPessoas),
      aglomeracaoPessoasM2: n(l.aglomeracaoPessoasM2, 1, 6, atual.aglomeracaoPessoasM2),
      furtoAtencaoMin: n(l.furtoAtencaoMin, 10, 240, atual.furtoAtencaoMin),
      furtoJanelaMin: n(l.furtoJanelaMin, 5, 120, atual.furtoJanelaMin),
      restricaoSemelhancaMin: n(l.restricaoSemelhancaMin, 60, 99, atual.restricaoSemelhancaMin),
      restricaoValidadeMeses: n(l.restricaoValidadeMeses, 1, 24, atual.restricaoValidadeMeses),
    },
  });
  await registrarAuditoria({ empresaId: eu.empresaId, usuarioId: eu.id, acao: 'avisos_alterados', detalhes: { limites: true } });
  revalidatePath(`${S}/seguranca`, 'layout');
  return { ok: true };
}

// ---------- furtos (lado da Segurança) ----------

export async function mudarStatusFurto(id: number, status: 'recebido' | 'em_busca' | 'localizado' | 'encerrado', nota: string): Promise<R> {
  const eu = await exigirAbaAcao('seg-furtos');
  if (!['recebido', 'em_busca', 'localizado', 'encerrado'].includes(status)) return { ok: false, erro: 'Situação inválida.' };
  const [f] = await sql<{ alerta_id: number | null }[]>`
    UPDATE seg_furtos SET status = ${status}, atualizado_em = now() WHERE id = ${id} AND empresa_id = ${eu.empresaId} RETURNING alerta_id
  `;
  if (!f) return { ok: false, erro: 'Aviso não encontrado.' };
  if (f.alerta_id) {
    const mapa = { recebido: 'novo', em_busca: 'em_atendimento', localizado: 'confirmado', encerrado: 'encerrado' } as const;
    await mudarStatusAlerta(eu.empresaId, f.alerta_id, mapa[status], eu.id, txt(nota, 300) || null);
  }
  revalidatePath(`${S}/seguranca/furtos`);
  return { ok: true };
}
