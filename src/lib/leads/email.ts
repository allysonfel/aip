// Aviso de lead novo por e-mail (Resend, API HTTP; sem dependência nova).
// Variáveis: RESEND_API_KEY, LEADS_EMAIL_AVISO (destino; padrão
// contato@logoscompany.io) e LEADS_EMAIL_REMETENTE (padrão
// "AIP <contato@logoscompany.io>", domínio já verificado no Resend).
// Nunca segura nem quebra o envio do formulário: só registra no log.
import type { Lead } from "./db";
import { NOME_STATUS } from "./opcoes";
import { mascaraWhatsapp } from "./telefone";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function linhasDoLead(l: Lead): [string, string][] {
  const quando = new Date(l.criado_em).toLocaleString("pt-BR", { timeZone: "America/Recife", dateStyle: "short", timeStyle: "short" });
  const linhas: [string, string][] = [
    ["Nome", l.nome],
    ["WhatsApp", mascaraWhatsapp(l.whatsapp)],
    ["Segmento", l.segmento],
    ["Cargo", l.cargo],
    ["Câmeras", l.faixa_cameras],
    ["Data/hora", quando],
    ["Página", l.pagina ?? "-"],
    ["Status", NOME_STATUS[l.status]],
  ];
  for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"] as const) if (l[k]) linhas.push([k, l[k]!]);
  if (l.referencia) linhas.push(["Veio de", l.referencia]);
  if (l.dispositivo) linhas.push(["Dispositivo", l.dispositivo]);
  if (l.duplicado_de) linhas.push(["Atenção", `mesmo WhatsApp do lead #${l.duplicado_de}`]);
  return linhas;
}

export function avisarLeadPorEmail(l: Lead, urlPainel: string): void {
  const chave = (process.env.RESEND_API_KEY ?? "").trim();
  if (!chave) {
    console.warn("[leads] RESEND_API_KEY não configurada: aviso por e-mail não enviado.");
    return;
  }
  const para = (process.env.LEADS_EMAIL_AVISO ?? "").trim() || "contato@logoscompany.io";
  const de = (process.env.LEADS_EMAIL_REMETENTE ?? "").trim() || "AIP <contato@logoscompany.io>";
  const linhas = linhasDoLead(l);
  const link = `${urlPainel}/admin/leads/${l.id}`;
  const html = `<!doctype html><html lang="pt-BR"><body style="margin:0;padding:24px;background:#f4f7f6;font-family:Arial,Helvetica,sans-serif;color:#1e2124">
<table role="presentation" width="100%" style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #dcdcdc;border-radius:12px">
<tr><td style="padding:24px 28px 8px"><p style="margin:0;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#636363">AIP · Landing /forms</p>
<h1 style="margin:8px 0 0;font-size:20px">Lead novo: ${esc(l.nome)}</h1></td></tr>
<tr><td style="padding:12px 28px"><table role="presentation" width="100%" style="border-collapse:collapse;font-size:14px">
${linhas.map(([k, v]) => `<tr><td style="padding:6px 0;color:#636363;width:120px;vertical-align:top">${esc(k)}</td><td style="padding:6px 0">${esc(v)}</td></tr>`).join("")}
</table></td></tr>
<tr><td style="padding:8px 28px 28px"><a href="${esc(link)}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;font-weight:bold;font-size:14px;padding:12px 22px;border-radius:6px">Abrir no painel</a></td></tr>
</table></body></html>`;
  const text = [`Lead novo na landing /forms (AIP)`, "", ...linhas.map(([k, v]) => `${k}: ${v}`), "", `Painel: ${link}`].join("\n");
  void (async () => {
    try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: de, to: [para], subject: `Lead novo AIP: ${l.nome} · ${l.segmento}`, html, text }),
        signal: AbortSignal.timeout(8_000),
      });
      if (!r.ok) console.warn(`[leads] aviso por e-mail recusado pelo Resend: HTTP ${r.status}.`);
    } catch {
      console.warn("[leads] aviso por e-mail não enviado: falha de rede ou timeout.");
    }
  })();
}
