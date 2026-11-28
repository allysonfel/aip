'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import type { AlertaLoja, DadosCamera, PessoaQuadro } from '@/lib/bonanza/loja-prevencao';
import { GRAVIDADE, ZONA, mmss } from '@/lib/bonanza/textos-prevencao';

const DESTAQUE_ALERTA_S = 8;

function quadroEm(linha: DadosCamera['linha_do_tempo'], t: number): PessoaQuadro[] {
  let lo = 0;
  let hi = linha.length - 1;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (linha[m].t < t) lo = m + 1;
    else hi = m;
  }
  const c = [linha[lo], linha[lo - 1]].filter(Boolean).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0];
  return c && Math.abs(c.t - t) < 0.4 ? c.p : [];
}

type Atividade = { id: number; zonas: string[]; desde: number; visitasAltoValor: number; noAltoValorS: number; alertas: AlertaLoja[] };

/** Como a tela "Person Zone Activity" da Intel: cada pessoa vista até agora, onde está e há quanto tempo. */
function atividadeAte(d: DadosCamera, t: number): Atividade[] {
  const altoValor = new Set(d.zonas.filter((z) => z.tipo === 'ALTO_VALOR').map((z) => z.id));
  const mapa = new Map<number, Atividade & { estavaAV: boolean; ultimo: number; entrouZona: number }>();
  for (const q of d.linha_do_tempo) {
    if (q.t > t) break;
    for (const [id, , , , , zonas] of q.p) {
      let a = mapa.get(id);
      if (!a) {
        a = { id, zonas: [], desde: q.t, visitasAltoValor: 0, noAltoValorS: 0, alertas: [], estavaAV: false, ultimo: q.t, entrouZona: q.t };
        mapa.set(id, a);
      }
      const noAV = zonas.some((z) => altoValor.has(z));
      if (noAV && !a.estavaAV) a.visitasAltoValor++;
      if (noAV && a.estavaAV) a.noAltoValorS += q.t - a.ultimo;
      if (zonas.join() !== a.zonas.join()) a.entrouZona = q.t;
      a.estavaAV = noAV;
      a.zonas = zonas;
      a.ultimo = q.t;
    }
  }
  const presentes = new Set(quadroEm(d.linha_do_tempo, t).map((p) => p[0]));
  return [...mapa.values()]
    .map((a) => ({ ...a, alertas: d.alertas.filter((x) => x.pessoa === a.id && x.t <= t) }))
    .filter((a) => presentes.has(a.id) || a.alertas.length)
    .sort((a, b) => b.alertas.length - a.alertas.length || b.noAltoValorS - a.noAltoValorS);
}

export function PlayerLoja({ dados, video, aoVivo = true }: { dados: DadosCamera; video: string; aoVivo?: boolean }) {
  const [t, setT] = useState(0);
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    let id = 0;
    const loop = () => {
      if (ref.current) setT(ref.current.currentTime);
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);

  const pessoas = useMemo(() => quadroEm(dados.linha_do_tempo, t), [dados, t]);
  const tSeg = Math.floor(t);
  const atividade = useMemo(() => atividadeAte(dados, tSeg), [dados, tSeg]);
  const zonaTipo = useMemo(() => new Map(dados.zonas.map((z) => [z.id, z.tipo])), [dados]);
  const alertasVistos = aoVivo ? dados.alertas.filter((a) => a.t <= t) : dados.alertas;
  const ativo = dados.alertas.filter((a) => t >= a.t && t < a.t + DESTAQUE_ALERTA_S).at(-1);
  const proporcao = dados.camera.largura / dados.camera.altura;

  const ir = (s: number) => {
    if (ref.current) {
      ref.current.currentTime = Math.max(0, s);
      void ref.current.play();
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[1.45fr_1fr]">
      <div className="min-w-0 space-y-4">
        <Card className="overflow-hidden p-0">
          <div className="relative w-full bg-black" style={{ aspectRatio: proporcao }}>
            <video ref={ref} src={video} controls muted playsInline preload="auto" className="absolute inset-0 h-full w-full" />
            <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
              {dados.zonas.map((z) => (
                <polygon key={z.id} points={z.poligono.map(([x, y]) => `${x * 1000},${y * 1000}`).join(' ')} fill={`${ZONA[z.tipo].cor}26`} stroke={ZONA[z.tipo].cor} strokeWidth={2.5} strokeDasharray="10 7" vectorEffect="non-scaling-stroke" />
              ))}
              {pessoas.map(([id, x1, y1, x2, y2, zonas]) => {
                const alerta = ativo?.pessoa === id;
                const noAV = zonas.some((z) => zonaTipo.get(z) === 'ALTO_VALOR');
                return (
                  <rect
                    key={id}
                    x={x1 * 1000}
                    y={y1 * 1000}
                    width={(x2 - x1) * 1000}
                    height={(y2 - y1) * 1000}
                    fill={alerta ? 'rgb(255 65 54 / 0.14)' : 'none'}
                    stroke={alerta ? '#ff4136' : noAV ? ZONA.ALTO_VALOR.cor : '#e5e5e5'}
                    strokeWidth={alerta ? 4 : noAV ? 2.5 : 1.5}
                    vectorEffect="non-scaling-stroke"
                  />
                );
              })}
            </svg>
            <div className="pointer-events-none absolute inset-0">
              {dados.zonas.map((z) => (
                <span key={z.id} className="absolute rounded-sm bg-black/60 px-1.5 text-[10px] font-bold uppercase leading-4 tracking-wider" style={{ left: `calc(${Math.min(...z.poligono.map((p) => p[0])) * 100}% + 4px)`, top: `calc(${Math.min(...z.poligono.map((p) => p[1])) * 100}% + 4px)`, color: ZONA[z.tipo].cor }}>
                  {z.nome}
                </span>
              ))}
              {pessoas.map(([id, x1, y1]) => (
                <span key={id} className={cn('absolute -translate-y-full rounded-sm px-1 text-[10px] font-semibold leading-4', ativo?.pessoa === id ? 'bg-[#ff4136] text-white' : 'bg-black/60 text-white')} style={{ left: `${x1 * 100}%`, top: `${y1 * 100}%` }}>
                  #{id}
                </span>
              ))}
              {ativo && (
                <div className={cn('absolute left-2 right-2 top-2 rounded-md px-2 py-1 text-xs font-semibold text-white shadow-lg sm:left-auto sm:right-3 sm:top-3 sm:max-w-sm sm:px-3 sm:py-2 sm:text-sm', ativo.gravidade === 'CRITICO' ? 'bg-[#b42318]/95' : 'bg-[#d92d20]/90')}>
                  Alerta: {ativo.nome} · pessoa #{ativo.pessoa}
                </div>
              )}
            </div>
          </div>
        </Card>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-on-surface-variant">
          {(Object.keys(ZONA) as (keyof typeof ZONA)[])
            .filter((k) => dados.zonas.some((z) => z.tipo === k))
            .map((k) => (
              <span key={k} className="inline-flex items-center gap-1.5" title={ZONA[k].explicacao}>
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: ZONA[k].cor }} />
                {ZONA[k].nome}
              </span>
            ))}
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border-2" style={{ borderColor: ZONA.ALTO_VALOR.cor }} />
            pessoa no alto valor (postura em análise)
          </span>
          {dados.camera.credito && <span className="w-full text-[11px]">{dados.camera.credito}</span>}
        </div>
      </div>

      <div className="min-w-0 space-y-4">
        <Card>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-on-surface">Alertas</h2>
            <span className="text-xs tabular-nums text-on-surface-variant">{mmss(t)}</span>
          </div>
          {alertasVistos.length === 0 ? (
            <p className="text-sm text-on-surface-variant">{aoVivo ? 'Nenhum alerta até agora. Dê o play: eles aparecem aqui na hora em que o motor dispara.' : 'Nenhum alerta nesta câmera.'}</p>
          ) : (
            <ul className="space-y-2">
              {[...alertasVistos].reverse().map((a) => (
                <li key={a.id} className={cn('rounded border p-3 transition-colors', ativo?.id === a.id ? 'border-error bg-error/5' : 'border-outline-variant')}>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={GRAVIDADE[a.gravidade].variante}>{GRAVIDADE[a.gravidade].nome}</Badge>
                    <span className="text-sm font-semibold text-on-surface">{a.nome}</span>
                  </div>
                  <p className="mt-1 text-xs text-on-surface-variant">
                    Pessoa #{a.pessoa} · {a.zona} · {mmss(a.t)}
                  </p>
                  {typeof a.detalhes.descricao === 'string' && <p className="mt-1.5 text-xs italic text-on-surface">“{a.detalhes.descricao}”</p>}
                  <div className="mt-2 flex gap-3 text-xs font-semibold">
                    <button type="button" onClick={() => ir(a.t - 6)} className="text-primary hover:underline">
                      Ver o momento
                    </button>
                    <Link href={`/bonanza/alertas/${dados.camera.id}/${a.id}`} className="text-primary hover:underline">
                      Abrir alerta →
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-1 text-base font-bold text-on-surface">Pessoas agora</h2>
          <p className="mb-3 text-xs text-on-surface-variant">Cada pessoa é só um número enquanto está na imagem: sem rosto, sem nome, sem cadastro.</p>
          {atividade.length === 0 ? (
            <p className="text-sm text-on-surface-variant">Ninguém na imagem.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-outline-variant text-left text-[11px] uppercase tracking-wider text-on-surface-variant">
                    <th className="px-2 py-1.5 font-semibold">Pessoa</th>
                    <th className="px-2 py-1.5 font-semibold">Onde está</th>
                    <th className="px-2 py-1.5 text-right font-semibold">No alto valor</th>
                  </tr>
                </thead>
                <tbody>
                  {atividade.slice(0, 8).map((a) => (
                    <tr key={a.id} className="border-b border-outline-variant/60 last:border-0">
                      <td className="px-2 py-1.5 font-semibold tabular-nums">
                        #{a.id}
                        {a.alertas.length > 0 && <span className="ml-1.5 inline-block h-2 w-2 rounded-full bg-error align-middle" title="Teve alerta" />}
                      </td>
                      <td className="px-2 py-1.5 text-xs">{a.zonas.length ? a.zonas.map((z) => dados.zonas.find((x) => x.id === z)?.nome ?? z).join(', ') : 'Fora das zonas'}</td>
                      <td className="px-2 py-1.5 text-right text-xs tabular-nums">
                        {a.visitasAltoValor ? `${Math.round(a.noAltoValorS)} s · ${a.visitasAltoValor} ${a.visitasAltoValor === 1 ? 'visita' : 'visitas'}` : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
