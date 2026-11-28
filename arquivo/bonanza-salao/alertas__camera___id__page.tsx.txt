import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { TituloPagina, Secao, Aviso } from '@/components/bonanza/Comum';
import { RetornoFiscal } from '@/components/bonanza/RetornoFiscal';
import { alertaPorId, base } from '@/lib/bonanza/loja-prevencao';
import { ALERTA, CAMPO, GRAVIDADE, OPERADOR, mmss } from '@/lib/bonanza/textos-prevencao';

export const dynamic = 'force-dynamic';

const ENTREGA: Record<string, string> = { painel: 'Painel', celular_fiscal: 'Celular do fiscal' };

function valorDetalhe(v: unknown) {
  if (typeof v === 'boolean') return v ? 'sim' : 'não';
  if (typeof v === 'number') return String(v).replace('.', ',');
  return String(v ?? '-');
}

const NOME_DETALHE: Record<string, string> = {
  confianca: 'Confiança da IA de imagem',
  descricao: 'O que a IA viu',
  quadros_analisados: 'Posturas analisadas',
  visitas: 'Visitas à zona',
  limite: 'Limite da regra',
  permanencia_s: 'Segundos na zona',
  visitou_alto_valor: 'Passou no alto valor',
  visitou_caixa: 'Passou no caixa',
  ocultacao_suspeita: 'Ocultação apontada antes',
  zona: 'Zona',
};

export default async function AlertaPage({ params }: { params: Promise<{ camera: string; id: string }> }) {
  const { camera, id } = await params;
  const r = await alertaPorId(camera, id);
  if (!r) notFound();
  const { dados, alerta: a } = r;
  const regra = dados.configuracao.regras.find((x) => x.id === a.regra);
  const pasta = base(camera);
  const detalhes = Object.entries(a.detalhes).filter(([k]) => k !== 'descricao');

  return (
    <div>
      <Link href="/bonanza/alertas" className="mb-3 inline-block text-xs font-semibold text-primary hover:underline">
        ← Alertas
      </Link>
      <TituloPagina titulo={a.nome} descricao={`${dados.camera.nome} · ${a.zona} · pessoa #${a.pessoa} · aos ${mmss(a.t)} do vídeo`}>
        <Badge variant={GRAVIDADE[a.gravidade].variante}>{GRAVIDADE[a.gravidade].nome}</Badge>
      </TituloPagina>

      <div className="grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <div className="min-w-0 space-y-6">
          <Card className="overflow-hidden p-0">
            <video src={`${pasta}/clipes/${a.clipe}`} controls autoPlay muted loop playsInline className="w-full bg-black" />
          </Card>
          {typeof a.detalhes.descricao === 'string' && (
            <Secao titulo="O que a IA de imagem viu">
              <p className="text-sm italic leading-relaxed text-on-surface">“{a.detalhes.descricao}”</p>
            </Secao>
          )}
          {a.recortes.length > 0 && (
            <Secao titulo="Quadros enviados à IA" descricao="Recortes da pessoa nos segundos em que a postura bateu (mão junto à cintura com o braço dobrado).">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {a.recortes.map((rc) => (
                  <figure key={rc.arquivo} className="overflow-hidden rounded border border-outline-variant bg-surface-container-low">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`${pasta}/evidencias/${rc.arquivo}`} alt={`Pessoa #${a.pessoa} aos ${mmss(rc.t)}`} className="mx-auto h-56 w-auto object-contain" />
                    <figcaption className="px-2 py-1 text-center text-[11px] tabular-nums text-on-surface-variant">{mmss(rc.t)}</figcaption>
                  </figure>
                ))}
              </div>
            </Secao>
          )}
          {a.quadro && (
            <Secao titulo="Quadro do alerta">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`${pasta}/evidencias/${a.quadro}`} alt="Câmera no momento do alerta" className="w-full rounded" />
            </Secao>
          )}
        </div>

        <div className="min-w-0 space-y-6">
          <Secao titulo="Retorno do fiscal" descricao="O que aconteceu depois da abordagem. Serve para medir o acerto de cada regra.">
            <RetornoFiscal id={`${camera}-${a.id}`} />
          </Secao>

          <Secao titulo="Por que disparou">
            <p className="text-sm text-on-surface">{ALERTA[a.tipo].explicacao}</p>
            {regra && (
              <div className="mt-3 rounded border border-outline-variant bg-surface-container-low p-3 text-xs">
                <p className="font-semibold text-on-surface">Regra “{regra.nome}”</p>
                <ul className="mt-1.5 space-y-0.5 text-on-surface-variant">
                  <li>Quando: {regra.gatilho.evento === 'resultado_postura' ? 'a análise de postura termina' : regra.gatilho.evento === 'permanencia_zona' ? 'a pessoa continua na zona' : 'a pessoa entra na zona'}{regra.gatilho.tipo_zona ? ` (${regra.gatilho.tipo_zona.replace('_', ' ').toLowerCase()})` : ''}</li>
                  {regra.condicoes.map((c) => (
                    <li key={c.campo}>
                      Se: {CAMPO[c.campo] ?? c.campo} {OPERADOR[c.op] ?? c.op} {valorDetalhe(c.valor)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {detalhes.length > 0 && (
              <dl className="mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
                {detalhes.map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-on-surface-variant">{NOME_DETALHE[k] ?? k}</dt>
                    <dd className="text-right tabular-nums text-on-surface">{valorDetalhe(v)}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Secao>

          <Secao titulo="Para quem foi">
            <div className="flex flex-wrap gap-2">
              {a.entrega.map((e) => (
                <Badge key={e} variant="primary">{ENTREGA[e] ?? e}</Badge>
              ))}
            </div>
            {a.entrega.includes('celular_fiscal') && (
              <Link href={`/bonanza/fiscal?alerta=${camera}/${a.id}`} className="mt-3 inline-block text-xs font-semibold text-primary hover:underline">
                Ver como chega no celular →
              </Link>
            )}
          </Secao>

          <Aviso>Sem reconhecimento facial e sem cadastro de suspeitos: o número da pessoa vale só enquanto ela está na imagem. Os recortes de quem não gerou alerta são descartados quando ela sai da zona.</Aviso>
        </div>
      </div>
    </div>
  );
}
