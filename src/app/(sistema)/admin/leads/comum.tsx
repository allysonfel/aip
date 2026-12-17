import { Badge } from "@/components/ui/Badge";
import { NOME_STATUS, type StatusLead } from "@/lib/leads/opcoes";

const VARIANTE: Record<StatusLead, "primary" | "secondary" | "success" | "warning" | "error" | "neutral"> = {
  novo: "primary",
  contatado: "secondary",
  respondeu: "warning",
  reuniao: "success",
  proposta: "secondary",
  fechado: "success",
  perdido: "neutral",
};

export function SeloStatus({ status }: { status: StatusLead }) {
  return <Badge variant={VARIANTE[status]}>{NOME_STATUS[status]}</Badge>;
}

export function dataHora(d: Date | string | null): string {
  return d ? new Date(d).toLocaleString("pt-BR", { timeZone: "America/Recife", day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "-";
}

export function origemCurta(l: { utm_campaign: string | null; utm_source: string | null; utm_medium: string | null; fbclid: string | null; gclid: string | null }): string {
  if (l.utm_campaign) return l.utm_campaign;
  if (l.utm_source) return [l.utm_source, l.utm_medium].filter(Boolean).join(" / ");
  if (l.fbclid) return "Meta (sem UTM)";
  if (l.gclid) return "Google (sem UTM)";
  return "Direto";
}

export function duracao(min: number | null): string {
  if (min == null) return "-";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 48) return `${h} h ${min % 60 ? `${min % 60} min` : ""}`.trim();
  return `${Math.round(h / 24)} dias`;
}
