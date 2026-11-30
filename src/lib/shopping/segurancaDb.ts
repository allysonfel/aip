import 'server-only';
import { sql } from '../db';
import { obterModulos } from './modulos';
import { CANAIS_ATIVOS, NOME_CANAL, TIPOS_ALERTA, type StatusAlerta, type TipoAlerta } from './tiposAlerta';

// Banco da Segurança e do Estacionamento: central de alertas (com avisos e
// escalonamento), furtos dos lojistas, lista de restrição, lojas, placas,
// acessos e tickets. Sempre filtrado pela empresa da sessão.

export type AlertaDb = {
  id: number;
  tipo: TipoAlerta;
  origem: string;
  titulo: string;
  descricao: string | null;
  camera: string | null;
  local: { andar?: string; x?: number; y?: number; nome?: string } | null;
  foto: string | null;
  dados: Record<string, unknown>;
  prioridade: number;
  status: StatusAlerta;
  nivel: number;
  proximo_escalonamento: Date | null;
  confirmado_por_nome: string | null;
  confirmado_em: Date | null;
  criado_em: Date;
};

export type EventoDb = { id: number; alerta_id: number | null; acao: string; canal: string | null; destino: string | null; usuario_nome: string | null; detalhes: Record<string, unknown> | null; criado_em: Date };

type NovoAlerta = { tipo: TipoAlerta; origem: string; titulo: string; descricao?: string | null; camera?: string | null; local?: AlertaDb['local']; foto?: string | null; dados?: Record<string, unknown>; prioridade?: number };

/** Cria o alerta e dispara os avisos do primeiro nível, conforme as regras. */
export async function criarAlerta(empresaId: number, a: NovoAlerta, usuarioId: number | null = null): Promise<number> {
  const cfg = await obterModulos(empresaId);
  const regra = cfg.regras[a.tipo];
  const prioridade = a.prioridade ?? TIPOS_ALERTA[a.tipo].prioridade;
  const [l] = await sql<{ id: number }[]>`
    INSERT INTO seg_alertas (empresa_id, tipo, origem, titulo, descricao, camera, local, foto, dados, prioridade, proximo_escalonamento)
    VALUES (${empresaId}, ${a.tipo}, ${a.origem}, ${a.titulo}, ${a.descricao ?? null}, ${a.camera ?? null}, ${a.local ? sql.json(a.local as never) : null},
            ${a.foto ?? null}, ${sql.json((a.dados ?? {}) as never)}, ${prioridade},
            ${regra?.ativo && regra.destinatarios.length > 1 ? sql`now() + make_interval(mins => ${regra.escalonarMin})` : null})
    RETURNING id
  `;
  await registrarEvento(empresaId, l.id, 'criado', null, null, usuarioId, { origem: a.origem });
  if (regra?.ativo) await avisar(empresaId, l.id, regra.canais, regra.destinatarios[0], cfg.responsaveis, 0);
  return l.id;
}

async function avisar(empresaId: number, alertaId: number, canais: string[], destId: string | undefined, responsaveis: { id: string; nome: string }[], nivel: number) {
  const dest = responsaveis.find((r) => r.id === destId);
  if (!dest) return;
  for (const canal of canais) {
    const ativo = (CANAIS_ATIVOS as string[]).includes(canal);
    await registrarEvento(empresaId, alertaId, ativo ? 'aviso_enviado' : 'aviso_preparado', canal, dest.nome, null, {
      nivel,
      nota: ativo ? null : `${NOME_CANAL[canal as keyof typeof NOME_CANAL] ?? canal}: integração preparada, ainda não ligada`,
    });
  }
}

export async function registrarEvento(empresaId: number, alertaId: number | null, acao: string, canal: string | null, destino: string | null, usuarioId: number | null, detalhes: Record<string, unknown> | null = null) {
  await sql`
    INSERT INTO seg_alerta_eventos (empresa_id, alerta_id, acao, canal, destino, usuario_id, detalhes)
    VALUES (${empresaId}, ${alertaId}, ${acao}, ${canal}, ${destino}, ${usuarioId}, ${detalhes ? sql.json(detalhes as never) : null})
  `;
}

/** Ninguém confirmou no prazo: avisa o próximo responsável da regra. */
export async function escalonarPendentes(empresaId: number): Promise<void> {
  const vencidos = await sql<{ id: number; tipo: TipoAlerta; nivel: number }[]>`
    SELECT id, tipo, nivel FROM seg_alertas
    WHERE empresa_id = ${empresaId} AND status = 'novo' AND proximo_escalonamento IS NOT NULL AND proximo_escalonamento < now()
    LIMIT 50
  `;
  if (!vencidos.length) return;
  const cfg = await obterModulos(empresaId);
  for (const v of vencidos) {
    const regra = cfg.regras[v.tipo];
    const nivel = v.nivel + 1;
    const destId = regra?.destinatarios[nivel];
    const temProximo = !!regra?.destinatarios[nivel + 1];
    await sql`
      UPDATE seg_alertas SET nivel = ${nivel}, atualizado_em = now(),
        proximo_escalonamento = ${destId && temProximo ? sql`now() + make_interval(mins => ${regra.escalonarMin})` : null}
      WHERE id = ${v.id} AND empresa_id = ${empresaId}
    `;
    if (destId && regra) {
      const nome = cfg.responsaveis.find((r) => r.id === destId)?.nome ?? destId;
      await registrarEvento(empresaId, v.id, 'escalonado', null, nome, null, { nivel, minutos: regra.escalonarMin });
      await avisar(empresaId, v.id, regra.canais, destId, cfg.responsaveis, nivel);
    }
  }
}

export async function listarAlertas(empresaId: number, opcoes: { dias?: number; tipos?: TipoAlerta[]; limite?: number } = {}): Promise<AlertaDb[]> {
  await escalonarPendentes(empresaId);
  const dias = opcoes.dias ?? 7;
  return sql<AlertaDb[]>`
    SELECT a.id, a.tipo, a.origem, a.titulo, a.descricao, a.camera, a.local, a.foto, a.dados, a.prioridade, a.status, a.nivel,
           a.proximo_escalonamento, u.nome AS confirmado_por_nome, a.confirmado_em, a.criado_em
    FROM seg_alertas a LEFT JOIN usuarios u ON u.id = a.confirmado_por
    WHERE a.empresa_id = ${empresaId} AND a.criado_em > now() - make_interval(days => ${dias})
      ${opcoes.tipos?.length ? sql`AND a.tipo IN ${sql(opcoes.tipos)}` : sql``}
    ORDER BY a.criado_em DESC
    LIMIT ${opcoes.limite ?? 200}
  `;
}

export async function obterAlerta(empresaId: number, id: number): Promise<AlertaDb | null> {
  const [a] = await sql<AlertaDb[]>`
    SELECT a.id, a.tipo, a.origem, a.titulo, a.descricao, a.camera, a.local, a.foto, a.dados, a.prioridade, a.status, a.nivel,
           a.proximo_escalonamento, u.nome AS confirmado_por_nome, a.confirmado_em, a.criado_em
    FROM seg_alertas a LEFT JOIN usuarios u ON u.id = a.confirmado_por
    WHERE a.empresa_id = ${empresaId} AND a.id = ${id}
  `;
  return a ?? null;
}

export async function mudarStatusAlerta(empresaId: number, id: number, status: StatusAlerta, usuarioId: number, nota: string | null): Promise<void> {
  await sql`
    UPDATE seg_alertas SET status = ${status}, atualizado_em = now(), proximo_escalonamento = NULL,
      confirmado_por = COALESCE(confirmado_por, ${usuarioId}), confirmado_em = COALESCE(confirmado_em, now())
    WHERE id = ${id} AND empresa_id = ${empresaId}
  `;
  await registrarEvento(empresaId, id, `status_${status}`, null, null, usuarioId, nota ? { nota } : null);
}

export async function eventos(empresaId: number, opcoes: { alertaId?: number; limite?: number } = {}): Promise<(EventoDb & { titulo: string | null; tipo: string | null })[]> {
  return sql`
    SELECT e.id, e.alerta_id, e.acao, e.canal, e.destino, u.nome AS usuario_nome, e.detalhes, e.criado_em, a.titulo, a.tipo
    FROM seg_alerta_eventos e
    LEFT JOIN usuarios u ON u.id = e.usuario_id
    LEFT JOIN seg_alertas a ON a.id = e.alerta_id
    WHERE e.empresa_id = ${empresaId} ${opcoes.alertaId ? sql`AND e.alerta_id = ${opcoes.alertaId}` : sql``}
    ORDER BY e.criado_em DESC, e.id DESC
    LIMIT ${opcoes.limite ?? 300}
  `;
}

/** Alertas novos desde um instante (sino do painel). */
export async function alertasNovosDesde(empresaId: number, desde: Date): Promise<{ id: number; tipo: TipoAlerta; titulo: string; prioridade: number; criado_em: Date }[]> {
  await escalonarPendentes(empresaId);
  return sql`
    SELECT id, tipo, titulo, prioridade, criado_em FROM seg_alertas
    WHERE empresa_id = ${empresaId} AND criado_em > ${desde} ORDER BY criado_em DESC LIMIT 20
  `;
}

export async function contarAbertos(empresaId: number): Promise<number> {
  const [l] = await sql<{ n: number }[]>`SELECT count(*)::int AS n FROM seg_alertas WHERE empresa_id = ${empresaId} AND status IN ('novo', 'em_atendimento') AND criado_em > now() - interval '2 days'`;
  return l.n;
}

// ---------- lojas e lojistas ----------

export type LojaDb = { id: number; nome: string; piso: string; luc: string | null; ativa: boolean; lojistas: number };

export async function listarLojas(empresaId: number): Promise<LojaDb[]> {
  return sql<LojaDb[]>`
    SELECT l.id, l.nome, l.piso, l.luc, l.ativa, (SELECT count(*)::int FROM usuarios u WHERE u.loja_id = l.id AND u.ativo) AS lojistas
    FROM shopping_lojas l WHERE l.empresa_id = ${empresaId} ORDER BY l.ativa DESC, l.nome
  `;
}

export type LojistaDb = { id: number; nome: string; username: string; loja_id: number | null; loja: string | null; ativo: boolean };
export async function listarLojistas(empresaId: number): Promise<LojistaDb[]> {
  return sql<LojistaDb[]>`
    SELECT u.id, u.nome, u.username, u.loja_id, l.nome AS loja, u.ativo
    FROM usuarios u LEFT JOIN shopping_lojas l ON l.id = u.loja_id
    WHERE u.empresa_id = ${empresaId} AND u.role = 'LOJISTA' ORDER BY u.ativo DESC, u.nome
  `;
}

// ---------- furtos ----------

export type FurtoDb = {
  id: number;
  loja_id: number | null;
  loja: string | null;
  piso: string | null;
  usuario_nome: string | null;
  o_que: string;
  ocorrido_em: Date;
  descricao: Record<string, unknown>;
  foto: string | null;
  status: 'recebido' | 'em_busca' | 'localizado' | 'encerrado';
  alerta_id: number | null;
  atencao_ate: Date | null;
  criado_em: Date;
  atualizado_em: Date;
};

export async function listarFurtos(empresaId: number, opcoes: { lojaId?: number; usuarioId?: number; dias?: number } = {}): Promise<FurtoDb[]> {
  return sql<FurtoDb[]>`
    SELECT f.id, f.loja_id, l.nome AS loja, l.piso, u.nome AS usuario_nome, f.o_que, f.ocorrido_em, f.descricao, f.foto, f.status,
           f.alerta_id, f.atencao_ate, f.criado_em, f.atualizado_em
    FROM seg_furtos f LEFT JOIN shopping_lojas l ON l.id = f.loja_id LEFT JOIN usuarios u ON u.id = f.usuario_id
    WHERE f.empresa_id = ${empresaId}
      ${opcoes.lojaId ? sql`AND f.loja_id = ${opcoes.lojaId}` : sql``}
      AND f.criado_em > now() - make_interval(days => ${opcoes.dias ?? 30})
    ORDER BY f.criado_em DESC LIMIT 100
  `;
}

// ---------- lista de restrição ----------

export type RestricaoDb = {
  id: number;
  nome: string | null;
  bo: string;
  motivo: string;
  foto: string;
  data_ocorrencia: string;
  validade: string;
  criado_por_nome: string | null;
  criado_em: Date;
  removido_em: Date | null;
  removido_por_nome: string | null;
  remocao_motivo: string | null;
};

export async function listarRestricao(empresaId: number, incluirRemovidos = false): Promise<RestricaoDb[]> {
  return sql<RestricaoDb[]>`
    SELECT r.id, r.nome, r.bo, r.motivo, r.foto, r.data_ocorrencia, r.validade, c.nome AS criado_por_nome, r.criado_em,
           r.removido_em, d.nome AS removido_por_nome, r.remocao_motivo
    FROM seg_restricao r LEFT JOIN usuarios c ON c.id = r.criado_por LEFT JOIN usuarios d ON d.id = r.removido_por
    WHERE r.empresa_id = ${empresaId} ${incluirRemovidos ? sql`` : sql`AND r.removido_em IS NULL`}
    ORDER BY r.removido_em NULLS FIRST, r.criado_em DESC
  `;
}

// ---------- placas ----------

export type PlacaDb = { id: number; lista: 'alerta' | 'liberado'; placa: string; categoria: string | null; nome: string | null; motivo: string | null; validade: string | null; horario: { inicio: string; fim: string; dias: number[] } | null; criado_por_nome: string | null; criado_em: Date };

export async function listarPlacas(empresaId: number, lista: 'alerta' | 'liberado'): Promise<PlacaDb[]> {
  return sql<PlacaDb[]>`
    SELECT p.id, p.lista, p.placa, p.categoria, p.nome, p.motivo, p.validade, p.horario, u.nome AS criado_por_nome, p.criado_em
    FROM est_placas p LEFT JOIN usuarios u ON u.id = p.criado_por
    WHERE p.empresa_id = ${empresaId} AND p.lista = ${lista} AND p.removido_em IS NULL
    ORDER BY p.criado_em DESC
  `;
}

export async function acessosRecentes(empresaId: number): Promise<{ id: number; placa: string; cancela: string | null; liberado: boolean; motivo: string | null; em: Date }[]> {
  return sql`SELECT id, placa, cancela, liberado, motivo, em FROM est_acessos WHERE empresa_id = ${empresaId} ORDER BY em DESC LIMIT 50`;
}

// ---------- tickets (auditoria) ----------

export async function resumoTickets(empresaId: number): Promise<{ lote: string; linhas: number; pagos: number; valor: number; importado_em: Date; importado_por: string | null }[]> {
  return sql`
    SELECT t.lote, count(*)::int AS linhas, count(*) FILTER (WHERE t.pago)::int AS pagos, coalesce(sum(t.valor) FILTER (WHERE t.pago), 0)::float AS valor,
           max(t.importado_em) AS importado_em, max(u.nome) AS importado_por
    FROM est_tickets t LEFT JOIN usuarios u ON u.id = t.importado_por
    WHERE t.empresa_id = ${empresaId} GROUP BY t.lote ORDER BY max(t.importado_em) DESC LIMIT 20
  `;
}

/** Retenção: tira placa aberta e imagem das passagens mais antigas que o prazo. */
export async function aplicarRetencao(empresaId: number, dias: number): Promise<void> {
  await sql`
    UPDATE est_passagens SET placa = NULL, imagem = NULL
    WHERE empresa_id = ${empresaId} AND entrada < now() - make_interval(days => ${dias}) AND (placa IS NOT NULL OR imagem IS NOT NULL)
  `;
}
