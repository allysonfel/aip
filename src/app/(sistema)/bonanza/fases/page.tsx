import Link from 'next/link';
import { TituloPagina, Aviso } from '@/components/bonanza/Comum';

const TELAS = [
  { grupo: 'Autoatendimento', itens: [
    ['/bonanza/fases/resumo-autoatendimento', 'Resumo do autoatendimento', 'Ocorrências, valor em risco e horários (dados de exemplo).'],
    ['/bonanza/gravacoes', 'Gravações', 'Vídeos encenados pela Intel no autoatendimento com o que a IA marcou.'],
    ['/bonanza/autoatendimento', 'Autoatendimento ao vivo', 'Terminal com câmera de cima do leitor e das sacolas.'],
    ['/bonanza/terminal', 'Terminal do cliente', 'Tela do cliente com o replay do item não registrado.'],
    ['/bonanza/prevencao', 'Barreiras de prevenção', 'As 9 barreiras do mercado (trava de quantidade, balança da sacola, portão com QR...).'],
    ['/bonanza/fases/pesquisa-autoatendimento', 'Pesquisa do autoatendimento', 'Números e fontes sobre perdas no autoatendimento.'],
  ] },
  { grupo: 'Caixas e gestão', itens: [
    ['/bonanza/caixas', 'Caixas e operadores', 'Cancelamentos, descontos e estornos por operador.'],
    ['/bonanza/ocorrencias', 'Ocorrências', 'Fila de ocorrências com decisão.'],
    ['/bonanza/resultados', 'Resultados', 'Perdas evitadas e retorno.'],
    ['/bonanza/regras', 'Regras do autoatendimento', 'Editor das regras do autoatendimento e dos caixas.'],
    ['/bonanza/loja', 'Salão e saídas (versão anterior)', 'Primeira versão da tela do salão, antes do modelo da Intel.'],
  ] },
] as const;

export default function Fases() {
  return (
    <div>
      <TituloPagina titulo="Próximas fases" descricao="Telas feitas antes do foco no salão. Continuam aqui para quando o piloto da loja estiver rodando e for a vez do autoatendimento e dos caixas." />
      <div className="space-y-8">
        {TELAS.map((g) => (
          <section key={g.grupo}>
            <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-on-surface-variant">{g.grupo}</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.itens.map(([href, nome, desc]) => (
                <Link key={href} href={href} className="rounded border border-outline-variant bg-surface p-4 transition-colors hover:bg-surface-container-low">
                  <p className="text-sm font-semibold text-on-surface">{nome}</p>
                  <p className="mt-1 text-xs text-on-surface-variant">{desc}</p>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>
      <Aviso className="mt-8">Essas telas usam dados de exemplo e não passaram pela revisão do novo foco.</Aviso>
    </div>
  );
}
