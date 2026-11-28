import { TituloPagina, Secao, Aviso } from '@/components/bonanza/Comum';
import { CelularFiscal, type AlertaCelular } from '@/components/bonanza/CelularFiscal';
import { pasta, todasCompras, valorDivergencia } from '@/lib/bonanza/autoatendimento';
import { DIV, brl, mmss } from '@/lib/bonanza/textos-autoatendimento';

export const dynamic = 'force-dynamic';

// Atendimento, nunca acusação: o fiscal ajuda a registrar.
const ORIENTACAO: Record<string, string> = {
  ITEM_SEM_BIP: 'Vá ao terminal e ofereça ajuda: “Acho que esse aqui não passou, posso registrar para você?”. Passe o produto e libere o pagamento.',
  ITENS_JUNTOS: 'Vá ao terminal: “Passaram dois juntos e entrou um, vou registrar o outro”. Registre a unidade que faltou e libere o pagamento.',
  ITEM_FORA_DO_FLUXO: 'Vá ao terminal e pergunte se o produto ao lado do leitor também vai: se sim, registre.',
  ITEM_NO_CESTO: 'Vá ao terminal e ajude a registrar o que ficou no cesto.',
};

const PONTOS = [
  ['Só quando precisa', 'O fiscal só é chamado se o cliente for pagar sem corrigir. Na maior parte dos casos a tela resolve sozinha.'],
  ['Vídeo de 10 s', 'O fiscal vê o que aconteceu antes de chegar: sabe qual produto faltou.'],
  ['Atendimento, não acusação', 'O terminal aguarda o atendente, que ajuda a registrar. É o mesmo procedimento de quando a balança da sacola trava.'],
  ['Retorno em um toque', 'Registrou, recusou ou falso alarme. É o que mede o acerto de cada regra.'],
];

export default async function Fiscal({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const inicial = Array.isArray(sp.alerta) ? sp.alerta[0] : sp.alerta;
  const alertas: AlertaCelular[] = (await todasCompras()).flatMap((c) =>
    c.divergencias
      .filter((d) => d.status === 'fiscal')
      .map((d) => ({
        chave: `${c.compra.id}-${d.id}`,
        titulo: DIV[d.tipo].curto,
        local: c.compra.terminal,
        quando: `${mmss(d.t_fiscal ?? d.t)} do vídeo`,
        clipe: `${pasta(c.compra.id)}/clipes/${d.clipe}`,
        produto: d.produto_visto || 'produto',
        valor: brl(valorDivergencia(c, d)),
        orientacao: ORIENTACAO[d.tipo],
      })),
  );

  return (
    <div>
      <TituloPagina titulo="Celular do fiscal" descricao="O que chega para o fiscal do autoatendimento quando o cliente vai pagar sem corrigir o que a tela apontou." />
      <div className="grid items-start gap-8 lg:grid-cols-[400px_1fr]">
        <CelularFiscal alertas={alertas} inicial={inicial} />
        <div className="space-y-6">
          <Secao titulo="Por que funciona">
            <ul className="space-y-3">
              {PONTOS.map(([t, d]) => (
                <li key={t}>
                  <p className="text-sm font-semibold text-on-surface">{t}</p>
                  <p className="text-sm text-on-surface-variant">{d}</p>
                </li>
              ))}
            </ul>
          </Secao>
          <Aviso>No piloto o chamado pode chegar por um aplicativo próprio ou pelo relógio/rádio que o fiscal do autoatendimento já usa. O retorno do fiscal fica registrado no painel.</Aviso>
        </div>
      </div>
    </div>
  );
}
