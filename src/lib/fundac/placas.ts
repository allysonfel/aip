// Leitura de placas (etapa 4): regras comuns do painel. A placa serve só para a segurança da feira:
// nada de consulta de dono, endereço ou serviço externo.

export const PADRAO_ANTIGA = /^[A-Z]{3}[0-9]{4}$/;
export const PADRAO_MERCOSUL = /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/;

export const ESTADOS = { lida: 'Lida', possivel: 'Possível', parcial: 'Parcial', nao_legivel: 'Não legível' } as const;
export type Estado = keyof typeof ESTADOS;

/** Deixa só letras, números e os coringas da busca (? = um caractere, * = vários). */
export const limparPlaca = (s: unknown) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9?*]/g, '').slice(0, 10);

export const padraoDe = (p: string) => (PADRAO_ANTIGA.test(p) ? 'antiga' : PADRAO_MERCOSUL.test(p) ? 'mercosul' : null);

const PARECIDOS = ['O0DQU', 'I1LJ', 'B8', 'S5', 'Z2', 'G6', 'A4', 'T7'];
const parecidos = (a: string, b: string) => a === b || PARECIDOS.some((g) => g.includes(a) && g.includes(b));

/**
 * A placa guardada combina com o que foi buscado?
 * 'exata' = bate; 'possivel' = bate só porque a leitura tem caractere duvidoso (?) ou parecido (O/0, I/1, B/8...). null = não.
 * Busca sem coringa vale como trecho (parte da placa).
 */
export function combina(guardada: string, busca: string): 'exata' | 'possivel' | null {
  if (!busca) return 'exata';
  if (!guardada) return null;
  const temCoringa = /[?*]/.test(busca);
  const re = new RegExp(`^${temCoringa ? '' : '.*'}${busca.replace(/\?/g, '.').replace(/\*/g, '.*')}${temCoringa ? '' : '.*'}$`);
  if (!guardada.includes('?') && re.test(guardada)) return 'exata';
  // leitura com dúvida ou caractere parecido: tenta encaixar o trecho buscado em cada posição
  const alvo = busca.replace(/\*/g, '');
  if (!alvo || /\*/.test(busca)) return null;
  for (let k = 0; k + alvo.length <= guardada.length; k++) {
    if (temCoringa && (k !== 0 || alvo.length !== guardada.length)) continue;
    let ok = true, duvida = 0;
    for (let i = 0; i < alvo.length && ok; i++) {
      const g = guardada[k + i], b = alvo[i];
      if (b === '?' || g === b) continue;
      if (g === '?' || parecidos(g, b)) duvida++;
      else ok = false;
    }
    if (ok && duvida > 0 && duvida <= 2) return 'possivel';
    if (ok && duvida === 0) return 'exata';
  }
  return null;
}
