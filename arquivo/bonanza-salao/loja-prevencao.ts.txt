// Prevenção de perdas na loja (modelo Intel Store-wide Loss Prevention +
// alerta no celular do fiscal, como a Veesion). Os dados vêm do motor de visão
// real (visao-ia/processar_prevencao.py) rodando sobre o vídeo de cada câmera:
// public/bonanza/prevencao/<camera>/dados.json, com evidências e clipes ao lado.

import { readFile } from 'node:fs/promises';
import path from 'node:path';

export type TipoZona = 'ALTO_VALOR' | 'CAIXA' | 'SAIDA' | 'RESTRITA';
export type TipoAlerta = 'OCULTACAO' | 'SAIU_SEM_PAGAR' | 'PERMANENCIA' | 'VISITAS_REPETIDAS' | 'AREA_RESTRITA';
export type Gravidade = 'AVISO' | 'CRITICO';

export type ZonaCamera = { id: string; nome: string; tipo: TipoZona; poligono: [number, number][] };

export type AlertaLoja = {
  id: string;
  tipo: TipoAlerta;
  nome: string;
  gravidade: Gravidade;
  regra: string;
  pessoa: number;
  t: number;
  zona_id: string;
  zona: string;
  entrega: string[];
  quadro: string | null;
  recortes: { arquivo: string; t: number }[];
  clipe: string;
  detalhes: Record<string, unknown>;
};

export type AnalisePostura = { pessoa_id: number; zona_id: string; t: number; status: string; confianca: number; mensagem: string; quadros: number };

/** [id, x1, y1, x2, y2 (0-1), zonas em que está] */
export type PessoaQuadro = [number, number, number, number, number, string[]];

export type Condicao = { campo: string; op: string; valor: unknown };
export type RegraCfg = {
  id: string;
  nome: string;
  ligada: boolean;
  gatilho: { evento: string; tipo_zona?: TipoZona };
  condicoes: Condicao[];
  acoes: ({ tipo: 'alerta' | 'escalar' } & Record<string, unknown>)[];
};

export type DadosCamera = {
  camera: { id: string; nome: string; credito?: string; largura: number; altura: number; duracao_s: number; fps_analise: number };
  zonas: ZonaCamera[];
  alertas: AlertaLoja[];
  analises_postura: AnalisePostura[];
  resumo: { pessoas: number; eventos: Record<string, number>; poses: number; consultas_ia: number };
  configuracao: {
    ajustes: Record<string, number>;
    variaveis: Record<string, number>;
    regras: RegraCfg[];
    alertas: Record<TipoAlerta, { nome: string; janela_s: number; entrega: string[] }>;
    padroes: Record<string, { descricao: string; ligado: boolean; fases: { nome: string; min_quadros: number; condicoes: Record<string, unknown>[] }[]; confianca_minima_alerta: number; ia_quadros: number; ia_confianca_minima: number }>;
    ia_modelo: string;
  };
  linha_do_tempo: { t: number; p: PessoaQuadro[] }[];
};

export const CAMERAS = [{ id: 'referencia-intel', nome: 'Loja de referência (vídeo da Intel)' }];

export const base = (camera: string) => `/bonanza/prevencao/${camera}`;

export async function dadosCamera(camera: string): Promise<DadosCamera | null> {
  if (!CAMERAS.some((c) => c.id === camera)) return null;
  try {
    const arq = path.join(process.cwd(), 'public', 'bonanza', 'prevencao', camera, 'dados.json');
    return JSON.parse(await readFile(arq, 'utf8')) as DadosCamera;
  } catch {
    return null;
  }
}

export async function todosAlertas(): Promise<{ camera: DadosCamera['camera']; alerta: AlertaLoja }[]> {
  const saida = [];
  for (const c of CAMERAS) {
    const d = await dadosCamera(c.id);
    if (d) for (const a of d.alertas) saida.push({ camera: d.camera, alerta: a });
  }
  return saida;
}

export async function alertaPorId(camera: string, id: string) {
  const d = await dadosCamera(camera);
  const a = d?.alertas.find((x) => x.id === id);
  return d && a ? { dados: d, alerta: a } : null;
}
