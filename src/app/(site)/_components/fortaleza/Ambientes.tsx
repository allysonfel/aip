import Reveal from "../Reveal";
import { CENAS_AMBIENTES } from "./iso/CenasAmbientes";

/*
 * Os quatro ambientes em sequência, sem precisar clicar: cada bloco tem o texto
 * de um lado e uma cena noturna isométrica grande do outro. A barra no topo
 * serve só de atalho (âncoras).
 */

type Aba = { nome: string; publico: string; texto: string; itens: string[]; alt: string };

const ANCORAS = ["urbana", "empresarial", "rural", "residencial"];

export default function Ambientes({ abas, rotulo }: { abas: Aba[]; rotulo: string }) {
  return (
    <div>
      <nav aria-label={rotulo} className="grid grid-cols-2 border border-white/10 sm:flex">
        {abas.map((aba, i) => (
          <a
            key={aba.nome}
            href={`#ambiente-${ANCORAS[i]}`}
            className="flex items-center gap-3 border-white/10 px-5 py-4 text-[0.9375rem] text-white/75 transition-colors hover:bg-white/[0.04] hover:text-white max-sm:[&:nth-child(-n+2)]:border-b max-sm:[&:nth-child(odd)]:border-r sm:flex-1 sm:[&:not(:last-child)]:border-r"
          >
            <span className="font-[family-name:var(--sh-mono)] text-[0.6875rem] tracking-[0.14em] text-[#5fd3ff]">{String(i + 1).padStart(2, "0")}</span>
            {aba.nome}
          </a>
        ))}
      </nav>

      <div className="mt-6 space-y-6 lg:space-y-8">
        {abas.map((aba, i) => {
          const Cena = CENAS_AMBIENTES[i];
          return (
            <article key={aba.nome} id={`ambiente-${ANCORAS[i]}`} className="grid border border-white/10 bg-[#0b0c0d] lg:grid-cols-[0.62fr_1.38fr]">
              <Reveal className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
                <p className="flex items-center gap-3 font-[family-name:var(--sh-mono)] text-[0.75rem] uppercase tracking-[0.16em] text-white/50">
                  <span className="text-[#5fd3ff]">{String(i + 1).padStart(2, "0")}</span>
                  {aba.publico}
                </p>
                <h3 className="mt-4 text-[2rem] leading-tight tracking-[-0.03em] text-white sm:text-[2.5rem]">{aba.nome}</h3>
                <p className="mt-4 text-lg leading-relaxed text-white/75">{aba.texto}</p>
                <ul className="mt-6 space-y-2.5">
                  {aba.itens.map((item) => (
                    <li key={item} className="flex items-start gap-3 text-[1rem] leading-snug text-white/85">
                      <span aria-hidden className="mt-[0.55em] h-px w-3 shrink-0 bg-[#5fd3ff]" />
                      {item}
                    </li>
                  ))}
                </ul>
              </Reveal>
              <Reveal atraso={120} className="border-t border-white/10 lg:border-l lg:border-t-0">
                <Cena id={`amb-${ANCORAS[i]}`} alt={aba.alt} />
              </Reveal>
            </article>
          );
        })}
      </div>
    </div>
  );
}
