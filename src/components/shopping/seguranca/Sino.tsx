'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

/** Sino da Segurança: conta os alertas abertos e avisa os novos (som + notificação do navegador). */
export function SinoAlertas() {
  const [abertos, setAbertos] = useState(0);
  const [ultimo, setUltimo] = useState<string | null>(null);
  const desde = useRef(Date.now());
  useEffect(() => {
    let parar = false;
    const buscar = async () => {
      try {
        const r = await fetch(`/api/shopping/alertas?desde=${desde.current}`, { cache: 'no-store' });
        if (r.ok) {
          const d: { agora: number; abertos: number; novos: { id: number; titulo: string; prioridade: number }[] } = await r.json();
          desde.current = d.agora;
          setAbertos(d.abertos);
          if (d.novos.length) {
            setUltimo(d.novos[0].titulo);
            tocar(d.novos.some((n) => n.prioridade === 1));
            if ('Notification' in window && Notification.permission === 'granted') for (const n of d.novos.slice(0, 3)) new Notification('Alerta de segurança', { body: n.titulo, tag: `aip-${n.id}` });
          }
        }
      } catch {}
      if (!parar) setTimeout(buscar, 15000);
    };
    buscar();
    return () => {
      parar = true;
    };
  }, []);
  const pedir = () => 'Notification' in window && Notification.permission === 'default' && void Notification.requestPermission();
  return (
    <div className="fixed right-4 top-16 z-40 flex flex-col items-end gap-2 print:hidden max-lg:top-28">
      <Link href="/shopping-caruaru/seguranca" onClick={pedir} className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-md ${abertos ? 'border-error bg-error text-on-error' : 'border-outline-variant bg-surface/95 text-on-surface'}`} title="Central de alertas">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z" /><path d="M10 20a2 2 0 0 0 4 0" /></svg>
        {abertos ? `${abertos} alerta(s) aberto(s)` : 'Sem alertas abertos'}
      </Link>
      {ultimo && (
        <button onClick={() => setUltimo(null)} className="max-w-xs rounded-md bg-error px-3 py-2 text-left text-xs font-medium text-on-error shadow-lg">
          Novo alerta: {ultimo}
        </button>
      )}
    </div>
  );
}

function tocar(urgente: boolean) {
  try {
    const ctx = new AudioContext();
    for (let i = 0; i < (urgente ? 3 : 1); i++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.15, ctx.currentTime + i * 0.35);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.35 + 0.3);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.35);
      o.stop(ctx.currentTime + i * 0.35 + 0.3);
    }
  } catch {}
}
