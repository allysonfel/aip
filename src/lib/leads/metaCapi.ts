// API de Conversões da Meta para o pixel da AIP (separado do da Logos).
// Mesmo desenho do /quiz2 da Logos (metaCapiCore.ts): token só no corpo,
// dados pessoais em SHA-256, timeout de 3 s, nunca lança nem segura o
// formulário. Só envia com consentimento (a caixa LGPD do formulário).
//
// Variáveis (só no servidor):
//   META_PIXEL_AIP_ID         id do pixel da AIP (também usado no navegador)
//   META_CAPI_AIP_TOKEN       token da API de Conversões
//   META_CAPI_AIP_ENABLED     off | test | on (padrão off; "test" = só o
//                             número de teste 81 99802-7146)
//   META_CAPI_AIP_TEST_CODE   opcional: código de "Eventos de teste"
import { createHash } from "node:crypto";

const VERSAO_API = "v26.0";
const TIMEOUT_MS = 3_000;
const NUMERO_TESTE = "81998027146";

export function pixelAipId(): string {
  return (process.env.META_PIXEL_AIP_ID ?? "").replace(/\D/g, "");
}

function modo(): "off" | "test" | "on" {
  const v = (process.env.META_CAPI_AIP_ENABLED ?? "").trim().toLowerCase();
  return v === "on" || v === "test" ? v : "off";
}

const sha = (v: string) => createHash("sha256").update(v, "utf8").digest("hex");

function normNome(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z\s-]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const EVENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function eventIdValido(v: unknown): v is string {
  return typeof v === "string" && EVENT_ID.test(v);
}

/** Cookies _fbp/_fbc: só o formato da Meta, nada mais. */
export function limparFbId(v: unknown): string | null {
  return typeof v === "string" && /^fb\.\d\.\d{10,16}\.[\w-]{1,500}$/.test(v) ? v : null;
}

export type DadosLeadCapi = {
  leadId: number;
  nome: string;
  whatsapp: string; // 11 dígitos
  eventId: string;
  fbp: string | null;
  fbc: string | null;
  ip: string | null;
  userAgent: string | null;
  url: string;
};

export function montarEventoLead(d: DadosLeadCapi, agora = new Date()) {
  const partes = normNome(d.nome).split(" ").filter(Boolean);
  const ud: Record<string, string | string[]> = { country: [sha("br")], external_id: [sha(`aip-${d.leadId}`)], ph: [sha(`55${d.whatsapp}`)] };
  if (partes[0]) ud.fn = [sha(partes[0])];
  if (partes.length > 1) ud.ln = [sha(partes.slice(1).join(" "))];
  if (d.fbp) ud.fbp = d.fbp;
  if (d.fbc) ud.fbc = d.fbc;
  if (d.ip) ud.client_ip_address = d.ip;
  if (d.userAgent) ud.client_user_agent = d.userAgent;
  return {
    event_name: "Lead",
    event_time: Math.floor(agora.getTime() / 1000),
    event_id: d.eventId,
    action_source: "website",
    event_source_url: d.url,
    user_data: ud,
    custom_data: {},
  };
}

/** Envia o Lead em segundo plano. Quem chama não espera e nunca recebe erro. */
export function enviarLeadCapi(d: DadosLeadCapi): void {
  const m = modo();
  const token = (process.env.META_CAPI_AIP_TOKEN ?? "").trim();
  const pixel = pixelAipId();
  if (m === "off" || !token || !pixel || !d.userAgent) return;
  if (m === "test" && d.whatsapp !== NUMERO_TESTE) return;
  const corpo: Record<string, unknown> = { data: [montarEventoLead(d)], access_token: token };
  const teste = (process.env.META_CAPI_AIP_TEST_CODE ?? "").trim();
  if (teste) corpo.test_event_code = teste;
  void (async () => {
    try {
      const r = await fetch(`https://graph.facebook.com/${VERSAO_API}/${pixel}/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corpo),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!r.ok) {
        const j = (await r.json().catch(() => null)) as { error?: { code?: number } } | null;
        console.warn(`[metaCapiAip] Lead recusado pela Meta: HTTP ${r.status}${j?.error?.code ? ` código ${j.error.code}` : ""}.`);
      }
    } catch (e) {
      console.warn(`[metaCapiAip] Lead não enviado: ${e instanceof Error && e.name === "TimeoutError" ? "timeout" : "falha de rede"}.`);
    }
  })();
}
