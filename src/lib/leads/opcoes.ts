// Opções do formulário da landing /forms e do painel /admin/leads.
// A mesma lista valida o envio no servidor e preenche os filtros do painel.

export const SEGMENTOS = ["Prefeitura/órgão público", "Comércio/varejo", "Condomínio", "Indústria/empresa", "Outro"] as const;
export const CARGOS = ["Proprietário/sócio", "Gestor/gerente", "Segurança/TI", "Secretário/servidor público", "Outro"] as const;
export const FAIXAS_CAMERAS = ["Nenhuma", "1 a 4", "5 a 10", "11 a 25", "26 a 50", "51 a 100", "101 a 250", "251 a 500", "Mais de 500"] as const;

export const STATUS = ["novo", "contatado", "respondeu", "reuniao", "proposta", "fechado", "perdido"] as const;
export type StatusLead = (typeof STATUS)[number];

export const NOME_STATUS: Record<StatusLead, string> = {
  novo: "Novo",
  contatado: "Contatado",
  respondeu: "Respondeu",
  reuniao: "Reunião marcada",
  proposta: "Proposta enviada",
  fechado: "Fechado",
  perdido: "Perdido",
};

export function ehStatus(v: unknown): v is StatusLead {
  return typeof v === "string" && (STATUS as readonly string[]).includes(v);
}

export function ehOpcao<T extends readonly string[]>(lista: T, v: unknown): v is T[number] {
  return typeof v === "string" && (lista as readonly string[]).includes(v);
}

// Parâmetros de campanha lidos da URL quando a página abre.
export const CAMPOS_UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"] as const;
export type CampoUtm = (typeof CAMPOS_UTM)[number];
