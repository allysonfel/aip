import 'server-only';
import { createHmac } from 'node:crypto';
import { normalizarPlaca } from './placas';

// Placa codificada (HMAC-SHA256 com chave secreta) para as estatísticas de
// permanência e recorrência: dá para saber que é o mesmo carro sem guardar a
// placa aberta. A chave fica na variável AIP_CHAVE_PLACA (nunca no código).
// Sem ela, as estatísticas por placa ficam desligadas.

export function chavePlacaConfigurada(): boolean {
  return (process.env.AIP_CHAVE_PLACA ?? '').length >= 16;
}

export function codificarPlaca(placa: string): string | null {
  const chave = process.env.AIP_CHAVE_PLACA ?? '';
  if (chave.length < 16) return null;
  return createHmac('sha256', chave).update(normalizarPlaca(placa)).digest('hex').slice(0, 32);
}
