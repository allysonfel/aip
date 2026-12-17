"use client";

import type { ReactNode } from "react";

export default function BotaoConfirmar({ pergunta, children, className }: { pergunta: string; children: ReactNode; className?: string }) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(e) => {
        if (!confirm(pergunta)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
