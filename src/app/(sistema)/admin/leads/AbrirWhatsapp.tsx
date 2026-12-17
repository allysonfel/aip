"use client";

import { useState } from "react";

/** Mensagem pronta e editável; o botão só abre a conversa (wa.me). O envio é manual. */
export default function AbrirWhatsapp({ numero, primeiroNome }: { numero: string; primeiroNome: string }) {
  const [texto, setTexto] = useState(
    `Olá, ${primeiroNome}! Aqui é da AIP. Recebemos seu pedido de diagnóstico gratuito pela nossa página e queria entender melhor a sua operação e as câmeras que você tem hoje. Podemos conversar?`,
  );
  return (
    <div className="grid gap-2">
      <label htmlFor="msg-whatsapp" className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
        Mensagem (edite antes de abrir)
      </label>
      <textarea
        id="msg-whatsapp"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        rows={4}
        className="w-full rounded-sm border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
      />
      <a
        href={`https://wa.me/${numero}?text=${encodeURIComponent(texto)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-10 items-center justify-center gap-2 rounded-sm bg-[#16a34a] px-4 text-sm font-semibold text-white hover:opacity-90"
      >
        <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 20l1.2-4.1A8.3 8.3 0 1 1 8.4 19L4 20Z" />
        </svg>
        Abrir WhatsApp
      </a>
      <p className="text-xs text-on-surface-variant">Abre a conversa com o texto acima. Depois de falar, mude o status para Contatado.</p>
    </div>
  );
}
