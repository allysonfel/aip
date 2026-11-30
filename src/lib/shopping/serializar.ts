import 'server-only';
import type { AlertaSerial } from './itensAlerta';
import { eventos, type AlertaDb } from './segurancaDb';
import { NOME_CANAL } from './tiposAlerta';

// Datas no fuso de Caruaru para a tela.
export function horaBR(d: Date | string, comDia = false): string {
  const x = new Date(new Date(d).getTime() - 3 * 3600000).toISOString();
  return `${comDia ? `${x.slice(8, 10)}/${x.slice(5, 7)} ` : ''}${x.slice(11, 16)}`;
}
const hojeBR = () => new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
export const ehHoje = (d: Date) => new Date(d.getTime() - 3 * 3600000).toISOString().slice(0, 10) === hojeBR();

const TEXTO_ACAO: Record<string, string> = {
  criado: 'Alerta criado',
  aviso_enviado: 'Aviso enviado',
  aviso_preparado: 'Aviso preparado',
  busca_automatica: 'Busca automática nas',
  escalonado: 'Sem confirmação no prazo: escalonado',
  autoridade_acionada: 'Autoridade acionada',
  todas_equipes: 'Todas as equipes avisadas',
  saidas_em_atencao: 'Câmeras das saídas em atenção',
  saidas_liberadas: 'Câmeras das saídas liberadas',
  status_em_atendimento: 'Em atendimento',
  status_confirmado: 'Confirmado',
  status_descartado: 'Descartado',
  status_encerrado: 'Encerrado',
  status_novo: 'Reaberto',
};
export function textoEvento(e: { acao: string; canal: string | null; destino: string | null; usuario_nome: string | null; detalhes: Record<string, unknown> | null }): string {
  const canal = e.canal ? ` · ${NOME_CANAL[e.canal as keyof typeof NOME_CANAL] ?? e.canal}` : '';
  const dest = e.destino ? ` para ${e.destino}` : '';
  const quem = e.usuario_nome ? ` por ${e.usuario_nome}` : '';
  const nota = typeof e.detalhes?.nota === 'string' && e.detalhes.nota ? ` (${e.detalhes.nota})` : '';
  return `${TEXTO_ACAO[e.acao] ?? e.acao}${canal}${dest}${quem}${nota}`;
}

export async function serializarAlertas(empresaId: number, lista: AlertaDb[]): Promise<AlertaSerial[]> {
  const ev = lista.length ? await eventos(empresaId, { limite: 2000 }) : [];
  const porAlerta = new Map<number, typeof ev>();
  for (const e of ev) if (e.alerta_id) porAlerta.set(e.alerta_id, [...(porAlerta.get(e.alerta_id) ?? []), e]);
  return lista.map((a) => {
    const d = a.dados as Record<string, unknown>;
    return {
      id: a.id, tipo: a.tipo, origem: a.origem, titulo: a.titulo, descricao: a.descricao, camera: a.camera, local: a.local, foto: a.foto,
      prioridade: a.prioridade, status: a.status, criado: horaBR(a.criado_em, !ehHoje(a.criado_em)), criadoTs: a.criado_em.getTime(),
      placa: typeof d.placa_mascarada === 'string' ? d.placa_mascarada : null,
      comparar: d.foto_cadastro && a.foto ? { esquerda: { rotulo: 'Foto do cadastro', foto: String(d.foto_cadastro) }, direita: { rotulo: 'Foto do momento', foto: a.foto }, semelhanca: Number(d.semelhanca) || undefined } : null,
      historico: (porAlerta.get(a.id) ?? []).slice().reverse().map((e) => ({ quando: horaBR(e.criado_em, !ehHoje(e.criado_em)), texto: textoEvento(e) })),
    };
  });
}
