import type { ReactNode } from "react";
import Calculadora from "./Calculadora";
import Reveal from "./Reveal";
import { faixaPreco } from "../_config/economia";
import { dicionario, f } from "../_i18n/dicionario";
import { LOCALE, type Idioma } from "../_i18n/idiomas";

// Seção "Economia" (texto, simulador e destaques). Usada na página Câmeras IA
// e na landing /forms: um componente só, para as duas ficarem sempre iguais.
// Só o botão muda (link para o contato ou rolagem até o formulário).

// Ícones em linha fina dos destaques da economia.
const ICONES: Record<string, ReactNode> = {
  obra: <path d="M4 20h16 M6 20V10l6-5 6 5v10 M10 20v-5h4v5 M3 3l18 18" />,
  cabo: <path d="M4 12h5 M15 12h5 M9 9v6 M15 9v6 M9 12h6 M3 3l18 18" />,
  rapido: <path d="M13 3L5 14h6l-1 7 8-11h-6l1-7z" />,
};

function Destaques({ itens }: { itens: [keyof typeof ICONES, string][] }) {
  return (
    <ul className="grid gap-6 sm:grid-cols-3">
      {itens.map(([icone, texto], i) => (
        <li key={texto}>
          <Reveal atraso={i * 90} className="flex items-center gap-4 border-t border-white/10 pt-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 text-[#5FD3FF]">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                {ICONES[icone]}
              </svg>
            </span>
            <span className="font-medium text-white/90">{texto}</span>
          </Reveal>
        </li>
      ))}
    </ul>
  );
}

/** `botao`: o botão de cada página, com o texto de cameras.economiaBotao (sem botão, a seção fica só com o texto). */
export default function Economia({ idioma, botao }: { idioma: Idioma; botao?: ReactNode }) {
  const d = dicionario(idioma);
  const t = d.cameras;
  const preco = faixaPreco(idioma);
  const moeda = (v: number) => new Intl.NumberFormat(LOCALE[idioma], { style: "currency", currency: preco.moeda, maximumFractionDigits: 0 }).format(v);
  return (
    <section className="secao border-t border-linha">
      <div className="margem grid items-start gap-12 lg:grid-cols-[1fr_1.15fr] lg:gap-20">
        <Reveal className="lg:sticky lg:top-32">
          <p className="rotulo mb-4">{t.economiaRotulo}</p>
          <h2 className="titulo-secao">{t.economiaTitulo}</h2>
          <p className="corpo mt-6">{f(t.economiaTexto, { min: moeda(preco.minimo), max: moeda(preco.maximo) })}</p>
          {botao ? <div className="mt-8">{botao}</div> : null}
        </Reveal>
        <Reveal atraso={120}>
          <Calculadora />
          <p className="mt-4 text-xs leading-relaxed text-white/55">
            {t.economiaNota}
            {idioma !== "pt" && ` ${d.comum.notaMoeda}`}
          </p>
        </Reveal>
      </div>
      <div className="margem mt-16">
        <Destaques itens={[["obra", t.destaques[0]], ["cabo", t.destaques[1]], ["rapido", t.destaques[2]]]} />
      </div>
    </section>
  );
}
