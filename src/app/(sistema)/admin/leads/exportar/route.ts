import { adminAtual } from "@/lib/leads/adminSessao";
import { lerFiltros, listarLeads } from "@/lib/leads/db";
import { NOME_STATUS } from "@/lib/leads/opcoes";
import { mascaraWhatsapp } from "@/lib/leads/telefone";

// CSV dos leads com os mesmos filtros da lista. Separador ";" e BOM para o
// Excel em português abrir com acentos e colunas certas.
export async function GET(req: Request) {
  if (!(await adminAtual())) return new Response("Entre de novo.", { status: 401 });
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const leads = await listarLeads(lerFiltros(params), 50_000);
  const cel = (v: unknown) => {
    const s = v == null ? "" : String(v);
    // Evita fórmula no Excel (=, +, -, @) e escapa aspas.
    const seguro = /^[=+\-@]/.test(s) ? `'${s}` : s;
    return `"${seguro.replace(/"/g, '""')}"`;
  };
  const data = (d: Date | null) => (d ? new Date(d).toLocaleString("pt-BR", { timeZone: "America/Recife" }) : "");
  const cab = ["ID", "Data/hora", "Nome", "WhatsApp", "Segmento", "Cargo", "Câmeras", "Status", "Primeiro contato", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid", "Página", "Veio de", "Dispositivo", "Duplicado de"];
  const linhas = leads.map((l) =>
    [l.id, data(l.criado_em), l.nome, mascaraWhatsapp(l.whatsapp), l.segmento, l.cargo, l.faixa_cameras, NOME_STATUS[l.status], data(l.primeiro_contato_em), l.utm_source, l.utm_medium, l.utm_campaign, l.utm_content, l.utm_term, l.fbclid, l.gclid, l.pagina, l.referencia, l.dispositivo, l.duplicado_de]
      .map(cel)
      .join(";"),
  );
  const corpo = "\uFEFF" + [cab.map(cel).join(";"), ...linhas].join("\r\n");
  const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Recife" });
  return new Response(corpo, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="leads-aip-${hoje}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
