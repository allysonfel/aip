// Cerca digital: regras comuns ao painel (navegador) e às rotas. Sem nada secreto aqui.

export type Alvo = 'pessoa' | 'veiculo' | 'ambos';
export type Ponto = [number, number]; // 0 a 1 (fração da largura e da altura da imagem)
export type AreaCerca = {
  id: number; camera_id: number; nome: string; poligono: Ponto[]; alvo: Alvo; dias: number[];
  hora_inicio: string | null; hora_fim: string | null; tempo_min_s: number; ativa: boolean; distante: boolean;
  atualizado_em: string; atualizado_por: string | null;
};
export type Escala = { colunas: number; linhas: number; altura: (number | null)[][] | null };

export const NOME_ALVO: Record<Alvo, string> = { pessoa: 'Pessoa', veiculo: 'Veículo', ambos: 'Pessoa e veículo' };
export const DIAS_CURTOS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
export const DIAS_NOMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
export const MOTIVOS_ERRADO = [
  ['animal', 'Animal'],
  ['sombra_reflexo', 'Sombra ou reflexo'],
  ['funcionario', 'Funcionário autorizado'],
  ['area_mal_desenhada', 'Área mal desenhada'],
  ['outro', 'Outro'],
] as const;
export type MotivoErrado = (typeof MOTIVOS_ERRADO)[number][0];

/** Altura mínima típica de uma pessoa (fração da altura da imagem) para a IA enxergar bem.
 *  Medido nos vídeos de teste: abaixo de ~11% da altura (≈60 px em 540) a detecção começa a falhar. */
export const ALTURA_MINIMA = 0.11;

function dentro(p: Ponto, pol: Ponto[]): boolean {
  let d = false;
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
    const [xi, yi] = pol[i];
    const [xj, yj] = pol[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) d = !d;
  }
  return d;
}

/** A área fica numa parte da imagem em que as pessoas aparecem pequenas demais? Usa a altura
 *  típica das pessoas que a IA já viu em cada parte da imagem; sem essa medida, usa a posição
 *  (parte de cima da imagem costuma ser longe). */
export function areaDistante(pol: Ponto[], escala: Escala | null): { distante: boolean; altura: number | null } {
  if (pol.length < 3) return { distante: false, altura: null };
  const g = escala?.altura;
  if (g && escala) {
    const alturas: number[] = [];
    for (let l = 0; l < escala.linhas; l++) {
      for (let c = 0; c < escala.colunas; c++) {
        const v = g[l]?.[c];
        if (v != null && dentro([(c + 0.5) / escala.colunas, (l + 0.5) / escala.linhas], pol)) alturas.push(v);
      }
    }
    if (!alturas.length) {
      // área pequena: as células vizinhas dos pés (pontos de baixo da área)
      const ys = pol.map((p) => p[1]);
      const yb = Math.max(...ys);
      const xc = pol.reduce((s, p) => s + p[0], 0) / pol.length;
      const l0 = Math.min(escala.linhas - 1, Math.floor(yb * escala.linhas));
      const c0 = Math.min(escala.colunas - 1, Math.floor(xc * escala.colunas));
      for (let dl = -1; dl <= 1; dl++) for (let dc = -1; dc <= 1; dc++) {
        const v = g[l0 + dl]?.[c0 + dc];
        if (v != null) alturas.push(v);
      }
    }
    if (alturas.length) {
      alturas.sort((a, b) => a - b);
      const med = alturas[Math.floor(alturas.length / 2)];
      return { distante: med < ALTURA_MINIMA, altura: med };
    }
  }
  return { distante: Math.max(...pol.map((p) => p[1])) < 0.45, altura: null };
}

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Valida os campos de uma área. Com `parcial`, só o que veio. Devolve os campos limpos ou o erro. */
export function validarArea(b: Record<string, unknown>, parcial = false): { campos: Partial<Omit<AreaCerca, 'id' | 'camera_id' | 'distante' | 'atualizado_em' | 'atualizado_por'>> } | { erro: string } {
  const campos: Record<string, unknown> = {};
  if (!parcial || 'nome' in b) {
    const nome = String(b.nome ?? '').trim().slice(0, 60);
    if (!nome) return { erro: 'Dê um nome para a área.' };
    campos.nome = nome;
  }
  if (!parcial || 'poligono' in b) {
    const p = b.poligono;
    if (!Array.isArray(p) || p.length < 3 || p.length > 24) return { erro: 'A área precisa de 3 a 24 pontos.' };
    const pts: Ponto[] = [];
    for (const q of p) {
      if (!Array.isArray(q) || q.length !== 2) return { erro: 'Ponto inválido.' };
      const x = Number(q[0]);
      const y = Number(q[1]);
      if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 1 || y < 0 || y > 1) return { erro: 'Ponto fora da imagem.' };
      pts.push([Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000]);
    }
    campos.poligono = pts;
  }
  if (!parcial || 'alvo' in b) {
    if (!['pessoa', 'veiculo', 'ambos'].includes(String(b.alvo))) return { erro: 'Escolha pessoa, veículo ou os dois.' };
    campos.alvo = b.alvo;
  }
  if (!parcial || 'dias' in b) {
    const d = Array.isArray(b.dias) ? [...new Set(b.dias.map(Number))].filter((x) => Number.isInteger(x) && x >= 0 && x <= 6).sort() : [];
    if (!d.length) return { erro: 'Escolha pelo menos um dia.' };
    campos.dias = d;
  }
  if (!parcial || 'hora_inicio' in b || 'hora_fim' in b) {
    const ini = b.hora_inicio ? String(b.hora_inicio).slice(0, 5) : null;
    const fim = b.hora_fim ? String(b.hora_fim).slice(0, 5) : null;
    if ((ini && !HORA.test(ini)) || (fim && !HORA.test(fim))) return { erro: 'Horário inválido (use HH:MM).' };
    if (!!ini !== !!fim) return { erro: 'Preencha o início e o fim do horário, ou deixe o dia todo.' };
    if (ini && ini === fim) return { erro: 'O início e o fim do horário são iguais.' };
    campos.hora_inicio = ini;
    campos.hora_fim = fim;
  }
  if (!parcial || 'tempo_min_s' in b) {
    const t = b.tempo_min_s === undefined || b.tempo_min_s === '' || b.tempo_min_s === null ? 2 : Number(b.tempo_min_s);
    if (!Number.isFinite(t) || t < 0.5 || t > 120) return { erro: 'Tempo mínimo dentro: de 0,5 a 120 segundos.' };
    campos.tempo_min_s = Math.round(t * 10) / 10;
  }
  if ('ativa' in b) campos.ativa = b.ativa !== false;
  return { campos: campos as never };
}

export function textoHorario(a: Pick<AreaCerca, 'dias' | 'hora_inicio' | 'hora_fim'>): string {
  const dias = a.dias.length === 7 ? 'todos os dias' : a.dias.map((d) => DIAS_NOMES[d]).join(', ');
  if (!a.hora_inicio || !a.hora_fim) return `${dias}, o dia todo`;
  const vira = a.hora_fim < a.hora_inicio ? ' (vira a noite)' : '';
  return `${dias}, ${a.hora_inicio} às ${a.hora_fim}${vira}`;
}

/** Está no horário agora (horário de Recife)? Mesma regra do motor. */
export function noHorario(a: Pick<AreaCerca, 'dias' | 'hora_inicio' | 'hora_fim'>, agora = new Date()): boolean {
  const partes = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Recife', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(agora);
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(partes.find((p) => p.type === 'weekday')?.value ?? 'Sun');
  const hm = `${partes.find((p) => p.type === 'hour')?.value}:${partes.find((p) => p.type === 'minute')?.value}`.replace(/^24/, '00');
  const { hora_inicio: ini, hora_fim: fim, dias } = a;
  if (!ini || !fim) return dias.includes(wd);
  if (ini < fim) return dias.includes(wd) && hm >= ini && hm < fim;
  if (hm >= ini) return dias.includes(wd);
  if (hm < fim) return dias.includes((wd + 6) % 7);
  return false;
}
