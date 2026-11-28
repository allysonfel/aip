import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { sql } from '@/lib/db';
import { registrarAuditoria } from '@/lib/auditoria';

// Liga e desliga o motor de visão (app `visao-ia` no Coolify da VPS) pela tela
// de Configurações. Ele fica DESLIGADO no dia a dia (usa CPU e memória da VPS,
// que é dividida com outros clientes) e é ligado só para demonstração.
// Desliga sozinho depois de MOTOR_DESLIGAR_APOS_MIN minutos (padrão 120): na
// consulta do estado e pela rota /api/motor/verificar, chamada de 15 em 15
// minutos por uma tarefa agendada do Coolify.
//
// Variáveis no app do painel (Coolify):
//   COOLIFY_API_URL         ex.: https://painel.187.53.106.163.sslip.io/api/v1
//   COOLIFY_MOTOR_TOKEN     token da API do Coolify (permissão de deploy)
//   COOLIFY_MOTOR_APP_UUID  uuid do app visao-ia
//   MOTOR_DESLIGAR_APOS_MIN opcional, padrão 120
//   MOTOR_CRON_CHAVE        segredo da rota /api/motor/verificar (32+ caracteres)

export type EstadoMotor = 'ligado' | 'ligando' | 'desligado' | 'sem_configuracao' | 'erro';

function config() {
  const api = process.env.COOLIFY_API_URL?.replace(/\/+$/, '');
  const token = process.env.COOLIFY_MOTOR_TOKEN;
  const app = process.env.COOLIFY_MOTOR_APP_UUID;
  return api && token && app && /^[a-z0-9]+$/i.test(app) ? { api, token, app } : null;
}

export const limiteMinutos = () => {
  const n = Number(process.env.MOTOR_DESLIGAR_APOS_MIN);
  return Number.isFinite(n) && n >= 10 && n <= 24 * 60 ? n : 120;
};

async function coolify<T>(c: NonNullable<ReturnType<typeof config>>, caminho: string, metodo: 'GET' | 'POST' = 'GET'): Promise<T> {
  const chamar = (m: 'GET' | 'POST') =>
    fetch(`${c.api}${caminho}`, { method: m, headers: { Authorization: `Bearer ${c.token}`, Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(15_000) });
  let r = await chamar(metodo);
  // Versões do Coolify variam entre GET e POST nas ações de start/stop.
  if (r.status === 405) r = await chamar(metodo === 'POST' ? 'GET' : 'POST');
  if (!r.ok) {
    // Detalhe só no log do servidor; a tela recebe mensagem genérica.
    console.error('[motor] Coolify respondeu', r.status, caminho);
    throw new Error('coolify');
  }
  return (await r.json().catch(() => ({}))) as T;
}

/** Último "motor ligado" da auditoria: é o "ligado desde". */
async function ligadoDesde(): Promise<Date | null> {
  const [r] = await sql<{ criado_em: Date }[]>`
    SELECT criado_em FROM auditoria WHERE acao = 'motor_ligado' ORDER BY criado_em DESC LIMIT 1
  `;
  return r?.criado_em ?? null;
}

async function estadoBruto(c: NonNullable<ReturnType<typeof config>>): Promise<EstadoMotor> {
  const a = await coolify<{ status?: string }>(c, `/applications/${c.app}`);
  const s = (a.status ?? '').toLowerCase();
  if (s.startsWith('running')) return 'ligado';
  if (s.startsWith('starting') || s.startsWith('restarting') || s.includes('progress')) return 'ligando';
  return 'desligado';
}

export async function estadoMotor(): Promise<{ estado: EstadoMotor; desde: string | null; limiteMin: number }> {
  const c = config();
  const limiteMin = limiteMinutos();
  if (!c) return { estado: 'sem_configuracao', desde: null, limiteMin };
  try {
    let estado = await estadoBruto(c);
    let desde: Date | null = null;
    if (estado !== 'desligado') {
      desde = await ligadoDesde();
      if (estado === 'ligado' && desde && Date.now() - desde.getTime() > limiteMin * 60_000) {
        await desligarMotor();
        await registrarAuditoria({ empresaId: null, usuarioId: null, acao: 'motor_desligado', detalhes: { automatico: true, apos_min: limiteMin } }).catch(() => {});
        estado = 'desligado';
        desde = null;
      }
    }
    return { estado, desde: desde ? desde.toISOString() : null, limiteMin };
  } catch {
    return { estado: 'erro', desde: null, limiteMin };
  }
}

export async function ligarMotor(): Promise<void> {
  const c = config();
  if (!c) throw new Error('sem_configuracao');
  if ((await estadoBruto(c)) !== 'desligado') return; // já está ligado ou subindo
  await coolify(c, `/applications/${c.app}/start`, 'POST');
}

export async function desligarMotor(): Promise<void> {
  const c = config();
  if (!c) throw new Error('sem_configuracao');
  await coolify(c, `/applications/${c.app}/stop`, 'POST');
}

/** Confere a chave da tarefa agendada em tempo constante. */
export function chaveCronValida(recebida: string | null): boolean {
  const esperada = process.env.MOTOR_CRON_CHAVE ?? '';
  if (esperada.length < 32 || !recebida) return false;
  const a = Buffer.from(recebida);
  const b = Buffer.from(esperada);
  return a.length === b.length && timingSafeEqual(a, b);
}
