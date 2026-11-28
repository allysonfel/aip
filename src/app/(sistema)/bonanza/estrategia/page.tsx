import { TituloPagina, Secao, Tabela, Aviso } from '@/components/bonanza/Comum';

const REFERENCIAS = [
  {
    nome: 'Intel Store-wide Loss Prevention',
    url: 'https://github.com/intel-retail/storewide-loss-prevention',
    o_que: 'Código aberto (Apache 2.0, atualizado em novembro de 2026). Zonas de alto valor, caixa, saída e área restrita; sessão anônima por pessoa; 5 regras em arquivo de configuração; postura + IA de imagem para o gesto de esconder.',
    copiamos: 'As regras, os limites, o formato dos arquivos, o padrão de postura “prateleira para a cintura” e a confirmação pela IA de imagem.',
  },
  {
    nome: 'Intel Behavioral Analysis',
    url: 'https://github.com/open-edge-platform/edge-ai-libraries/tree/main/microservices/behavioral-analysis',
    o_que: 'O serviço que analisa a postura: 17 pontos do corpo, ângulo do cotovelo, distância do punho à cintura medida em “troncos”, e só então a IA de imagem (Qwen).',
    copiamos: 'O avaliador de padrões inteiro, com a mesma linguagem de fases e condições.',
  },
  {
    nome: 'Veesion',
    url: 'https://veesion.io/',
    o_que: 'Empresa francesa em mais de 2.000 lojas de 25 países. Liga nas câmeras que a loja já tem, detecta gestos de esconder e manda o vídeo curto para o celular da equipe.',
    copiamos: 'A entrega: vídeo no celular do fiscal, abordagem de atendimento e retorno do fiscal para medir acerto. Eles dizem que mais de 85% dos alertas são relevantes (número da própria empresa).',
  },
];

const FORA = [
  ['Reconhecimento facial e lista de suspeitos', 'A Intel tem um módulo “pessoa de interesse” com rosto. Ficou fora: dado biométrico pela LGPD exige base legal forte e gera risco de discriminação.'],
  ['Autoatendimento (bip falso, troca de código, balança)', 'É outra frente, com câmera em cima de cada terminal e integração com o PDV. Fica para depois do piloto do salão (telas em Próximas fases).'],
  ['Caixas com operador', 'Cancelamentos, descontos e estornos saem do registro do PDV, sem câmera. Também em Próximas fases.'],
];

const TESTES = [
  ['Pega o furto encenado', 'Vídeo de referência da Intel (loja de roupas, 1 min, 11 pessoas)', 'Alerta de ocultação aos 17 s na pessoa que tira um item azul da prateleira e leva a mão ao bolso. A IA descreveu o gesto. Nenhum outro alerta.'],
  ['Não alerta quem compra normalmente', '6 vídeos sem furto: caixas e autoatendimento de hipermercado, fast-food, fachada de loja (câmera de segurança real), quiosques, corredor de shopping', '96 pessoas e 544 posturas analisadas com a imagem inteira marcada como alto valor (pior caso): 0 alertas. A postura bateu 12 vezes (quase todas operadoras de caixa manuseando produto) e a IA descartou as 12.'],
  ['Regras', '12 testes automáticos', 'Saiu sem passar no caixa, passou no caixa (não alerta), crítico com ocultação antes, área restrita, permanência, visitas repetidas e o padrão de postura: todos passando.'],
] as const;

const PILOTO = [
  ['Onde', '1 loja, com 4 a 8 câmeras já instaladas: corredores de alto valor, frente de caixa e porta.'],
  ['Quanto tempo', '30 dias. As 2 primeiras semanas calibram zonas e limites com o retorno do fiscal.'],
  ['Quem usa', '1 fiscal por turno com o celular; o gerente acompanha pelo painel.'],
  ['O que medir', 'Alertas por dia; quantos o fiscal confirmou; furtos evitados; e a perda das categorias de alto valor no balanço, antes e depois.'],
  ['Onde roda', 'Um computador na loja ligado ao DVR: o vídeo não sai da loja. Com placa de vídeo, a IA de imagem roda ali também; sem ela, só os recortes de quem acionou a postura vão para a IA na nuvem (plano pago: o gratuito aceita cerca de 10 consultas por minuto).'],
];

const PRECISAMOS = [
  'Planta da loja piloto e onde estão as câmeras.',
  'Modelo do DVR/NVR e acesso às câmeras pela rede da loja (RTSP).',
  'As categorias de maior perda (para marcar as zonas de alto valor).',
  'O balanço de perdas dessas categorias nos últimos meses.',
  'Um fiscal por turno para receber os alertas.',
];

export default function ComoFunciona() {
  return (
    <div>
      <TituloPagina titulo="Como funciona" descricao="Não inventamos o método: juntamos o que já funciona em outros lugares. O motor de regras e de postura é o da Intel, a entrega no celular é a da Veesion." />

      <Secao titulo="De onde vem cada parte" className="mb-6">
        <Tabela
          cabecalho={['Referência', 'O que é', 'O que usamos']}
          linhas={REFERENCIAS.map((r) => [
            <a key="n" href={r.url} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">
              {r.nome}
            </a>,
            <span key="o" className="text-xs leading-relaxed">{r.o_que}</span>,
            <span key="c" className="text-xs leading-relaxed">{r.copiamos}</span>,
          ])}
        />
      </Secao>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Secao titulo="Por que previne, e não só registra">
          <ul className="space-y-3 text-sm text-on-surface">
            <li>
              <b>O alerta chega antes da porta.</b> O gesto de esconder acontece no corredor, minutos antes da saída. O fiscal tem tempo de chegar.
            </li>
            <li>
              <b>A abordagem é de atendimento.</b> “Posso ajudar?” basta: quem ia levar sem pagar desiste ou passa no caixa. Ninguém é acusado.
            </li>
            <li>
              <b>Poucos alertas, bons.</b> A IA de imagem só é consultada quando a postura já bateu, e só alerta com confiança alta. O fiscal não vira refém do celular.
            </li>
            <li>
              <b>Melhora com o uso.</b> Cada retorno do fiscal mostra quais regras acertam; os limites são ajustados por loja.
            </li>
          </ul>
        </Secao>

        <Secao titulo="O que ficou de fora">
          <ul className="space-y-3">
            {FORA.map(([t, d]) => (
              <li key={t}>
                <p className="text-sm font-semibold text-on-surface">{t}</p>
                <p className="text-xs text-on-surface-variant">{d}</p>
              </li>
            ))}
          </ul>
        </Secao>
      </div>

      <Secao titulo="Testes feitos" className="mb-6" descricao="Motor rodando de verdade, 28/11/2026.">
        <Tabela
          cabecalho={['Teste', 'Vídeo', 'Resultado']}
          linhas={TESTES.map(([t, v, r]) => [
            <span key="t" className="font-semibold">{t}</span>,
            <span key="v" className="text-xs">{v}</span>,
            <span key="r" className="text-xs leading-relaxed">{r}</span>,
          ])}
        />
      </Secao>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Secao titulo="Piloto">
          <dl className="space-y-2.5">
            {PILOTO.map(([t, d]) => (
              <div key={t}>
                <dt className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">{t}</dt>
                <dd className="text-sm text-on-surface">{d}</dd>
              </div>
            ))}
          </dl>
        </Secao>
        <Secao titulo="O que precisamos do Bonanza">
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-on-surface">
            {PRECISAMOS.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ol>
        </Secao>
      </div>

      <Aviso>
        O vídeo usado nas telas é o mesmo que a Intel usa para demonstrar a solução (Pexels 37668440): uma loja de roupas com uma cena de ocultação encenada. O motor que roda nele é o nosso, com as regras da Intel. No piloto, os números passam a ser da loja do Bonanza.
      </Aviso>
    </div>
  );
}
