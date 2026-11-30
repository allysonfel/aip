// Converte alertas (simulação, banco) para o formato único da tela.

import type { ItemAlerta } from '@/components/shopping/seguranca/Alertas';
import { CAMERAS, type Andar } from './planta';
import { mascararPlaca } from './placas';
import { alertasEstacionamento, fmtMin, type AlertaEstac } from './simEstacionamento';
import { alertasSimulados, furtosSimulados, type AlertaSim, type FotoSim } from './simSeguranca';
import { TIPOS_ALERTA, type GrupoAlerta, type StatusAlerta, type TipoAlerta } from './tiposAlerta';

const POS_ESTAC: Record<string, { andar: Andar; x: number; y: number; nome: string }> = {
  'est-entrada-1': { andar: 'T', x: 478, y: 410, nome: 'Estacionamento · Entrada principal (cancela 1)' },
  'est-saida-1': { andar: 'T', x: 500, y: 418, nome: 'Estacionamento · Saída principal (cancela 2)' },
  'est-saida-e50': { andar: 'P1', x: 700, y: 360, nome: 'Estacionamento · Saída E-50 (cancela 3)' },
  'est-patio-a': { andar: 'T', x: 430, y: 430, nome: 'Estacionamento · Pátio setor A' },
  'est-patio-e': { andar: 'P1', x: 800, y: 300, nome: 'Estacionamento · E-50 setor E' },
  'est-doca-1': { andar: 'T', x: 735, y: 55, nome: 'Doca de carga e descarga' },
};
export const posicaoCamera = (id: string | null) => {
  if (!id) return null;
  const c = CAMERAS.find((x) => x.id === id);
  if (c) return { andar: c.andar, x: c.x, y: c.y, nome: c.nome };
  return POS_ESTAC[id] ?? null;
};

function quando(data: string, minuto: number, hojeData: string): { texto: string; ts: number } {
  const dia = minuto < 0 ? -1 : 0;
  const m = (minuto + 1440) % 1440;
  const d = new Date(`${data}T00:00:00-03:00`).getTime() + (dia * 1440 + m) * 60000;
  const dd = new Date(d - 3 * 3600000).toISOString();
  const outroDia = dd.slice(0, 10) !== hojeData;
  return { texto: `${outroDia ? `${dd.slice(8, 10)}/${dd.slice(5, 7)} ` : ''}${fmtMin(m)}`, ts: d };
}

function deSim(a: AlertaSim, data: string): ItemAlerta {
  const q = quando(data, a.minuto, data);
  return {
    chave: a.id, idDb: null, tipo: a.tipo, titulo: a.titulo, descricao: a.descricao, quando: q.texto, ts: q.ts, camera: a.camera, cameraNome: a.cameraNome,
    andar: a.andar, x: a.x, y: a.y, status: a.status, prioridade: a.prioridade, foto: a.foto, origem: 'simulacao',
    comparar: a.tipo === 'restricao' ? { esquerda: { rotulo: 'Foto do cadastro', foto: { ...a.foto, mochila: false } }, direita: { rotulo: 'Foto do momento', foto: a.foto }, semelhanca: 87 } : null,
    historico: a.historico.map((h) => ({ quando: fmtMin((h.minuto + 1440) % 1440), texto: h.texto })),
  };
}

function deEstac(a: AlertaEstac, data: string): ItemAlerta {
  const q = quando(data, a.minuto, data);
  const p = posicaoCamera(a.camera);
  const fotoV = (cor: string): FotoSim => ({ cor1: cor as FotoSim['cor1'], cor2: 'preto', veiculo: true });
  return {
    chave: a.id, idDb: null, tipo: a.tipo, titulo: a.titulo, descricao: a.descricao + (a.placa ? ` Placa ${mascararPlaca(a.placa)}.` : ''), quando: q.texto, ts: q.ts,
    camera: a.camera, cameraNome: p?.nome ?? a.camera, andar: p?.andar ?? null, x: p?.x ?? null, y: p?.y ?? null, status: a.status,
    prioridade: TIPOS_ALERTA[a.tipo].prioridade, placa: a.placa ? mascararPlaca(a.placa) : null, origem: 'simulacao',
    foto: a.veiculo ? fotoV(a.veiculo.cor) : { cor1: 'preto', cor2: 'azul', bone: true },
    comparar: a.comparar ? { esquerda: { rotulo: `Histórico: ${a.comparar.antes.cor}, ${a.comparar.antes.modelo}`, foto: fotoV(a.comparar.antes.cor) }, direita: { rotulo: `Hoje: ${a.comparar.agora.cor}, ${a.comparar.agora.modelo}`, foto: fotoV(a.comparar.agora.cor) } } : null,
    historico: [
      { quando: fmtMin((a.minuto + 1440) % 1440), texto: 'Alerta gerado pelo motor de visão' },
      { quando: fmtMin((a.minuto + 1440) % 1440), texto: 'Aviso no painel e no celular da Central de Segurança' },
    ],
  };
}

/** Todos os alertas simulados do dia (opcionalmente só alguns grupos). */
export function itensSimulados(data: string, agoraMin: number, grupos?: GrupoAlerta[]): ItemAlerta[] {
  const furtos: ItemAlerta[] = furtosSimulados(data, agoraMin).map((f) => {
    const q = quando(data, f.minuto, data);
    const c = CAMERAS.find((x) => x.id === f.ultimoLocal?.camera);
    const st: Record<string, StatusAlerta> = { recebido: 'novo', em_busca: 'em_atendimento', localizado: 'confirmado', encerrado: 'encerrado' };
    return {
      chave: f.id, idDb: null, tipo: 'furto' as TipoAlerta, titulo: `Furto na ${f.loja}: ${f.oQue}`, descricao: `Descrição do lojista: ${f.descricao.texto}.`, quando: q.texto, ts: q.ts,
      camera: c?.id ?? null, cameraNome: c?.nome ?? null, andar: c?.andar ?? f.andar, x: c?.x ?? null, y: c?.y ?? null, status: st[f.status], prioridade: 1, origem: 'simulacao',
      foto: { cor1: (f.descricao.cima?.cor ?? 'branco') as FotoSim['cor1'], cor2: (f.descricao.baixo?.cor ?? 'azul') as FotoSim['cor2'], bone: !!f.descricao.bone, mochila: !!f.descricao.mochila },
      historico: f.linha.map((l) => ({ quando: fmtMin(l.minuto), texto: l.texto })),
    };
  });
  const todos = [...alertasSimulados(data, agoraMin).map((a) => deSim(a, data)), ...alertasEstacionamento(data, agoraMin).map((a) => deEstac(a, data)), ...furtos];
  return grupos ? todos.filter((i) => grupos.includes(TIPOS_ALERTA[i.tipo].grupo)) : todos;
}

/** Alerta do banco, já serializado pelo servidor. */
export type AlertaSerial = {
  id: number; tipo: TipoAlerta; origem: string; titulo: string; descricao: string | null; camera: string | null;
  local: { andar?: string; x?: number; y?: number; nome?: string } | null; foto: string | null; prioridade: number; status: StatusAlerta;
  criado: string; criadoTs: number; placa?: string | null; comparar?: ItemAlerta['comparar']; historico: { quando: string; texto: string }[];
};

export function itemDoBanco(a: AlertaSerial): ItemAlerta {
  const p = posicaoCamera(a.camera);
  const andar = (a.local?.andar as Andar | undefined) ?? p?.andar ?? null;
  return {
    chave: `db-${a.id}`, idDb: a.id, tipo: a.tipo, titulo: a.titulo, descricao: a.descricao ?? '', quando: a.criado, ts: a.criadoTs,
    camera: a.camera, cameraNome: a.local?.nome ?? p?.nome ?? a.camera, andar, x: a.local?.x ?? p?.x ?? null, y: a.local?.y ?? p?.y ?? null,
    status: a.status, prioridade: a.prioridade, foto: a.foto, placa: a.placa ?? null, comparar: a.comparar ?? null, historico: a.historico, origem: a.origem,
  };
}
