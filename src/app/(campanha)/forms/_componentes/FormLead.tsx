"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CAMPOS_UTM, CARGOS, FAIXAS_CAMERAS, SEGMENTOS } from "@/lib/leads/opcoes";
import { dispararLead, idsDoNavegador, novoEventId } from "@/lib/leads/pixel";
import { digitosWhatsapp, mascaraWhatsapp, whatsappValido } from "@/lib/leads/telefone";

type Campo = "nome" | "whatsapp" | "segmento" | "cargo" | "faixa_cameras" | "consentimento";
type Erros = Partial<Record<Campo, string>>;

const CHAVE_UTM = "aip_forms_utm";

/** UTMs e ids de clique lidos quando a página abre (mantém os da primeira visita da sessão). */
function lerCampanha(): Record<string, string> {
  const daUrl: Record<string, string> = {};
  try {
    const p = new URLSearchParams(location.search);
    for (const k of CAMPOS_UTM) {
      const v = p.get(k)?.trim();
      if (v) daUrl[k] = v.slice(0, 300);
    }
    if (Object.keys(daUrl).length) {
      sessionStorage.setItem(CHAVE_UTM, JSON.stringify(daUrl));
      return daUrl;
    }
    return JSON.parse(sessionStorage.getItem(CHAVE_UTM) ?? "{}");
  } catch {
    return daUrl;
  }
}

const CAMPO =
  "w-full rounded-none border border-white/15 bg-[#1c1c1c] px-5 py-3.5 text-[1rem] text-white outline-none transition-colors placeholder:text-white/35 focus:border-white aria-invalid:border-[#ff8a80]";

function Rotulo({ id, texto, erro, children }: { id: string; texto: string; erro?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block font-[family-name:var(--shield-mono)] text-[0.6875rem] uppercase tracking-[0.14em] text-white/70">
        {texto} <span className="text-white/45" aria-hidden>*</span>
      </label>
      {children}
      {erro ? (
        <p id={`${id}-erro`} className="mt-1.5 text-sm text-[#ff8a80]">
          {erro}
        </p>
      ) : null}
    </div>
  );
}

function Lista({ id, nome, opcoes, valor, erro, aoMudar }: { id: string; nome: string; opcoes: readonly string[]; valor: string; erro?: string; aoMudar: (v: string) => void }) {
  return (
    <div className="relative">
      <select
        id={id}
        name={nome}
        value={valor}
        required
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? `${id}-erro` : undefined}
        onChange={(e) => aoMudar(e.target.value)}
        className={`${CAMPO} appearance-none pr-10 ${valor ? "" : "text-white/45"}`}
      >
        <option value="" disabled>
          Selecione
        </option>
        {opcoes.map((o) => (
          <option key={o} value={o} className="bg-[#111] text-white">
            {o}
          </option>
        ))}
      </select>
      <svg aria-hidden viewBox="0 0 12 12" className="pointer-events-none absolute right-4 top-1/2 h-3 w-3 -translate-y-1/2 text-white/60" fill="none" stroke="currentColor" strokeWidth="1.5">
        <path d="m2.5 4.5 3.5 3.5 3.5-3.5" />
      </svg>
    </div>
  );
}

export default function FormLead({ pixelId }: { pixelId: string }) {
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [segmento, setSegmento] = useState("");
  const [cargo, setCargo] = useState("");
  const [faixa, setFaixa] = useState("");
  const [consentimento, setConsentimento] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [erros, setErros] = useState<Erros>({});
  const [erroGeral, setErroGeral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const campanha = useRef<Record<string, string>>({});
  const inicio = useRef(0);
  const sucessoRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    campanha.current = lerCampanha();
    inicio.current = Date.now();
  }, []);

  useEffect(() => {
    if (sucesso !== null) sucessoRef.current?.focus({ preventScroll: true });
  }, [sucesso]);

  function validar(): Erros {
    const e: Erros = {};
    if (nome.trim().length < 2) e.nome = "Informe seu nome.";
    if (!whatsappValido(whatsapp)) e.whatsapp = "Informe um WhatsApp válido, com DDD: (00) 00000-0000.";
    if (!segmento) e.segmento = "Escolha o segmento.";
    if (!cargo) e.cargo = "Escolha o cargo.";
    if (!faixa) e.faixa_cameras = "Escolha a quantidade de câmeras.";
    if (!consentimento) e.consentimento = "Marque a autorização para podermos falar com você.";
    return e;
  }

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    if (enviando) return;
    setErroGeral("");
    const e = validar();
    setErros(e);
    if (Object.keys(e).length) {
      const primeiro = (["nome", "whatsapp", "segmento", "cargo", "faixa_cameras", "consentimento"] as Campo[]).find((c) => e[c]);
      document.getElementById(primeiro === "faixa_cameras" ? "lead-faixa" : `lead-${primeiro}`)?.focus();
      return;
    }
    setEnviando(true);
    const eventId = pixelId ? novoEventId() : null;
    const { fbp, fbc } = idsDoNavegador();
    const digitos = digitosWhatsapp(whatsapp);
    try {
      const r = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: nome.trim(),
          whatsapp: digitos,
          segmento,
          cargo,
          faixa_cameras: faixa,
          consentimento,
          site_empresa: honeypot,
          tempo_ms: Date.now() - inicio.current,
          utm: campanha.current,
          pagina: location.href.split("#")[0],
          referencia: document.referrer || null,
          event_id: eventId,
          fbp,
          fbc,
        }),
      });
      const j = (await r.json().catch(() => ({}))) as { ok?: boolean; erro?: string; erros?: Erros };
      if (!r.ok || !j.ok) {
        if (j.erros) setErros(j.erros);
        setErroGeral(j.erro ?? (j.erros ? "Confira os campos destacados." : "Não conseguimos enviar agora. Tente de novo em instantes."));
        return;
      }
      if (eventId) dispararLead(pixelId, eventId, { nome: nome.trim(), whatsapp: digitos });
      setSucesso(nome.trim().split(/\s+/)[0]);
    } catch {
      setErroGeral("Sem conexão no momento. Confira a internet e tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  if (sucesso !== null) {
    return (
      <div id="lead-sucesso" ref={sucessoRef} tabIndex={-1} role="status" className="flex min-h-[22rem] flex-col justify-center py-6 outline-none">
        <span aria-hidden className="mb-6 flex h-12 w-12 items-center justify-center rounded-full border border-[var(--aip-visao)] text-[var(--aip-visao)]">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
        </span>
        <p className="titulo-coluna text-[1.875rem]">Recebemos seus dados, {sucesso}!</p>
        <p className="corpo mt-3">Nossa equipe vai entrar em contato pelo WhatsApp em breve para o seu diagnóstico gratuito.</p>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={enviar} noValidate className="grid gap-4" aria-describedby={erroGeral ? "lead-erro-geral" : undefined}>
      <Rotulo id="lead-nome" texto="Nome" erro={erros.nome}>
        <input
          id="lead-nome"
          name="nome"
          autoComplete="name"
          required
          maxLength={120}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Seu nome"
          aria-invalid={erros.nome ? true : undefined}
          aria-describedby={erros.nome ? "lead-nome-erro" : undefined}
          className={CAMPO}
        />
      </Rotulo>
      <Rotulo id="lead-whatsapp" texto="WhatsApp" erro={erros.whatsapp}>
        <input
          id="lead-whatsapp"
          name="whatsapp"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          required
          value={whatsapp}
          onChange={(e) => setWhatsapp(mascaraWhatsapp(e.target.value))}
          onBlur={() => whatsapp && !whatsappValido(whatsapp) && setErros((x) => ({ ...x, whatsapp: "Informe um WhatsApp válido, com DDD: (00) 00000-0000." }))}
          placeholder="(00) 00000-0000"
          aria-invalid={erros.whatsapp ? true : undefined}
          aria-describedby={erros.whatsapp ? "lead-whatsapp-erro" : undefined}
          className={CAMPO}
        />
      </Rotulo>
      <Rotulo id="lead-segmento" texto="Segmento" erro={erros.segmento}>
        <Lista id="lead-segmento" nome="segmento" opcoes={SEGMENTOS} valor={segmento} erro={erros.segmento} aoMudar={setSegmento} />
      </Rotulo>
      <Rotulo id="lead-cargo" texto="Cargo" erro={erros.cargo}>
        <Lista id="lead-cargo" nome="cargo" opcoes={CARGOS} valor={cargo} erro={erros.cargo} aoMudar={setCargo} />
      </Rotulo>
      <Rotulo id="lead-faixa" texto="Quantas câmeras você tem hoje?" erro={erros.faixa_cameras}>
        <Lista id="lead-faixa" nome="faixa_cameras" opcoes={FAIXAS_CAMERAS} valor={faixa} erro={erros.faixa_cameras} aoMudar={setFaixa} />
      </Rotulo>

      {/* Honeypot: invisível para pessoas, robôs costumam preencher. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="lead-site">Site da empresa</label>
        <input id="lead-site" name="site_empresa" tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} />
      </div>

      <div>
        <label htmlFor="lead-consentimento" className="flex cursor-pointer items-start gap-3 text-sm leading-snug text-white/80">
          <input
            id="lead-consentimento"
            name="consentimento"
            type="checkbox"
            checked={consentimento}
            onChange={(e) => setConsentimento(e.target.checked)}
            aria-invalid={erros.consentimento ? true : undefined}
            aria-describedby={erros.consentimento ? "lead-consentimento-erro" : undefined}
            className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--aip-visao)]"
          />
          <span>Autorizo a AIP a entrar em contato comigo pelo WhatsApp.</span>
        </label>
        {erros.consentimento ? (
          <p id="lead-consentimento-erro" className="mt-1.5 text-sm text-[#ff8a80]">
            {erros.consentimento}
          </p>
        ) : null}
      </div>

      {erroGeral ? (
        <p id="lead-erro-geral" role="alert" className="border border-[#ff8a80]/40 bg-[#ff8a80]/10 px-4 py-3 text-sm text-[#ffb4ab]">
          {erroGeral}
        </p>
      ) : null}

      <button type="submit" disabled={enviando} className="botao-cta mt-1 w-full">
        {enviando ? "Enviando…" : "Quero meu diagnóstico gratuito"}
        {!enviando && (
          <span aria-hidden className="botao-seta">
            <svg viewBox="0 0 18 12" className="h-3 w-[1.125rem]" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M1 6h15M11.5 1.5 16 6l-4.5 4.5" />
            </svg>
          </span>
        )}
      </button>
      <p className="text-center text-xs text-white/45">
        Seus dados ficam só com a AIP.{" "}
        <a href="/privacidade" className="underline underline-offset-2 hover:text-white">
          Política de privacidade
        </a>
      </p>
    </form>
  );
}
