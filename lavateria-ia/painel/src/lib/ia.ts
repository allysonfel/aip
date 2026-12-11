import 'server-only';
import { sql } from './db';

// Modo pausa da IA. O painel grava a vontade (config 'ia'); o supervisor do
// motor obedece e publica o que está vendo (config 'ia_estado'); o motor
// manda notícia em motor_status quando está analisando.

export type FaseIA = 'pausada' | 'ligando' | 'ativa' | 'pausando' | 'sem_supervisor';

export type EstadoIA = {
  fase: FaseIA;
  ativa: boolean;
  desde: string | null;
  desligarEm: string | null;
  autoDesligarH: number;
};

type CfgIA = { ativa?: boolean; desde?: string; desligar_em?: string | null };
type CfgEstado = { supervisor_em?: string; motor_rodando?: boolean; motor_desde?: string | null };

const recente = (iso: string | null | undefined, ms: number) => !!iso && Date.now() - new Date(iso).getTime() < ms;

export async function estadoIA(): Promise<EstadoIA> {
  const linhas = await sql<{ chave: string; valor: unknown }[]>`SELECT chave, valor FROM config WHERE chave IN ('ia', 'ia_estado', 'ia_auto_desligar_h')`;
  const cfg = Object.fromEntries(linhas.map((l) => [l.chave, l.valor]));
  const ia = (cfg.ia ?? {}) as CfgIA;
  const est = (cfg.ia_estado ?? {}) as CfgEstado;
  const [st] = await sql<{ atualizado_em: Date | null }[]>`SELECT atualizado_em FROM motor_status WHERE id = 1`;
  const ativa = !!ia.ativa;
  const supervisorVivo = recente(est.supervisor_em, 30_000);
  const motorRodando = supervisorVivo && !!est.motor_rodando;
  // "IA ativa" só depois que o motor, já ligado desta vez, mandou notícia recente.
  const noticia = st?.atualizado_em ? st.atualizado_em.toISOString() : null;
  const motorFalando = recente(noticia, 30_000) && (!est.motor_desde || new Date(noticia!).getTime() > new Date(est.motor_desde).getTime());

  let fase: FaseIA;
  if (ativa) fase = !supervisorVivo ? 'sem_supervisor' : motorRodando && motorFalando ? 'ativa' : 'ligando';
  else fase = motorRodando ? 'pausando' : 'pausada';

  const h = Number(cfg.ia_auto_desligar_h);
  return {
    fase,
    ativa,
    desde: ia.desde ?? null,
    desligarEm: ativa ? (ia.desligar_em ?? null) : null,
    autoDesligarH: Number.isFinite(h) ? h : 4,
  };
}

export async function registroIA(limite = 20) {
  return sql<{ id: number; acao: string; usuario_nome: string; detalhe: string | null; em: Date }[]>`
    SELECT id, acao, usuario_nome, detalhe, em FROM ia_registro ORDER BY em DESC LIMIT ${limite}`;
}
