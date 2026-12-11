'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { ativarIA, pausarIA } from '@/app/(painel)/ia-acoes';
import { cn } from '@/lib/cn';
import type { EstadoIA } from '@/lib/ia';

const hora = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

const TEXTO: Record<EstadoIA['fase'], string> = {
  pausada: 'IA pausada – modo demonstração',
  ligando: 'Ligando a IA… (as câmeras entram em até 1 minuto)',
  ativa: 'IA ativa',
  pausando: 'Pausando a IA…',
  sem_supervisor: 'IA ligada no painel, mas o motor não está respondendo',
};

// Aviso discreto no topo de todas as telas; o botão só aparece para o admin.
export function ControleIA({ estado, admin }: { estado: EstadoIA; admin: boolean }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [horas, setHoras] = useState(String(estado.autoDesligarH));
  const transicao = estado.fase === 'ligando' || estado.fase === 'pausando' || estado.fase === 'sem_supervisor';

  useEffect(() => {
    const id = setInterval(() => router.refresh(), transicao ? 4000 : 30000);
    return () => clearInterval(id);
  }, [router, transicao]);

  const ativar = () => {
    const h = Number(horas.replace(',', '.'));
    const msg = h > 0 ? `Ativar a IA agora? Ela desliga sozinha em ${h} h.` : 'Ativar a IA agora, sem desligamento automático?';
    if (!window.confirm(msg)) return;
    iniciar(async () => {
      await ativarIA(h);
      router.refresh();
    });
  };
  const pausar = () => {
    if (!window.confirm('Pausar a IA agora? O painel, os eventos e os replays continuam disponíveis.')) return;
    iniciar(async () => {
      await pausarIA();
      router.refresh();
    });
  };

  const cor =
    estado.fase === 'ativa'
      ? 'border-success/40 bg-success-container text-on-success-container'
      : estado.fase === 'pausada'
        ? 'border-outline-variant bg-surface-container-low text-on-surface-variant'
        : 'border-warning bg-warning-container text-on-warning-container';

  return (
    <div className={cn('mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-sm border px-3 py-1.5 text-xs print:hidden', cor)}>
      <span className="flex items-center gap-2 font-medium">
        <span className={cn('inline-block size-2 rounded-full', estado.fase === 'ativa' ? 'bg-success' : estado.fase === 'pausada' ? 'bg-outline' : 'animate-pulse bg-warning')} />
        {TEXTO[estado.fase]}
      </span>
      {estado.fase === 'ativa' && estado.desligarEm && <span>desliga sozinha às {hora(estado.desligarEm)}</span>}
      {admin && (
        <span className="ml-auto flex items-center gap-2">
          {!estado.ativa && (
            <label className="flex items-center gap-1">
              desligar após
              <input
                value={horas}
                onChange={(e) => setHoras(e.target.value)}
                inputMode="decimal"
                className="w-10 rounded-sm border border-outline-variant bg-surface px-1 py-0.5 text-right text-on-surface"
                aria-label="Horas até desligar sozinha (0 = não desligar)"
              />
              h
            </label>
          )}
          <button
            type="button"
            disabled={pendente || estado.fase === 'pausando'}
            onClick={estado.ativa ? pausar : ativar}
            className={cn(
              'rounded-sm px-3 py-1 font-semibold disabled:opacity-50',
              estado.ativa ? 'border border-outline bg-surface text-on-surface hover:bg-surface-container' : 'bg-primary text-on-primary hover:opacity-90',
            )}
          >
            {pendente ? 'Aguarde…' : estado.ativa ? 'Pausar IA' : 'Ativar IA'}
          </button>
        </span>
      )}
    </div>
  );
}
