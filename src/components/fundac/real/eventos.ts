'use client';

// Eventos ao vivo da central (modo Real/Teste): uma conexão só (EventSource em /api/fundac/eventos),
// repassada para as páginas por um evento do navegador. O servidor já filtra pelo modo.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Notificacao } from '../Shell';

export type EventoFundac = { tipo: 'alerta'; id: number; teste: boolean; camera: number } | { tipo: 'camera'; id: number; status: string; motivo?: string } | { tipo: 'conectado' };
export type AlertaReal = {
  id: number; tipo: string; gravidade: 'critico' | 'alto' | 'atencao'; descricao: string; status: 'aberto' | 'confirmado' | 'descartado' | 'acionado';
  camera_id: number | null; camera: string | null; area: string | null; criado_em: string; objeto: { classe?: string; numero?: number } | null; teste: boolean;
  marcacao: { resultado: 'certo' | 'errado'; por: string | null; em: string } | null;
};

let fonte: EventSource | null = null;
let usuarios = 0;

function abrir() {
  if (fonte) return;
  fonte = new EventSource('/api/fundac/eventos');
  fonte.onmessage = (m) => {
    try {
      window.dispatchEvent(new CustomEvent('fundac-evento', { detail: JSON.parse(m.data) }));
    } catch {
      /* ignora */
    }
  };
}

/** Recebe cada evento ao vivo enquanto o componente estiver na tela. */
export function useEvento(aoReceber: (e: EventoFundac) => void, ativo = true) {
  const ref = useRef(aoReceber);
  useEffect(() => {
    ref.current = aoReceber;
  });
  useEffect(() => {
    if (!ativo) return;
    usuarios += 1;
    abrir();
    const h = (e: Event) => ref.current((e as CustomEvent<EventoFundac>).detail);
    window.addEventListener('fundac-evento', h);
    return () => {
      window.removeEventListener('fundac-evento', h);
      usuarios -= 1;
      if (usuarios <= 0 && fonte) {
        fonte.close();
        fonte = null;
      }
    };
  }, [ativo]);
}

export const horaCurta = (iso: string) => {
  const d = new Date(iso);
  const hoje = new Date();
  const h = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === hoje.toDateString() ? h : `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${h}`;
};

export async function buscarAlertas(q = 'limite=20'): Promise<AlertaReal[]> {
  const r = await fetch(`/api/fundac/alertas?${q}`, { cache: 'no-store' });
  if (!r.ok) return [];
  return ((await r.json()) as { alertas: AlertaReal[] }).alertas;
}

/** Sino do modo Real/Teste: últimos alertas verdadeiros; "lida" fica no navegador. */
export function useAlertasAoVivo(ativo: boolean) {
  const [alertas, setAlertas] = useState<AlertaReal[]>([]);
  const [lidas, setLidas] = useState<Set<number>>(new Set());
  const carregar = useCallback(() => {
    if (ativo) void buscarAlertas().then(setAlertas);
  }, [ativo]);
  useEffect(() => {
    carregar();
    try {
      setLidas(new Set(JSON.parse(localStorage.getItem('fundac-lidas') ?? '[]') as number[]));
    } catch {
      /* sem localStorage */
    }
  }, [carregar]);
  useEvento((e) => { if (e.tipo === 'alerta') carregar(); }, ativo);
  const notificacoes: Notificacao[] = alertas.map((a) => ({
    id: String(a.id), tipo: 'Alerta', texto: `${a.tipo} · ${a.descricao}`, local: a.camera ?? 'Câmera', hora: horaCurta(a.criado_em),
    lida: lidas.has(a.id) || a.status !== 'aberto', href: '/fundac/alertas',
  })) as unknown as Notificacao[];
  const marcarLida = (id?: string) => {
    const novo = new Set(lidas);
    for (const a of alertas) if (!id || String(a.id) === id) novo.add(a.id);
    setLidas(novo);
    try {
      localStorage.setItem('fundac-lidas', JSON.stringify([...novo].slice(-500)));
    } catch {
      /* sem localStorage */
    }
  };
  return { notificacoes, marcarLida };
}
