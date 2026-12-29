import Reveal from "../Reveal";

/*
 * Os quatro ambientes em sequência, sem precisar clicar: cada bloco tem o texto
 * de um lado e a imagem (4:3, inteira, sem corte) do outro; no celular a imagem
 * vem antes do texto. A cerca azul já faz parte da imagem: por cima só passa um
 * brilho leve, recortado pelos próprios pixels da linha (camada "-linha").
 * A barra no topo serve só de atalho (âncoras).
 */

type Aba = { nome: string; publico: string; texto: string; itens: string[]; alt: string };

const ANCORAS = ["urbana", "empresarial", "rural", "condominio"];
const M = "/site/media/fortaleza-360-ambiente-";
// aproximação sem tirar a linha azul do quadro (rural e condomínio encostam na borda esquerda)
const ZOOM: Record<string, { s: number; o: string }> = {
  urbana: { s: 1.04, o: "50% 55%" },
  empresarial: { s: 1.04, o: "50% 55%" },
  rural: { s: 1.015, o: "0% 100%" },
  condominio: { s: 1.015, o: "0% 100%" },
};

export default function Ambientes({ abas, rotulo, ilustrativa }: { abas: Aba[]; rotulo: string; ilustrativa: string }) {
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
          const id = ANCORAS[i];
          const z = ZOOM[id];
          return (
            <article key={aba.nome} id={`ambiente-${id}`} className="grid border border-white/10 bg-[#0b0c0d] lg:grid-cols-[0.62fr_1.38fr]">
              <Reveal className="order-2 flex flex-col justify-center p-6 sm:p-8 lg:order-1 lg:p-10">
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
              <Reveal atraso={120} className="order-1 border-b border-white/10 lg:order-2 lg:border-b-0 lg:border-l">
                <figure className="m-0">
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-black">
                    <div className="f3-amb-zoom absolute inset-0" style={{ transformOrigin: z.o, ["--f3-zoom" as string]: String(z.s) }}>
                      <img
                        src={`${M}${id}.webp`}
                        srcSet={`${M}${id}-p.webp 800w, ${M}${id}.webp 1600w`}
                        sizes="(min-width: 1024px) 60vw, 100vw"
                        alt={aba.alt}
                        width={1600}
                        height={1200}
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 h-full w-full object-contain"
                      />
                      <img src={`${M}${id}-linha.webp`} alt="" aria-hidden width={1600} height={1200} loading="lazy" decoding="async" className="f3-amb-brilho absolute inset-0 h-full w-full object-contain" style={{ animationDelay: `${i * -1.7}s` }} />
                    </div>
                  </div>
                  <figcaption className="px-4 py-2.5 font-[family-name:var(--sh-mono)] text-[0.625rem] uppercase tracking-[0.16em] text-white/40 sm:px-5">{ilustrativa}</figcaption>
                </figure>
              </Reveal>
            </article>
          );
        })}
      </div>
    </div>
  );
}
