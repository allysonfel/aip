import { HEX_COR, type Cor, type FotoSim } from '@/lib/shopping/simSeguranca';
import { HEX_VEICULO, type CorVeiculo } from '@/lib/shopping/simEstacionamento';
import { AVISO_LGPD } from '@/lib/shopping/tiposAlerta';
import { POSICAO_NA_PLANTA } from '@/lib/shopping/casos';
import type { Andar } from '@/lib/shopping/planta';

// Quadro ilustrativo do modo Simulação: desenho no lugar da foto da câmera
// (o modo Simulação não tem imagem real). Sempre com o selo "Simulação".

function Pessoa({ x, escala = 1, cima, baixo, bone, mochila }: { x: number; escala?: number; cima: string; baixo: string; bone?: boolean; mochila?: boolean }) {
  return (
    <g transform={`translate(${x} ${118 - 86 * escala}) scale(${escala})`}>
      {mochila && <rect x="-14" y="22" width="10" height="24" rx="3" fill="#3b3b3b" />}
      <circle cx="0" cy="10" r="8" fill="#c8a27c" />
      {bone && <path d="M-9 7a9 9 0 0 1 18 0h6v3h-24z" fill="#222" />}
      <rect x="-11" y="20" width="22" height="30" rx="5" fill={cima} stroke="#0003" />
      <rect x="-10" y="48" width="9" height="36" rx="3" fill={baixo} stroke="#0003" />
      <rect x="1" y="48" width="9" height="36" rx="3" fill={baixo} stroke="#0003" />
    </g>
  );
}

export function CenaSimulada({ foto, rotulo, hora, className = '' }: { foto: FotoSim; rotulo?: string; hora?: string; className?: string }) {
  const n = foto.pessoas ?? 1;
  const xs = Array.from({ length: n }, (_, i) => 100 + (n === 1 ? 0 : (i - (n - 1) / 2) * (150 / Math.max(1, n - 1)) * (n > 3 ? 1.4 : 1)));
  const outras: Cor[] = ['azul', 'preto', 'branco', 'verde', 'cinza', 'vermelho'];
  return (
    <svg viewBox="0 0 200 120" className={`block w-full rounded-sm bg-[#1b2230] ${className}`} role="img" aria-label="Ilustração do modo Simulação">
      <defs>
        <linearGradient id="piso" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a3346" />
          <stop offset="1" stopColor="#3b465d" />
        </linearGradient>
      </defs>
      <rect x="0" y="62" width="200" height="58" fill="url(#piso)" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <line key={i} x1={100 + (i - 2.5) * 12} y1="62" x2={100 + (i - 2.5) * 70} y2="120" stroke="#ffffff10" />
      ))}
      {foto.veiculo ? (
        <g transform="translate(40 60)">
          <rect x="0" y="18" width="120" height="30" rx="6" fill={HEX_VEICULO[(foto.cor1 as unknown as CorVeiculo)] ?? '#ddd'} stroke="#0005" />
          <rect x="22" y="2" width="70" height="22" rx="6" fill="#9fb3c8" stroke="#0005" />
          <circle cx="25" cy="50" r="9" fill="#111" />
          <circle cx="95" cy="50" r="9" fill="#111" />
          <rect x="48" y="34" width="26" height="9" rx="1" fill="#fff" stroke="#1e3a8a" />
        </g>
      ) : (
        xs.map((x, i) => (
          <Pessoa key={i} x={x} escala={n > 3 ? 0.75 : 1} cima={HEX_COR[i === 0 ? foto.cor1 : outras[i % outras.length]]} baixo={HEX_COR[i === 0 ? foto.cor2 : 'azul']} bone={i === 0 && foto.bone} mochila={i === 0 && foto.mochila} />
        ))
      )}
      <rect x="4" y="4" width="54" height="11" rx="2" fill="#f59e0b" />
      <text x="31" y="12.2" textAnchor="middle" fontSize="7" fontWeight="700" fill="#111">SIMULAÇÃO</text>
      {rotulo && (
        <text x="196" y="12" textAnchor="end" fontSize="6.5" fill="#ffffffcc">
          {rotulo}
        </text>
      )}
      {hora && (
        <text x="196" y="114" textAnchor="end" fontSize="6.5" fill="#ffffffcc" fontFamily="monospace">
          {hora}
        </text>
      )}
    </svg>
  );
}

export function NotaLgpd({ className = '' }: { className?: string }) {
  return <p className={`text-[11px] text-on-surface-variant ${className}`}>{AVISO_LGPD}</p>;
}

/** Câmera de demonstração (com vídeo real) mais perto de um ponto da planta, para "acompanhar ao vivo". */
export function cameraDemoMaisPerto(andar: Andar, x: number, y: number): string | null {
  let melhor: [string, number] | null = null;
  for (const [id, p] of Object.entries(POSICAO_NA_PLANTA)) {
    if (p.andar !== andar) continue;
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (!melhor || d < melhor[1]) melhor = [id, d];
  }
  return melhor?.[0] ?? null;
}
