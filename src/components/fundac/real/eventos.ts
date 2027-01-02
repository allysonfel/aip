'use client';

// Eventos ao vivo da central (modo Real/Teste): uma conexão só (EventSource em /api/fundac/eventos),
// repassada para as páginas por um evento do navegador. O servidor já filtra pelo modo.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Notificacao } from '../Shell';

export type EventoFundac =
  | { tipo: 'alerta'; id: number; teste: boolean; camera: number; fogo?: boolean }
  | { tipo: 'alerta_atualizado'; id: number; teste: boolean; duracao_s: number; saiu: boolean; fogo?: boolean }
  | { tipo: 'camera'; id: number; status: string; motivo?: string }
  | { tipo: 'areas'; id: number; camera: number }
  | { tipo: 'ocorrencia'; id: number; teste: boolean; titulo: string }
  | { tipo: 'veiculo'; id: number; teste: boolean; camera: number }
  | { tipo: 'conectado' };
export type AlertaReal = {
  id: number; tipo: string; gravidade: 'critico' | 'alto' | 'atencao'; descricao: string; status: 'aberto' | 'confirmado' | 'descartado' | 'acionado';
  camera_id: number | null; camera: string | null; area_id: number | null; area: string | null; criado_em: string; objeto: { classe?: string; numero?: number; video_s?: number | null; veiculo_id?: number; placa_lida?: string; placa_lista?: string; resultado?: 'confirmada' | 'possivel'; fogo?: boolean; fumaca?: boolean; cresceu?: boolean; area_pct?: number } | null; teste: boolean;
  atualizado_em?: string | null; tem_clipe?: boolean;
  entrou_em: string | null; saiu_em: string | null; duracao_s: number | null; espera_s: number | null; ocorrencia_id: number | null;
  marcacao: { resultado: 'certo' | 'errado'; motivo: string | null; por: string | null; em: string } | null;
};

// ---------------------------------------------------------------- som discreto do alerta (dá para desligar)
const CHAVE_SOM = 'fundac-som';
export const somLigado = () => { try { return localStorage.getItem(CHAVE_SOM) !== '0'; } catch { return true; } };
let audio: AudioContext | null = null;
/** Som próprio de fumaça e fogo (prioridade máxima): 3 toques graves e agudos alternados, mais forte que o da cerca. */
export function tocarFogo() {
  if (!somLigado()) return;
  try {
    audio = audio ?? new AudioContext();
    const t = audio.currentTime;
    for (let i = 0; i < 6; i++) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = 'square';
      o.frequency.value = i % 2 ? 1040 : 780;
      const t0 = t + i * 0.22;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.09, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
      o.connect(g).connect(audio.destination);
      o.start(t0);
      o.stop(t0 + 0.21);
    }
  } catch {
    /* navegador sem áudio */
  }
}
export function tocarAlerta(fogo = false) {
  if (fogo) return tocarFogo();
  if (!somLigado()) return;
  try {
    audio = audio ?? new AudioContext();
    const t = audio.currentTime;
    for (const [i, f] of [660, 880].entries()) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = 'sine';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + i * 0.16);
      g.gain.exponentialRampToValueAtTime(0.06, t + i * 0.16 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.16 + 0.14);
      o.connect(g).connect(audio.destination);
      o.start(t + i * 0.16);
      o.stop(t + i * 0.16 + 0.15);
    }
  } catch {
    /* navegador sem áudio */
  }
}
export function useSom(): [boolean, () => void] {
  const [ligado, setLigado] = useState(true);
  useEffect(() => { setLigado(somLigado()); }, []);
  const alternar = () => {
    const novo = !ligado;
    setLigado(novo);
    try { localStorage.setItem(CHAVE_SOM, novo ? '1' : '0'); } catch { /* sem localStorage */ }
    if (novo) tocarAlerta();
  };
  return [ligado, alternar];
}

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
  useEvento((e) => {
    if (e.tipo === 'alerta') { tocarAlerta(!!e.fogo); carregar(); }
    else if (e.tipo === 'alerta_atualizado') carregar();
  }, ativo);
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
