import { NextRequest, NextResponse } from 'next/server';
import { chaveCronValida, estadoMotor } from '@/lib/shopping/motor';

// GET /api/motor/verificar: chamada de 15 em 15 minutos por uma tarefa agendada
// do Coolify no app do painel. Se o motor estiver ligado há mais que o limite,
// estadoMotor() desliga e registra na auditoria. Só com a chave da tarefa
// (cabeçalho x-cron-chave); sem sessão de usuário.
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!chaveCronValida(req.headers.get('x-cron-chave'))) {
    return NextResponse.json({ erro: 'não autorizado' }, { status: 401 });
  }
  const r = await estadoMotor();
  return NextResponse.json({ estado: r.estado, desde: r.desde, limite_min: r.limiteMin });
}
