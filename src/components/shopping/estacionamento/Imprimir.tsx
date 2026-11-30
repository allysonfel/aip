'use client';

export function BotaoImprimir() {
  return (
    <button onClick={() => window.print()} className="inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-semibold text-on-primary">
      Imprimir
    </button>
  );
}
