import { NextResponse } from "next/server";
import { inserirLead } from "@/lib/leads/db";
import { avisarLeadPorEmail } from "@/lib/leads/email";
import { enviarLeadCapi, eventIdValido, limparFbId } from "@/lib/leads/metaCapi";
import { CAMPOS_UTM, CARGOS, ehOpcao, FAIXAS_CAMERAS, SEGMENTOS } from "@/lib/leads/opcoes";
import { resumoDispositivo } from "@/lib/leads/dispositivo";
import { digitosWhatsapp, whatsappValido } from "@/lib/leads/telefone";

// Recebe o formulário da landing /forms. Anti-spam: honeypot, tempo mínimo
// na página e limite de envios por IP (em memória: o app roda numa
// instância só e o IP não fica gravado no banco).
const JANELAS = [
  { ms: 10 * 60_000, max: 3 },
  { ms: 24 * 3600_000, max: 8 },
];
const envios = new Map<string, number[]>();

function excedeu(ip: string): boolean {
  const agora = Date.now();
  if (envios.size > 5000) for (const [k, l] of envios) if (agora - (l.at(-1) ?? 0) > JANELAS[1].ms) envios.delete(k);
  const lista = (envios.get(ip) ?? []).filter((t) => agora - t < JANELAS[1].ms);
  if (JANELAS.some((j) => lista.filter((t) => agora - t < j.ms).length >= j.max)) {
    envios.set(ip, lista);
    return true;
  }
  lista.push(agora);
  envios.set(ip, lista);
  return false;
}

function ipDe(h: Headers): string | null {
  return h.get("cf-connecting-ip")?.trim() || h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || null;
}

const texto = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const opcional = (v: unknown, max = 300) => texto(v, max) || null;

export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!b || typeof b !== "object") return NextResponse.json({ ok: false, erro: "Envio inválido." }, { status: 400 });

  // Robô: campo escondido preenchido ou envio rápido demais. Responde
  // como sucesso para não ensinar o robô, e não grava nada.
  const tempo = Number(b.tempo_ms);
  if (texto(b.site_empresa) || (Number.isFinite(tempo) && tempo < 2500)) return NextResponse.json({ ok: true });

  const nome = texto(b.nome, 120).replace(/\s+/g, " ");
  const whatsapp = digitosWhatsapp(texto(b.whatsapp, 30));
  const erros: Record<string, string> = {};
  if (nome.length < 2) erros.nome = "Informe seu nome.";
  if (!whatsappValido(whatsapp)) erros.whatsapp = "Informe um WhatsApp válido com DDD.";
  if (!ehOpcao(SEGMENTOS, b.segmento)) erros.segmento = "Escolha o segmento.";
  if (!ehOpcao(CARGOS, b.cargo)) erros.cargo = "Escolha o cargo.";
  if (!ehOpcao(FAIXAS_CAMERAS, b.faixa_cameras)) erros.faixa_cameras = "Escolha a quantidade de câmeras.";
  if (b.consentimento !== true) erros.consentimento = "Marque a autorização para podermos falar com você.";
  if (Object.keys(erros).length) return NextResponse.json({ ok: false, erros }, { status: 422 });

  const ip = ipDe(req.headers);
  if (excedeu(ip ?? "sem-ip")) return NextResponse.json({ ok: false, erro: "Muitos envios em pouco tempo. Tente de novo mais tarde." }, { status: 429 });

  const utm = (b.utm && typeof b.utm === "object" ? b.utm : {}) as Record<string, unknown>;
  const ua = req.headers.get("user-agent")?.slice(0, 500) ?? null;
  const eventId = eventIdValido(b.event_id) ? b.event_id : null;
  const pagina = opcional(b.pagina, 500);

  let lead;
  try {
    lead = await inserirLead({
      nome,
      whatsapp,
      segmento: b.segmento as string,
      cargo: b.cargo as string,
      faixa_cameras: b.faixa_cameras as string,
      consentimento_em: new Date(),
      pagina,
      referencia: opcional(b.referencia, 500),
      ...(Object.fromEntries(CAMPOS_UTM.map((k) => [k, opcional(utm[k], 300)])) as Record<(typeof CAMPOS_UTM)[number], string | null>),
      dispositivo: resumoDispositivo(ua),
      user_agent: ua,
      meta_event_id: eventId,
    });
  } catch (e) {
    console.error("[leads] falha ao gravar lead:", e instanceof Error ? e.message : e);
    return NextResponse.json({ ok: false, erro: "Não conseguimos enviar agora. Tente de novo em instantes." }, { status: 500 });
  }

  // Tudo o que é externo roda em segundo plano e nunca derruba o envio.
  const origem = new URL(req.url);
  const base = process.env.SITE_PUBLICO_URL?.replace(/\/$/, "") || `https://${req.headers.get("x-forwarded-host") ?? origem.host}`;
  avisarLeadPorEmail(lead, base);
  if (eventId) {
    enviarLeadCapi({
      leadId: lead.id,
      nome,
      whatsapp,
      eventId,
      fbp: limparFbId(b.fbp),
      fbc: limparFbId(b.fbc),
      ip,
      userAgent: ua,
      url: pagina?.startsWith("https://") ? pagina.split("?")[0] : "https://aipbrasil.com/forms",
    });
  }
  return NextResponse.json({ ok: true });
}
