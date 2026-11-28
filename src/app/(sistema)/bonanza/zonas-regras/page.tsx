import { notFound } from 'next/navigation';
import { Badge } from '@/components/ui/Badge';
import { TituloPagina, Secao, Tabela, Aviso } from '@/components/bonanza/Comum';
import { CAMERAS, base, dadosCamera, type RegraCfg } from '@/lib/bonanza/loja-prevencao';
import { ALERTA, CAMPO, EVENTO, OPERADOR, ZONA } from '@/lib/bonanza/textos-prevencao';

export const dynamic = 'force-dynamic';

const NOME_ZONA = (t?: string) => (t && t in ZONA ? ZONA[t as keyof typeof ZONA].nome.toLowerCase() : 'qualquer zona');

function valor(v: unknown) {
  if (typeof v === 'boolean') return v ? 'sim' : 'não';
  if (v === 'suspeito') return 'suspeito (IA confirmou)';
  return String(v);
}

const PARTE: Record<string, string> = { cotovelo: 'cotovelo', punho: 'punho', ombro: 'ombro', quadril: 'quadril', centro_cintura: 'centro da cintura', centro_peito: 'centro do peito' };

function condicaoPostura(c: Record<string, unknown>) {
  const n = (v: unknown) => String(v).replace('.', ',');
  const sujeito = PARTE[String(c.sujeito)] ?? String(c.sujeito);
  if (c.relacao === 'dobrado') return `${sujeito === 'cotovelo' ? 'braço dobrado' : `${sujeito} dobrado`} entre ${n(c.angulo_min)}° e ${n(c.angulo_max)}° (com o braço solto, andando, passa disso)`;
  if (c.relacao === 'perto') return `${sujeito} a menos de ${n(c.limite)} tronco do ${PARTE[String(c.referencia)] ?? String(c.referencia)}`;
  if (c.relacao === 'longe') return `${sujeito} a mais de ${n(c.limite)} tronco do ${PARTE[String(c.referencia)] ?? String(c.referencia)}`;
  return `${sujeito} ${String(c.relacao).replace('_', ' ')} ${String(c.referencia ?? '')}`;
}

function Entao({ r }: { r: RegraCfg }) {
  return (
    <div className="space-y-1">
      {r.acoes.map((a, i) =>
        a.tipo === 'escalar' ? (
          <span key={i} className="block text-xs">Liga a análise de postura enquanto a pessoa estiver na zona</span>
        ) : (
          <span key={i} className="block text-xs">
            Alerta <b>{ALERTA[a.tipo_alerta as keyof typeof ALERTA]?.curto ?? String(a.tipo_alerta)}</b> ({String(a.gravidade).toLowerCase() === 'critico' ? 'crítico' : 'aviso'}
            {a.gravidade_se ? ', crítico se a ocultação já foi apontada' : ''})
            {a.disparar_uma_vez_por === 'sessao' ? ', uma vez por pessoa' : a.disparar_uma_vez_por === 'zona' ? ', uma vez por visita' : ''}
          </span>
        ),
      )}
    </div>
  );
}

export default async function ZonasRegras() {
  const cam = CAMERAS[0];
  const d = await dadosCamera(cam.id);
  if (!d) notFound();
  const cfg = d.configuracao;
  const padroes = Object.entries(cfg.padroes);

  return (
    <div>
      <TituloPagina
        titulo="Zonas e regras"
        descricao="O que o motor está usando agora. As regras seguem o formato do Intel Store-wide Loss Prevention: mudar um limite, ligar ou desligar uma regra é editar um arquivo, sem mexer no código."
      />

      <div className="mb-6 grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <Secao titulo={d.camera.nome} descricao="Vale o ponto do pé da pessoa dentro da área.">
          <div className="relative w-full overflow-hidden rounded" style={{ aspectRatio: d.camera.largura / d.camera.altura }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${base(cam.id)}/camera.jpg`} alt="Imagem da câmera" className="absolute inset-0 h-full w-full object-cover" />
            <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
              {d.zonas.map((z) => (
                <polygon key={z.id} points={z.poligono.map(([x, y]) => `${x * 1000},${y * 1000}`).join(' ')} fill={`${ZONA[z.tipo].cor}33`} stroke={ZONA[z.tipo].cor} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
              ))}
            </svg>
            {d.zonas.map((z) => (
              <span key={z.id} className="absolute rounded-sm bg-black/60 px-1.5 text-[10px] font-bold uppercase leading-4 tracking-wider" style={{ left: `calc(${Math.min(...z.poligono.map((p) => p[0])) * 100}% + 4px)`, top: `calc(${Math.min(...z.poligono.map((p) => p[1])) * 100}% + 4px)`, color: ZONA[z.tipo].cor }}>
                {z.nome}
              </span>
            ))}
          </div>
        </Secao>

        <Secao titulo="Tipos de zona">
          <ul className="space-y-3">
            {(Object.keys(ZONA) as (keyof typeof ZONA)[]).map((t) => (
              <li key={t} className="flex gap-3">
                <span className="mt-1 h-3 w-3 shrink-0 rounded-sm" style={{ background: ZONA[t].cor }} />
                <div>
                  <p className="text-sm font-semibold text-on-surface">
                    {ZONA[t].nome}
                    {!d.zonas.some((z) => z.tipo === t) && <span className="ml-2 text-xs font-normal text-on-surface-variant">(não há nesta câmera)</span>}
                  </p>
                  <p className="text-xs text-on-surface-variant">{ZONA[t].explicacao}</p>
                </div>
              </li>
            ))}
          </ul>
        </Secao>
      </div>

      <Secao titulo="Regras" className="mb-6" descricao="Avaliadas a cada evento de cada pessoa. Todas as condições precisam ser verdadeiras.">
        <Tabela
          cabecalho={['Regra', 'Quando', 'Se', 'Então', '']}
          linhas={cfg.regras.map((r) => [
            <span key="n" className="font-semibold">{r.nome}</span>,
            <span key="q" className="text-xs">
              A pessoa {EVENTO[r.gatilho.evento] ?? r.gatilho.evento} ({NOME_ZONA(r.gatilho.tipo_zona)})
            </span>,
            r.condicoes.length ? (
              <span key="s" className="text-xs">
                {r.condicoes.map((c) => `${CAMPO[c.campo] ?? c.campo} ${OPERADOR[c.op] ?? c.op} ${valor(c.valor)}`).join(' e ')}
              </span>
            ) : (
              <span key="s" className="text-xs text-on-surface-variant">sempre</span>
            ),
            <Entao key="e" r={r} />,
            <Badge key="l" variant={r.ligada ? 'success' : 'neutral'}>{r.ligada ? 'Ligada' : 'Desligada'}</Badge>,
          ])}
        />
      </Secao>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Secao titulo="Gesto de esconder (postura)" descricao="17 pontos do corpo por pessoa, um recorte por segundo enquanto ela está no alto valor.">
          {padroes.map(([id, p]) => (
            <div key={id} className="space-y-2 text-sm">
              <p className="font-semibold text-on-surface">{p.descricao}</p>
              {p.fases.map((f) => (
                <div key={f.nome} className="rounded border border-outline-variant bg-surface-container-low p-3 text-xs">
                  <p className="text-on-surface">Em pelo menos {f.min_quadros} dos últimos {cfg.ajustes.quadros_por_visita} recortes, ao mesmo tempo:</p>
                  <ul className="mt-1 list-disc pl-4 text-on-surface-variant">
                    {f.condicoes.map((c, i) => (
                      <li key={i}>{condicaoPostura(c)}</li>
                    ))}
                  </ul>
                </div>
              ))}
              <p className="text-xs text-on-surface-variant">
                Se bater, {p.ia_quadros} quadros vão para a IA de imagem ({cfg.ia_modelo}). Só vira alerta com confiança de pelo menos {String(p.ia_confianca_minima).replace('.', ',')}.
              </p>
            </div>
          ))}
        </Secao>

        <Secao titulo="Limites e repetição" descricao="Calibrados no piloto com o retorno do fiscal.">
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
            <dt className="text-on-surface-variant">Permanência longa no alto valor</dt>
            <dd className="text-right tabular-nums">{cfg.variaveis.permanencia_limite_s} s</dd>
            <dt className="text-on-surface-variant">Visitas repetidas à mesma gôndola</dt>
            <dd className="text-right tabular-nums">{cfg.variaveis.visitas_repetidas_minimo} visitas</dd>
            <dt className="text-on-surface-variant">Pessoa sumida encerra a sessão após</dt>
            <dd className="text-right tabular-nums">{cfg.ajustes.sessao_expira_s} s</dd>
          </dl>
          <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wider text-on-surface-variant">Não repetir o mesmo alerta por</p>
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-sm">
            {Object.entries(cfg.alertas).map(([t, a]) => (
              <div key={t} className="contents">
                <dt className="text-on-surface-variant">{a.nome}</dt>
                <dd className="text-right tabular-nums">{a.janela_s ? `${a.janela_s} s` : '-'}</dd>
              </div>
            ))}
          </dl>
        </Secao>
      </div>

      <Aviso>
        Fonte das regras: arquivos <code>regras.yaml</code>, <code>padroes.yaml</code> e <code>alertas.yaml</code> do motor, portados do Intel Store-wide Loss Prevention e do Intel Behavioral Analysis (código aberto, licença Apache 2.0). A permanência usa 40 s (padrão do motor da Intel); o vídeo de demonstração deles usa 15 s.
      </Aviso>
    </div>
  );
}
