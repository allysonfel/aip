import { TituloPagina, Secao, Aviso } from '@/components/bonanza/Comum';
import { CelularFiscal, type AlertaCelular } from '@/components/bonanza/CelularFiscal';
import { base, todosAlertas } from '@/lib/bonanza/loja-prevencao';

export const dynamic = 'force-dynamic';

const PONTOS = [
  ['Vídeo de 10 s', 'O fiscal vê o gesto antes de ir: decide em segundos se vale a abordagem.'],
  ['Abordagem de atendimento', '“Posso ajudar?”. Nada de acusar ou revistar: a presença do funcionário já faz a pessoa desistir ou pagar.'],
  ['Retorno em um toque', 'Abordou, furto confirmado ou falso alarme. É o que calibra cada regra no piloto.'],
  ['Só o que importa', 'Permanência e visitas repetidas ficam no painel. No celular chegam ocultação, saída sem caixa e área restrita.'],
];

export default async function Fiscal({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const pedido = Array.isArray(sp.alerta) ? sp.alerta[0] : sp.alerta;
  const alertas: AlertaCelular[] = (await todosAlertas())
    .filter(({ alerta }) => alerta.entrega.includes('celular_fiscal'))
    .map(({ camera, alerta }) => ({ chave: `${camera.id}-${alerta.id}`, camera: camera.nome, pasta: base(camera.id), alerta }));
  const inicial = pedido ? pedido.replace('/', '-') : undefined;

  return (
    <div>
      <TituloPagina titulo="Celular do fiscal" descricao="Como o alerta chega para quem está no salão. É o mesmo modelo da Veesion: o vídeo curto no celular e uma abordagem de atendimento, que previne o furto antes da porta." />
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
          <Aviso>No piloto o alerta pode chegar por um aplicativo próprio (notificação no celular) ou pelo WhatsApp da equipe, como a Veesion faz em parte das lojas. O retorno do fiscal fica registrado no painel.</Aviso>
        </div>
      </div>
    </div>
  );
}
