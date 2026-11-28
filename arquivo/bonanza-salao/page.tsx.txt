import Link from 'next/link';
import { StatCard } from '@/components/ui/StatCard';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { TituloPagina, Secao, Tabela, Aviso } from '@/components/bonanza/Comum';
import { CAMERAS, dadosCamera, todosAlertas } from '@/lib/bonanza/loja-prevencao';
import { ALERTA, GRAVIDADE, ZONA, mmss } from '@/lib/bonanza/textos-prevencao';

export const dynamic = 'force-dynamic';

const PASSOS = [
  { titulo: 'Zonas na planta', texto: 'Cada câmera tem áreas marcadas: alto valor (bebidas, carnes, higiene), caixa, saída e áreas restritas.' },
  { titulo: 'Sessão anônima', texto: 'Cada pessoa vira um número enquanto está na imagem. O sistema anota por onde ela passou, sem rosto e sem nome.' },
  { titulo: 'Regras simples', texto: 'Saiu sem passar no caixa, ficou muito tempo no alto valor, voltou várias vezes, entrou no estoque.' },
  { titulo: 'Gesto de esconder', texto: 'No alto valor, a postura detecta a mão levando algo para a cintura ou o bolso. Uma IA de imagem confirma antes de alertar.' },
  { titulo: 'Fiscal no celular', texto: 'O alerta chega com o vídeo de 10 s. O fiscal se aproxima e oferece ajuda: quem ia levar sem pagar desiste ali.' },
];

export default async function VisaoGeral() {
  const alertas = await todosAlertas();
  const cams = (await Promise.all(CAMERAS.map((c) => dadosCamera(c.id)))).filter((d) => d !== null);
  const pessoas = cams.reduce((s, d) => s + d.resumo.pessoas, 0);
  const minutos = cams.reduce((s, d) => s + d.camera.duracao_s, 0) / 60;
  const poses = cams.reduce((s, d) => s + d.resumo.poses, 0);
  const ia = cams.reduce((s, d) => s + d.resumo.consultas_ia, 0);
  const criticos = alertas.filter((a) => a.alerta.gravidade === 'CRITICO').length;

  return (
    <div>
      <TituloPagina
        titulo="Prevenção de perdas na loja"
        descricao="As câmeras que a loja já tem olham as áreas de produto caro. Quando alguém esconde mercadoria ou sai sem passar no caixa, o fiscal recebe o vídeo no celular e chega antes da porta."
      >
        <Badge variant="primary">Motor real · vídeo de referência</Badge>
      </TituloPagina>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Alertas" value={alertas.length} hint={criticos ? `${criticos} crítico${criticos > 1 ? 's' : ''}` : 'nenhum crítico'} tone={alertas.length ? 'error' : 'neutral'} />
        <StatCard label="Pessoas acompanhadas" value={pessoas} hint={`${minutos.toFixed(1).replace('.', ',')} min de vídeo`} />
        <StatCard label="Posturas analisadas" value={poses} hint="só de quem entrou no alto valor" />
        <StatCard label="Consultas à IA de imagem" value={ia} hint="só quando a postura bate" tone="primary" />
      </div>

      <div className="mb-6 grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <Secao titulo="Últimos alertas" descricao="Cada alerta tem o vídeo, os quadros que a IA viu e o retorno do fiscal." acao={<Link href="/bonanza/alertas" className="text-xs font-semibold text-primary hover:underline">Ver todos →</Link>}>
          {alertas.length === 0 ? (
            <p className="text-sm text-on-surface-variant">Nenhum alerta.</p>
          ) : (
            <Tabela
              cabecalho={['Gravidade', 'Alerta', 'Câmera', 'Zona', 'Quando', '']}
              linhas={alertas.map(({ camera, alerta: a }) => [
                <Badge key="g" variant={GRAVIDADE[a.gravidade].variante}>{GRAVIDADE[a.gravidade].nome}</Badge>,
                <span key="n" title={ALERTA[a.tipo].explicacao}>
                  {a.nome} <span className="text-on-surface-variant">· pessoa #{a.pessoa}</span>
                </span>,
                camera.nome,
                a.zona,
                mmss(a.t),
                <Link key="l" href={`/bonanza/alertas/${camera.id}/${a.id}`} className="text-xs font-semibold text-primary hover:underline">
                  Abrir
                </Link>,
              ])}
            />
          )}
        </Secao>

        <Secao titulo="Câmeras" descricao="Zonas marcadas em cada câmera.">
          <div className="space-y-3">
            {cams.map((d) => (
              <Link key={d.camera.id} href="/bonanza/ao-vivo" className="block rounded border border-outline-variant p-3 transition-colors hover:bg-surface-container-low">
                <p className="text-sm font-semibold text-on-surface">{d.camera.nome}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {d.zonas.map((z) => (
                    <span key={z.id} className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant px-2 py-0.5 text-[11px]">
                      <span className="h-2 w-2 rounded-full" style={{ background: ZONA[z.tipo].cor }} />
                      {z.nome}
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-xs text-on-surface-variant">
                  {d.resumo.pessoas} pessoas · {d.alertas.length} {d.alertas.length === 1 ? 'alerta' : 'alertas'} · ver ao vivo →
                </p>
              </Link>
            ))}
          </div>
        </Secao>
      </div>

      <Secao titulo="Como funciona" descricao="Mesmo modelo do Intel Store-wide Loss Prevention (código aberto) e da Veesion (em mais de 2.000 lojas).">
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {PASSOS.map((p, i) => (
            <li key={p.titulo}>
              <Card className="h-full bg-surface-container-low p-4 shadow-none">
                <p className="text-xs font-bold text-primary">{i + 1}</p>
                <p className="mt-1 text-sm font-semibold text-on-surface">{p.titulo}</p>
                <p className="mt-1 text-xs leading-relaxed text-on-surface-variant">{p.texto}</p>
              </Card>
            </li>
          ))}
        </ol>
        <Aviso className="mt-4">
          Os números acima são do motor de verdade rodando no vídeo que a própria Intel usa para demonstrar a solução (uma loja com uma cena de ocultação encenada). Ainda não há câmera do Bonanza: no piloto, as zonas são marcadas na planta de uma loja e as regras calibradas com o movimento real.
        </Aviso>
      </Secao>
    </div>
  );
}
