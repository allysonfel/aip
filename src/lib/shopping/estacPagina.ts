import 'server-only';
import type { DadosReais } from '@/components/shopping/estacionamento/Estac';
import { passagensDoDia, totalLeituras } from './estacionamentoDb';
import { listarPlacas } from './segurancaDb';
import { horaBR } from './serializar';

/** Leituras reais de hoje (para o modo Real das telas do Estacionamento). */
export async function dadosReais(empresaId: number): Promise<DadosReais> {
  const data = new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
  const [veiculos, t] = await Promise.all([passagensDoDia(empresaId, data), totalLeituras(empresaId)]);
  return { data, veiculos, leituras: t.total, ultima: t.ultima ? horaBR(t.ultima, true) : null };
}

export async function placasTela(empresaId: number, lista: 'alerta' | 'liberado') {
  return (await listarPlacas(empresaId, lista)).map((p) => ({ id: p.id, placa: p.placa, categoria: p.categoria, nome: p.nome, motivo: p.motivo, validade: p.validade, horario: p.horario, criadoPor: p.criado_por_nome, criadoEm: horaBR(p.criado_em, true) }));
}
