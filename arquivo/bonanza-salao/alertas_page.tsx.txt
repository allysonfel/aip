import Link from 'next/link';
import { Badge } from '@/components/ui/Badge';
import { TituloPagina, Secao, Tabela, Aviso } from '@/components/bonanza/Comum';
import { todosAlertas, dadosCamera, CAMERAS } from '@/lib/bonanza/loja-prevencao';
import { ALERTA, GRAVIDADE, mmss } from '@/lib/bonanza/textos-prevencao';

export const dynamic = 'force-dynamic';

export default async function Alertas() {
  const alertas = await todosAlertas();
  const cams = (await Promise.all(CAMERAS.map((c) => dadosCamera(c.id)))).filter((d) => d !== null);
  const analises = cams.flatMap((d) => d.analises_postura.map((a) => ({ ...a, camera: d.camera.nome })));
  const tipos = Object.keys(ALERTA) as (keyof typeof ALERTA)[];

  return (
    <div>
      <TituloPagina titulo="Alertas" descricao="Tudo o que as regras dispararam, com o vídeo de cada um. O retorno do fiscal (abordou, furto, falso alarme) mostra quanto cada regra acerta." />

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {tipos.map((t) => {
          const n = alertas.filter((a) => a.alerta.tipo === t).length;
          return (
            <div key={t} className="rounded border border-outline-variant bg-surface p-3" title={ALERTA[t].explicacao}>
              <p className="text-xs text-on-surface-variant">{ALERTA[t].curto}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-on-surface">{n}</p>
            </div>
          );
        })}
      </div>

      <Secao titulo="Lista" className="mb-6">
        {alertas.length === 0 ? (
          <p className="text-sm text-on-surface-variant">Nenhum alerta.</p>
        ) : (
          <Tabela
            cabecalho={['Código', 'Gravidade', 'Alerta', 'Pessoa', 'Zona', 'Câmera', 'Momento', '']}
            linhas={alertas.map(({ camera, alerta: a }) => [
              <span key="id" className="font-mono text-xs text-on-surface-variant">{a.id}</span>,
              <Badge key="g" variant={GRAVIDADE[a.gravidade].variante}>{GRAVIDADE[a.gravidade].nome}</Badge>,
              a.nome,
              `#${a.pessoa}`,
              a.zona,
              camera.nome,
              mmss(a.t),
              <Link key="l" href={`/bonanza/alertas/${camera.id}/${a.id}`} className="text-xs font-semibold text-primary hover:underline">
                Abrir →
              </Link>,
            ])}
          />
        )}
      </Secao>

      <Secao titulo="Análises de postura" descricao="Toda vez que a postura bateu no alto valor e a IA de imagem foi consultada. Só vira alerta o que a IA confirma (confiança ≥ 0,7).">
        {analises.length === 0 ? (
          <p className="text-sm text-on-surface-variant">Nenhuma postura suspeita: a IA de imagem não precisou ser consultada.</p>
        ) : (
          <Tabela
            cabecalho={['Momento', 'Pessoa', 'Resultado', 'Confiança', 'O que a IA viu']}
            alinharDireita={[3]}
            linhas={analises.map((a) => [
              mmss(a.t),
              `#${a.pessoa_id}`,
              <Badge key="s" variant={a.status === 'suspeito' ? 'error' : a.status === 'nao_suspeito' ? 'success' : 'neutral'}>
                {a.status === 'suspeito' ? 'Suspeito' : a.status === 'nao_suspeito' ? 'Descartado pela IA' : 'Sem confirmação'}
              </Badge>,
              a.confianca.toFixed(2).replace('.', ','),
              <span key="m" className="text-xs">{a.mensagem}</span>,
            ])}
          />
        )}
        <Aviso className="mt-4">A IA de imagem só recebe os recortes de quem acionou o filtro de postura, nunca a câmera inteira. No piloto ela pode rodar dentro da loja (modelo Qwen, o mesmo da Intel), sem enviar imagem para fora.</Aviso>
      </Secao>
    </div>
  );
}
