'use client';

import { useMemo } from 'react';
import { useSimulacaoShopping } from '@/components/shopping/AlternarSimulacao';
import { agoraDemo } from '@/lib/shopping/demo';
import { itemDoBanco, itensSimulados, type AlertaSerial } from '@/lib/shopping/itensAlerta';
import type { Autoridade } from '@/lib/shopping/modulosTipos';
import type { GrupoAlerta } from '@/lib/shopping/tiposAlerta';
import { PainelAlertas } from './Alertas';

/** Lista de alertas nos dois modos: Simulação (dia simulado) e Real (banco + motor). */
export function AlertasPorModo({ reais, autoridades, grupos, vazioReal }: { reais: AlertaSerial[]; autoridades: Autoridade[]; grupos?: GrupoAlerta[]; vazioReal?: string }) {
  const [simulacao] = useSimulacaoShopping();
  const itens = useMemo(() => {
    if (simulacao) {
      const a = agoraDemo();
      return itensSimulados(a.data, a.hora * 60 + a.minuto, grupos);
    }
    return reais.map(itemDoBanco);
  }, [simulacao, reais, grupos]);
  return (
    <div>
      {!simulacao && (
        <p className="mb-3 rounded-sm bg-surface-container-low px-3 py-2 text-xs text-on-surface-variant">
          Modo Real: alertas gravados no sistema (motor de visão, lojistas, buscas e testes). Ligue a simulação no canto superior para ver um dia completo de exemplo.
        </p>
      )}
      <PainelAlertas itens={itens} autoridades={autoridades} grupos={grupos} vazio={simulacao ? 'Nenhum alerta simulado.' : (vazioReal ?? 'Nenhum alerta gravado nos últimos 7 dias.')} />
    </div>
  );
}
