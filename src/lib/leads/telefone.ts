// WhatsApp brasileiro do formulário: máscara (00) 00000-0000 e validação
// (DDD válido + celular com 9 na frente). Sem dependência de DOM: usado
// no navegador e no servidor.

const DDDS = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48, 49, 51, 53, 54, 55, 61, 62, 63, 64,
  65, 66, 67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87, 88, 89, 91, 92, 93, 94, 95, 96, 97, 98, 99,
]);

/** Só os dígitos, sem o 55 do país se a pessoa colou o número completo. */
export function digitosWhatsapp(valor: string): string {
  let d = valor.replace(/\D/g, "");
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  return d.slice(0, 11);
}

export function mascaraWhatsapp(valor: string): string {
  const d = digitosWhatsapp(valor);
  if (!d) return "";
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Celular válido: 11 dígitos, DDD existente e começando com 9. */
export function whatsappValido(valor: string): boolean {
  const d = digitosWhatsapp(valor);
  return d.length === 11 && DDDS.has(Number(d.slice(0, 2))) && d[2] === "9";
}

/** Número para o wa.me (com 55). */
export function whatsappInternacional(digitos: string): string {
  const d = digitosWhatsapp(digitos);
  return d ? `55${d}` : "";
}
