import { TituloPagina, Secao, Tabela, Aviso } from '@/components/bonanza/Comum';
import { lerAvaliacao, todasCompras } from '@/lib/bonanza/autoatendimento';

export const dynamic = 'force-dynamic';

const REFERENCIAS = [
  {
    nome: 'Everseen (Evercheck)',
    url: 'https://everseen.com/evercheck',
    o_que: 'Câmeras em cima do autoatendimento acompanham cada produto e comparam com o PDV. Usada pelo Walmart (“Missed Scan Detection”, mais de 1.000 lojas). Primeiro um aviso na tela para o cliente corrigir; o atendente só é chamado quando o pagamento começa sem correção. A empresa diz que 80% dos casos se resolvem sem atendente.',
    usamos: 'O ciclo inteiro: câmera x PDV, aviso na tela, fiscal só se o cliente for pagar sem corrigir.',
  },
  {
    nome: 'Intel Loss Prevention',
    url: 'https://github.com/intel-retail/loss-prevention',
    o_que: 'Projeto aberto da Intel para autoatendimento: 6 câmeras por terminal e os cenários de fraude encenados em vídeo num supermercado (Items-in-Basket, Hidden Items, Fake-Scan, Multi-Product). O lp-vlm usa IA de imagem para reconhecer o produto.',
    usamos: 'Os vídeos, os cenários (viraram nossas 4 regras), as câmeras por terminal e a IA de imagem quando a visão comum não basta (qual produto faltou, se ainda há produto no cesto).',
  },
];

const PILOTO = [
  ['Onde', '2 a 4 terminais de autoatendimento de 1 loja.'],
  ['Câmeras', '3 por terminal, em cima: leitor, sacolas e cesto com o balcão ao lado. Câmeras IP comuns ligadas na rede da loja.'],
  ['PDV', 'Os bips do autoatendimento em tempo real (integração com o fabricante do terminal ou leitura do log do PDV). É o ponto que define o prazo.'],
  ['Tela', 'O aviso aparece na tela do terminal (se o fabricante permitir) ou num monitor pequeno acima dele.'],
  ['Quanto tempo', '2 semanas só medindo (sem aviso) para calibrar, depois 4 semanas com aviso e fiscal.'],
  ['O que medir', 'Divergências por 100 compras, % corrigidas na tela, chamados ao fiscal e acerto (retorno do fiscal), e a perda do autoatendimento no balanço antes e depois.'],
];

const PRECISAMOS = [
  'Marca e modelo dos terminais de autoatendimento e do PDV (define como ler os bips em tempo real).',
  'Quantos terminais por loja e a foto de um deles de cima (para posicionar as câmeras).',
  'Perda do autoatendimento no balanço dos últimos meses, se houver.',
  'Quem é o fiscal do autoatendimento em cada turno.',
];

export default async function ComoFunciona() {
  const [compras, av] = await Promise.all([todasCompras(), lerAvaliacao()]);
  const placar = compras.flatMap((c) => c.placar.itens);
  const extras = compras.reduce((s, c) => s + c.placar.extras.length, 0);
  const t = av?.total;
  const passReais = av?.compras.reduce((s, c) => s + c.passagens_reais, 0) ?? 0;
  const passAchadas = av?.compras.reduce((s, c) => s + c.passagens_achadas, 0) ?? 0;
  const passMais = av?.compras.reduce((s, c) => s + c.passagens_a_mais, 0) ?? 0;
  const perdidas = av?.compras.flatMap((c) => c.perdidas) ?? [];

  const TESTES: [string, string, string][] = [
    ['Fraudes encenadas', `${compras.length} compras reais no mesmo terminal, conferidas à mão quadro a quadro`, `${placar.filter((p) => p.ok).length} de ${placar.length} apontadas no segundo certo; ${extras} aviso(s) a mais (inclusive na compra normal, que não teve nenhum).`],
    ['Passagens pelo leitor', t ? `${t.compras} compras, ${passReais} produtos passando pelo leitor` : '-', t ? `A câmera de cima viu ${passAchadas} de ${passReais}, nenhuma a mais${passMais ? ` (${passMais} a mais)` : ''}. Não viu: ${perdidas.join(', ') || 'nenhuma'}.` : '-'],
    ['Tira um produto do cupom', t ? `Para cada um dos ${t.produtos} produtos, o cupom sem ele (o vídeo não muda)` : '-', t ? `Apontou ${t.achados} de ${t.produtos} no produto certo, com ${t.avisos_errados} aviso(s) errado(s). Com o cupom completo: ${t.avisos_com_cupom_completo} aviso(s).` : '-'],
    ['Sem ajuste por cena', 'Mesma instalação do terminal e mesmos parâmetros para todas as compras', 'As duas compras novas (clientes e produtos diferentes) rodaram sem mudar nada. Produto no cesto: a IA de imagem olha o cesto no Pagar, sem foto de referência.'],
    ['Regras', '15 testes automáticos', 'Passou sem bip, dois juntos, deixado de lado, objeto da bancada, esquecido no cesto, correção pelo cliente e chamada do fiscal.'],
  ];

  return (
    <div>
      <TituloPagina titulo="Como funciona" descricao="Não inventamos o método: é o que a Everseen faz nos autoatendimentos do Walmart, com os cenários de fraude que a Intel publicou em código aberto." />

      <Secao titulo="De onde vem cada parte" className="mb-6">
        <Tabela
          cabecalho={['Referência', 'O que é', 'O que usamos']}
          linhas={REFERENCIAS.map((r) => [
            <a key="n" href={r.url} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">
              {r.nome}
            </a>,
            <span key="o" className="text-xs leading-relaxed">{r.o_que}</span>,
            <span key="u" className="text-xs leading-relaxed">{r.usamos}</span>,
          ])}
        />
      </Secao>

      <Secao titulo="Testes feitos" className="mb-6" descricao="Motor rodando de verdade nos vídeos da Intel, 28/11/2026.">
        <Tabela
          cabecalho={['Teste', 'Base', 'Resultado']}
          linhas={TESTES.map(([t, b, r]) => [<span key="t" className="font-semibold">{t}</span>, <span key="b" className="text-xs">{b}</span>, <span key="r" className="text-xs leading-relaxed">{r}</span>])}
        />
      </Secao>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Secao titulo="Por que previne">
          <ul className="space-y-3 text-sm text-on-surface">
            <li>
              <b>O cliente vê que o sistema viu.</b> O aviso com o trecho da câmera aparece na hora: quem tentou desiste, quem errou corrige.
            </li>
            <li>
              <b>Ninguém é acusado.</b> O aviso é sobre o produto, não sobre a pessoa. O fiscal chega para ajudar a registrar.
            </li>
            <li>
              <b>O fiscal só vai quando vale a pena.</b> Em vez de vigiar 6 telas, ele recebe só o que o cliente não corrigiu, com o vídeo.
            </li>
            <li>
              <b>Instalação, não ajuste.</b> As áreas de cada câmera são marcadas uma vez quando o terminal é montado. Depois, qualquer compra roda igual.
            </li>
          </ul>
        </Secao>
        <Secao titulo="O que precisamos do Bonanza">
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-on-surface">
            {PRECISAMOS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
        </Secao>
      </div>

      <Secao titulo="Piloto" className="mb-6">
        <dl className="grid gap-3 sm:grid-cols-2">
          {PILOTO.map(([t, d]) => (
            <div key={t}>
              <dt className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">{t}</dt>
              <dd className="text-sm text-on-surface">{d}</dd>
            </div>
          ))}
        </dl>
      </Secao>

      <Aviso>Os vídeos são reais (encenados pela Intel num autoatendimento de supermercado, Pexels, licença livre). O cupom do PDV é simulado a partir da conferência manual, porque os vídeos não trazem o registro do caixa. No piloto, ele vem do PDV do Bonanza.</Aviso>
    </div>
  );
}
