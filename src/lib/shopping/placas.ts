// Placas brasileiras: padrão antigo (ABC1234) e Mercosul (ABC1D23).
// Sem nada de servidor: a tela usa para validar e mascarar.

export const RE_PLACA = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/;

export function normalizarPlaca(p: string): string {
  return p.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function placaValida(p: string): boolean {
  return RE_PLACA.test(normalizarPlaca(p));
}

export function tipoPlaca(p: string): 'mercosul' | 'antiga' | null {
  const n = normalizarPlaca(p);
  if (!RE_PLACA.test(n)) return null;
  return /[A-Z]/.test(n[4]) ? 'mercosul' : 'antiga';
}

/** Exibição: ABC-1234 (antiga) ou ABC1D23 (Mercosul). */
export function formatarPlaca(p: string): string {
  const n = normalizarPlaca(p);
  return tipoPlaca(n) === 'antiga' ? `${n.slice(0, 3)}-${n.slice(3)}` : n;
}

/** Placa parcialmente mascarada para telas e vídeos de demonstração: QRX-1•••. */
export function mascararPlaca(p: string): string {
  const n = normalizarPlaca(p);
  if (n.length < 5) return n;
  return `${n.slice(0, 3)}-${n[3]}•••`;
}

/** Busca parcial: "Q", "QRX", "1D2", "QRX*23". Asterisco vale qualquer coisa. */
export function placaBate(placa: string, consulta: string): boolean {
  const q = consulta.toUpperCase().replace(/[^A-Z0-9*?]/g, '');
  if (!q) return true;
  const n = normalizarPlaca(placa);
  if (!/[*?]/.test(q)) return n.includes(q);
  const re = new RegExp(q.replace(/\*/g, '.*').replace(/\?/g, '.'));
  return re.test(n);
}
