// Nomes e explicações da prevenção na loja (usados no servidor e no navegador).

export const ZONA = {
  ALTO_VALOR: { nome: 'Alto valor', cor: '#f59e0b', explicacao: 'Gôndolas de produtos caros e pequenos (bebidas, carnes, higiene, chocolates). Quem entra aqui tem a postura analisada.' },
  CAIXA: { nome: 'Caixa', cor: '#22c55e', explicacao: 'Frente de caixa e autoatendimento. Passar por aqui marca a sessão como "visitou o caixa".' },
  SAIDA: { nome: 'Saída', cor: '#3b82f6', explicacao: 'Porta da loja. Chegar aqui vindo do alto valor sem passar no caixa gera alerta.' },
  RESTRITA: { nome: 'Restrita', cor: '#ef4444', explicacao: 'Estoque, câmara fria, área de funcionários. Qualquer entrada gera alerta crítico.' },
} as const;

export const ALERTA = {
  OCULTACAO: { curto: 'Ocultação', explicacao: 'A postura mostrou a mão levando algo da prateleira para a cintura ou o bolso por vários segundos, e a IA de imagem confirmou.' },
  SAIU_SEM_PAGAR: { curto: 'Saiu sem passar no caixa', explicacao: 'Esteve no alto valor e chegou à saída sem passar pelo caixa. Vira crítico se a ocultação já tinha sido apontada.' },
  PERMANENCIA: { curto: 'Permanência longa', explicacao: 'Ficou mais tempo que o limite no alto valor. Sozinho não é furto: serve para o fiscal passar por perto.' },
  VISITAS_REPETIDAS: { curto: 'Visitas repetidas', explicacao: 'Voltou várias vezes à mesma gôndola de alto valor.' },
  AREA_RESTRITA: { curto: 'Área restrita', explicacao: 'Entrou numa área só de funcionários.' },
} as const;

export const GRAVIDADE = {
  AVISO: { nome: 'Aviso', variante: 'warning' },
  CRITICO: { nome: 'Crítico', variante: 'error' },
} as const;

export const EVENTO: Record<string, string> = {
  entrada_zona: 'entra na zona',
  saida_zona: 'sai da zona',
  permanencia_zona: 'continua na zona',
  resultado_postura: 'a análise de postura termina',
};

export const OPERADOR: Record<string, string> = { igual: '=', diferente: '≠', maior: '>', maior_igual: '≥', menor: '<', menor_igual: '≤' };

export const CAMPO: Record<string, string> = {
  'visitas_por_zona[zona_id]': 'visitas a esta zona',
  visitou_alto_valor: 'passou no alto valor',
  visitou_caixa: 'passou no caixa',
  postura_status: 'resultado da postura',
  permanencia_s: 'segundos na zona',
};

/** Retorno do fiscal sobre o alerta (guardado no navegador neste protótipo). */
export const RETORNO = {
  abordou: { nome: 'Abordei, cliente pagou', tom: 'sucesso' },
  furto: { nome: 'Furto confirmado', tom: 'erro' },
  falso: { nome: 'Falso alarme', tom: 'neutro' },
} as const;
export type Retorno = keyof typeof RETORNO;

export function mmss(t: number) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
