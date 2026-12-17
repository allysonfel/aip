// Meta Pixel da AIP (próprio, separado do da Logos) na landing /forms.
// Sempre trackSingle(<id>, ...): se outro pixel estiver na página, um
// track sem id mandaria o evento para os dois. Tudo em try/catch: pixel
// bloqueado nunca quebra o formulário.

export function bootstrapPixel(pixelId: string): string {
  const id = pixelId.replace(/\D/g, "");
  return `try{!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');if(!window.__aipPixelInit){window.__aipPixelInit=true;fbq('init','${id}');fbq('trackSingle','${id}','PageView');}}catch(e){}`;
}

type Fbq = (...args: unknown[]) => void;

export function novoEventId(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  const b = new Uint8Array(16);
  c?.getRandomValues?.(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Cookies _fbp/_fbc; sem _fbc mas com fbclid na URL, monta no formato da Meta. */
export function idsDoNavegador(): { fbp: string | null; fbc: string | null } {
  try {
    const ler = (n: string) => {
      const m = new RegExp(`(?:^|;\\s*)${n}=([^;]+)`).exec(document.cookie);
      return m ? decodeURIComponent(m[1]) : null;
    };
    let fbc = ler("_fbc");
    const fbclid = new URLSearchParams(location.search).get("fbclid");
    if (!fbc && fbclid) fbc = `fb.1.${Date.now()}.${fbclid}`;
    return { fbp: ler("_fbp"), fbc };
  } catch {
    return { fbp: null, fbc: null };
  }
}

const CHAVE = "aip_forms_lead_evento";
let disparado = false;

/**
 * Lead uma única vez (memória + localStorage), com o mesmo eventID que vai
 * pela API de Conversões. Os dados pessoais (correspondência avançada) só
 * vão porque a pessoa marcou a autorização do formulário.
 */
export function dispararLead(pixelId: string, eventId: string, dados: { nome: string; whatsapp: string }): void {
  if (!pixelId || disparado) return;
  disparado = true;
  try {
    if (localStorage.getItem(CHAVE)) return;
    localStorage.setItem(CHAVE, eventId);
  } catch {
    // modo privado: segue só com a memória
  }
  try {
    const fbq = (window as unknown as { fbq?: Fbq }).fbq;
    if (!fbq) return;
    const partes = dados.nome
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z\s-]/g, "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    const ud: Record<string, string> = { ph: `55${dados.whatsapp}`, country: "br" };
    if (partes[0]) ud.fn = partes[0];
    if (partes.length > 1) ud.ln = partes.slice(1).join(" ");
    fbq("init", pixelId, ud);
    fbq("trackSingle", pixelId, "Lead", {}, { eventID: eventId });
  } catch {
    // pixel bloqueado
  }
}

/** Já enviou o Lead neste navegador? (evita contar duas vezes a mesma pessoa) */
export function leadJaDisparado(): boolean {
  try {
    return Boolean(localStorage.getItem(CHAVE));
  } catch {
    return false;
  }
}
