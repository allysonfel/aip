// Leads da landing /forms: gravação, filtros, indicadores, status, notas,
// duplicados e mescla. Fuso de referência: America/Recife.
import { sql } from "@/lib/db";
import { ehStatus, type StatusLead } from "./opcoes";

const FUSO = "America/Recife";

export type Lead = {
  id: number;
  nome: string;
  whatsapp: string;
  segmento: string;
  cargo: string;
  faixa_cameras: string;
  status: StatusLead;
  consentimento_em: Date | null;
  pagina: string | null;
  referencia: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  fbclid: string | null;
  gclid: string | null;
  dispositivo: string | null;
  user_agent: string | null;
  meta_event_id: string | null;
  duplicado_de: number | null;
  mesclado_em_id: number | null;
  mesclado_em: Date | null;
  primeiro_contato_em: Date | null;
  visto_em: Date | null;
  criado_em: Date;
  atualizado_em: Date;
};

export type NovoLead = Omit<
  Lead,
  "id" | "status" | "duplicado_de" | "mesclado_em_id" | "mesclado_em" | "primeiro_contato_em" | "visto_em" | "criado_em" | "atualizado_em"
>;

/** Grava o lead (marcando duplicado se o WhatsApp já existe) e devolve a linha. */
export async function inserirLead(n: NovoLead): Promise<Lead> {
  const [ant] = await sql<{ id: number }[]>`
    SELECT COALESCE(mesclado_em_id, id) AS id FROM leads WHERE whatsapp = ${n.whatsapp} ORDER BY criado_em ASC LIMIT 1`;
  const [l] = await sql<Lead[]>`
    INSERT INTO leads (nome, whatsapp, segmento, cargo, faixa_cameras, consentimento_em, pagina, referencia,
      utm_source, utm_medium, utm_campaign, utm_content, utm_term, fbclid, gclid, dispositivo, user_agent, meta_event_id, duplicado_de)
    VALUES (${n.nome}, ${n.whatsapp}, ${n.segmento}, ${n.cargo}, ${n.faixa_cameras}, ${n.consentimento_em}, ${n.pagina}, ${n.referencia},
      ${n.utm_source}, ${n.utm_medium}, ${n.utm_campaign}, ${n.utm_content}, ${n.utm_term}, ${n.fbclid}, ${n.gclid},
      ${n.dispositivo}, ${n.user_agent}, ${n.meta_event_id}, ${ant?.id ?? null})
    RETURNING *`;
  await sql`INSERT INTO leads_historico (lead_id, de, para, por) VALUES (${l.id}, ${null}, 'novo', 'formulário')`;
  return l;
}

// ---------- filtros ----------

export const PERIODOS = { hoje: "Hoje", "7d": "Últimos 7 dias", "30d": "Últimos 30 dias", mes: "Este mês", tudo: "Tudo", personalizado: "Personalizado" } as const;
export type Periodo = keyof typeof PERIODOS;
export const SEM_CAMPANHA = "__sem";

export type Filtros = {
  periodo: Periodo;
  de?: string;
  ate?: string;
  segmento?: string;
  faixa?: string;
  cargo?: string;
  status?: string;
  campanha?: string;
  q?: string;
};

const DATA = /^\d{4}-\d{2}-\d{2}$/;

export function lerFiltros(p: Record<string, string | string[] | undefined>): Filtros {
  const v = (k: string) => {
    const x = p[k];
    const s = (Array.isArray(x) ? x[0] : x)?.trim();
    return s ? s.slice(0, 120) : undefined;
  };
  let periodo = (v("periodo") ?? "tudo") as Periodo;
  // Datas preenchidas sem escolher o período: vale o intervalo digitado.
  if ((v("de") || v("ate")) && (periodo === "tudo" || !(periodo in PERIODOS))) periodo = "personalizado";
  return {
    periodo: periodo in PERIODOS ? periodo : "tudo",
    de: DATA.test(v("de") ?? "") ? v("de") : undefined,
    ate: DATA.test(v("ate") ?? "") ? v("ate") : undefined,
    segmento: v("segmento"),
    faixa: v("faixa"),
    cargo: v("cargo"),
    status: ehStatus(v("status")) ? v("status") : undefined,
    campanha: v("campanha"),
    q: v("q"),
  };
}

function condPeriodo(f: Filtros) {
  const dia = sql`(l.criado_em AT TIME ZONE ${FUSO})::date`;
  const hoje = sql`(now() AT TIME ZONE ${FUSO})::date`;
  switch (f.periodo) {
    case "hoje":
      return sql`AND ${dia} = ${hoje}`;
    case "7d":
      return sql`AND ${dia} > ${hoje} - 7`;
    case "30d":
      return sql`AND ${dia} > ${hoje} - 30`;
    case "mes":
      return sql`AND date_trunc('month', ${dia}) = date_trunc('month', ${hoje})`;
    case "personalizado":
      return sql`${f.de ? sql`AND ${dia} >= ${f.de}::date` : sql``} ${f.ate ? sql`AND ${dia} <= ${f.ate}::date` : sql``}`;
    default:
      return sql``;
  }
}

function condicoes(f: Filtros) {
  const digitos = (f.q ?? "").replace(/\D/g, "");
  const busca = f.q
    ? digitos.length >= 3
      ? sql`AND (l.nome ILIKE ${"%" + f.q + "%"} OR l.whatsapp LIKE ${"%" + digitos + "%"})`
      : sql`AND l.nome ILIKE ${"%" + f.q + "%"}`
    : sql``;
  return sql`
    l.mesclado_em_id IS NULL
    ${condPeriodo(f)}
    ${f.segmento ? sql`AND l.segmento = ${f.segmento}` : sql``}
    ${f.faixa ? sql`AND l.faixa_cameras = ${f.faixa}` : sql``}
    ${f.cargo ? sql`AND l.cargo = ${f.cargo}` : sql``}
    ${f.status ? sql`AND l.status = ${f.status}` : sql``}
    ${f.campanha ? (f.campanha === SEM_CAMPANHA ? sql`AND l.utm_campaign IS NULL` : sql`AND l.utm_campaign = ${f.campanha}`) : sql``}
    ${busca}`;
}

export async function listarLeads(f: Filtros, limite = 500): Promise<Lead[]> {
  return sql<Lead[]>`SELECT l.* FROM leads l WHERE ${condicoes(f)} ORDER BY l.criado_em DESC LIMIT ${limite}`;
}

export async function campanhasExistentes(): Promise<string[]> {
  const r = await sql<{ c: string }[]>`SELECT DISTINCT utm_campaign AS c FROM leads WHERE utm_campaign IS NOT NULL AND mesclado_em_id IS NULL ORDER BY 1`;
  return r.map((x) => x.c);
}

// ---------- indicadores ----------

export type Indicadores = {
  hoje: number;
  semana: number;
  mes: number;
  total: number;
  porSegmento: { nome: string; n: number }[];
  porFaixa: { nome: string; n: number }[];
  porCampanha: { nome: string; n: number }[];
  pctContatados: number;
  pctResponderam: number;
  pctReuniao: number;
  minutosAtePrimeiroContato: number | null;
};

const POS_RESPOSTA = ["respondeu", "reuniao", "proposta", "fechado"];
const POS_REUNIAO = ["reuniao", "proposta", "fechado"];

export async function indicadores(f: Filtros): Promise<Indicadores> {
  const [abs] = await sql<{ hoje: number; semana: number; mes: number }[]>`
    SELECT
      count(*) FILTER (WHERE (criado_em AT TIME ZONE ${FUSO})::date = (now() AT TIME ZONE ${FUSO})::date)::int AS hoje,
      count(*) FILTER (WHERE (criado_em AT TIME ZONE ${FUSO})::date > (now() AT TIME ZONE ${FUSO})::date - 7)::int AS semana,
      count(*) FILTER (WHERE date_trunc('month', criado_em AT TIME ZONE ${FUSO}) = date_trunc('month', now() AT TIME ZONE ${FUSO}))::int AS mes
    FROM leads WHERE mesclado_em_id IS NULL`;
  const w = condicoes(f);
  // "Já chegou em" usa o histórico: um lead perdido depois da reunião
  // continua contando como reunião marcada.
  const [tx] = await sql<{ total: number; contatados: number; responderam: number; reuniao: number; min_contato: number | null }[]>`
    SELECT count(*)::int AS total,
      count(*) FILTER (WHERE l.primeiro_contato_em IS NOT NULL OR l.status <> 'novo')::int AS contatados,
      count(*) FILTER (WHERE l.status = ANY(${POS_RESPOSTA}) OR EXISTS (SELECT 1 FROM leads_historico h WHERE h.lead_id = l.id AND h.para = ANY(${POS_RESPOSTA})))::int AS responderam,
      count(*) FILTER (WHERE l.status = ANY(${POS_REUNIAO}) OR EXISTS (SELECT 1 FROM leads_historico h WHERE h.lead_id = l.id AND h.para = ANY(${POS_REUNIAO})))::int AS reuniao,
      avg(EXTRACT(EPOCH FROM (l.primeiro_contato_em - l.criado_em)) / 60) FILTER (WHERE l.primeiro_contato_em IS NOT NULL)::float AS min_contato
    FROM leads l WHERE ${w}`;
  const grupo = (col: "segmento" | "faixa_cameras") =>
    sql<{ nome: string; n: number }[]>`SELECT ${sql(col)} AS nome, count(*)::int AS n FROM leads l WHERE ${condicoes(f)} GROUP BY 1 ORDER BY 2 DESC`;
  const [porSegmento, porFaixa, porCampanha] = await Promise.all([
    grupo("segmento"),
    grupo("faixa_cameras"),
    sql<{ nome: string; n: number }[]>`SELECT COALESCE(l.utm_campaign, '(sem campanha)') AS nome, count(*)::int AS n FROM leads l WHERE ${condicoes(f)} GROUP BY 1 ORDER BY 2 DESC LIMIT 12`,
  ]);
  const pct = (n: number) => (tx.total ? Math.round((n / tx.total) * 100) : 0);
  return {
    ...abs,
    total: tx.total,
    porSegmento,
    porFaixa,
    porCampanha,
    pctContatados: pct(tx.contatados),
    pctResponderam: pct(tx.responderam),
    pctReuniao: pct(tx.reuniao),
    minutosAtePrimeiroContato: tx.min_contato == null ? null : Math.round(tx.min_contato),
  };
}

// ---------- ficha ----------

export type Historico = { id: number; de: string | null; para: string; por: string; criado_em: Date };
export type Nota = { id: number; texto: string; por: string; criado_em: Date };

export async function obterLead(id: number): Promise<Lead | null> {
  const [l] = await sql<Lead[]>`SELECT * FROM leads WHERE id = ${id}`;
  return l ?? null;
}

export async function historicoDoLead(id: number): Promise<Historico[]> {
  return sql<Historico[]>`SELECT id, de, para, por, criado_em FROM leads_historico WHERE lead_id = ${id} ORDER BY criado_em ASC, id ASC`;
}

export async function notasDoLead(id: number): Promise<Nota[]> {
  return sql<Nota[]>`SELECT id, texto, por, criado_em FROM leads_notas WHERE lead_id = ${id} ORDER BY criado_em DESC, id DESC`;
}

/** Outros leads (não mesclados) com o mesmo WhatsApp. */
export async function mesmoWhatsapp(l: Lead): Promise<Lead[]> {
  return sql<Lead[]>`SELECT * FROM leads WHERE whatsapp = ${l.whatsapp} AND id <> ${l.id} AND mesclado_em_id IS NULL ORDER BY criado_em ASC`;
}

/** Leads que foram mesclados neste. */
export async function mescladosNeste(id: number): Promise<Lead[]> {
  return sql<Lead[]>`SELECT * FROM leads WHERE mesclado_em_id = ${id} ORDER BY criado_em ASC`;
}

export async function marcarVisto(id: number): Promise<void> {
  await sql`UPDATE leads SET visto_em = now() WHERE id = ${id} AND visto_em IS NULL`;
}

export async function marcarTodosVistos(): Promise<void> {
  await sql`UPDATE leads SET visto_em = now() WHERE visto_em IS NULL`;
}

export async function naoVistos(limite = 8): Promise<{ total: number; itens: Pick<Lead, "id" | "nome" | "segmento" | "faixa_cameras" | "criado_em">[] }> {
  const itens = await sql<Pick<Lead, "id" | "nome" | "segmento" | "faixa_cameras" | "criado_em">[]>`
    SELECT id, nome, segmento, faixa_cameras, criado_em FROM leads WHERE visto_em IS NULL AND mesclado_em_id IS NULL ORDER BY criado_em DESC LIMIT ${limite}`;
  const [{ n }] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM leads WHERE visto_em IS NULL AND mesclado_em_id IS NULL`;
  return { total: n, itens };
}

export async function mudarStatus(id: number, para: StatusLead, por: string): Promise<void> {
  await sql.begin(async (tx) => {
    const [l] = await tx<{ status: string }[]>`SELECT status FROM leads WHERE id = ${id} FOR UPDATE`;
    if (!l || l.status === para) return;
    await tx`
      UPDATE leads SET status = ${para}, atualizado_em = now(),
        primeiro_contato_em = CASE WHEN primeiro_contato_em IS NULL AND ${para} <> 'novo' THEN now() ELSE primeiro_contato_em END
      WHERE id = ${id}`;
    await tx`INSERT INTO leads_historico (lead_id, de, para, por) VALUES (${id}, ${l.status}, ${para}, ${por})`;
  });
}

export async function adicionarNota(id: number, texto: string, por: string): Promise<void> {
  await sql`INSERT INTO leads_notas (lead_id, texto, por) VALUES (${id}, ${texto}, ${por})`;
  await sql`UPDATE leads SET atualizado_em = now() WHERE id = ${id}`;
}

/**
 * Junta `origem` em `destino` (mesmo WhatsApp). Nada é apagado: as notas
 * e o histórico passam para o destino, as respostas do lead mesclado viram
 * uma nota, e ele sai da lista (mesclado_em_id).
 */
export async function mesclar(destino: number, origem: number, por: string): Promise<string | null> {
  if (destino === origem) return "Escolha outro lead.";
  return sql.begin(async (tx) => {
    const ls = await tx<Lead[]>`SELECT * FROM leads WHERE id IN (${destino}, ${origem}) FOR UPDATE`;
    const d = ls.find((x) => x.id === destino);
    const o = ls.find((x) => x.id === origem);
    if (!d || !o) return "Lead não encontrado.";
    if (d.mesclado_em_id || o.mesclado_em_id) return "Um dos leads já foi mesclado.";
    if (d.whatsapp !== o.whatsapp) return "Só dá para mesclar leads com o mesmo WhatsApp.";
    const quando = new Date(o.criado_em).toLocaleString("pt-BR", { timeZone: FUSO, dateStyle: "short", timeStyle: "short" });
    const resumo = [
      `Mesclado do lead #${o.id} (enviado em ${quando}).`,
      `Nome: ${o.nome} · Segmento: ${o.segmento} · Cargo: ${o.cargo} · Câmeras: ${o.faixa_cameras}`,
      o.utm_campaign || o.utm_source ? `Campanha: ${o.utm_campaign ?? "-"} · Origem: ${o.utm_source ?? "-"}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    await tx`UPDATE leads_notas SET lead_id = ${destino} WHERE lead_id = ${origem}`;
    await tx`UPDATE leads_historico SET lead_id = ${destino} WHERE lead_id = ${origem}`;
    await tx`INSERT INTO leads_notas (lead_id, texto, por) VALUES (${destino}, ${resumo}, ${por})`;
    await tx`UPDATE leads SET duplicado_de = ${destino} WHERE duplicado_de = ${origem} AND id <> ${destino}`;
    await tx`UPDATE leads SET mesclado_em_id = ${destino}, mesclado_em = now(), visto_em = COALESCE(visto_em, now()) WHERE id = ${origem}`;
    // O destino herda o primeiro contato mais antigo e deixa de ser "duplicado" se apontava para o mesclado.
    await tx`
      UPDATE leads SET atualizado_em = now(),
        primeiro_contato_em = LEAST(primeiro_contato_em, ${o.primeiro_contato_em}),
        duplicado_de = CASE WHEN duplicado_de = ${origem} THEN NULL ELSE duplicado_de END
      WHERE id = ${destino}`;
    return null;
  });
}
