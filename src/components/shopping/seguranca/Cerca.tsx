'use client';

import { useRef, useState, useTransition } from 'react';
import { Secao } from '@/components/shopping/Comum';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { COR_AREA_CERCA, NOME_AREA_CERCA, NOME_EQUIPE, type AreaCerca, type Equipe, type ExcecaoCerca, type Pt, type TipoAreaCerca } from '@/lib/shopping/modulosTipos';
import { FUNDO, type Andar } from '@/lib/shopping/planta';
import { salvarCerca } from '@/app/(sistema)/shopping-caruaru/(area-logada)/seguranca/acoes';

const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const campo = 'h-9 rounded-md border border-outline-variant bg-surface px-2 text-sm text-on-surface';

export function EditorCerca({ areas: inicial, excecoes: excIni }: { areas: AreaCerca[]; excecoes: ExcecaoCerca[] }) {
  const [areas, setAreas] = useState(inicial);
  const [excecoes, setExcecoes] = useState(excIni);
  const [andar, setAndar] = useState<Andar>('T');
  const [selId, setSel] = useState<string | null>(inicial[0]?.id ?? null);
  const [desenhando, setDesenhando] = useState<Pt[] | null>(null);
  const [arrastando, setArrastando] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const svg = useRef<SVGSVGElement>(null);
  const sel = areas.find((a) => a.id === selId) ?? null;
  const doAndar = areas.filter((a) => a.andar === andar);

  const ponto = (e: React.MouseEvent): Pt => {
    const r = svg.current!.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * 1000), Math.round(((e.clientY - r.top) / r.height) * 560)];
  };
  const mudarSel = (parte: Partial<AreaCerca>) => setAreas((l) => l.map((a) => (a.id === selId ? { ...a, ...parte } : a)));

  function nova(tipo: TipoAreaCerca) {
    const id = `a${Date.now().toString(36)}`;
    setAreas((l) => [...l, { id, nome: `${NOME_AREA_CERCA[tipo]} ${l.filter((x) => x.tipo === tipo).length + 1}`, tipo, andar, pontos: [], fecha: '22:30', abre: '08:00', ativa: true }]);
    setSel(id);
    setDesenhando([]);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Secao
          titulo="Desenho sobre a planta"
          descricao={desenhando ? 'Clique na planta para marcar os cantos. Termine em Concluir.' : 'Escolha uma área para arrastar os cantos, ou crie uma nova.'}
          className="xl:col-span-2"
          acao={
            <div className="flex gap-1">
              {(['T', 'P1'] as Andar[]).map((a) => (
                <button key={a} onClick={() => setAndar(a)} className={cn('rounded-full border px-3 py-1 text-xs font-semibold', andar === a ? 'border-primary bg-primary text-on-primary' : 'border-outline-variant text-on-surface')}>
                  {a === 'T' ? 'Térreo' : 'Piso 1'}
                </button>
              ))}
            </div>
          }
        >
          <svg
            ref={svg}
            viewBox="0 0 1000 560"
            className={cn('block w-full select-none rounded-sm bg-[var(--viz-fundo)]', desenhando && 'cursor-crosshair')}
            onClick={(e) => desenhando && setDesenhando([...desenhando, ponto(e)])}
            onMouseMove={(e) => arrastando != null && sel && mudarSel({ pontos: sel.pontos.map((p, i) => (i === arrastando ? ponto(e) : p)) })}
            onMouseUp={() => setArrastando(null)}
            onMouseLeave={() => setArrastando(null)}
          >
            <image href={FUNDO[andar].src} x={FUNDO[andar].x} y={FUNDO[andar].y} width={FUNDO[andar].w} height={FUNDO[andar].h} preserveAspectRatio="none" opacity={0.55} />
            {doAndar.map((a) => (
              <polygon
                key={a.id}
                points={a.pontos.map((p) => p.join(',')).join(' ')}
                fill={COR_AREA_CERCA[a.tipo]}
                fillOpacity={a.id === selId ? 0.25 : a.tipo === 'perimetro' ? 0.04 : 0.15}
                stroke={COR_AREA_CERCA[a.tipo]}
                strokeWidth={a.id === selId ? 3 : 2}
                strokeDasharray={a.ativa ? undefined : '6 4'}
                onClick={(e) => {
                  if (desenhando) return;
                  e.stopPropagation();
                  setSel(a.id);
                }}
                className="cursor-pointer"
              />
            ))}
            {sel && sel.andar === andar && !desenhando && sel.pontos.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={7} fill="#fff" stroke={COR_AREA_CERCA[sel.tipo]} strokeWidth={3} className="cursor-move" onMouseDown={(e) => { e.stopPropagation(); setArrastando(i); }} />)}
            {desenhando && (
              <>
                <polyline points={desenhando.map((p) => p.join(',')).join(' ')} fill="none" stroke="#dc2626" strokeWidth={3} />
                {desenhando.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={5} fill="#dc2626" />)}
              </>
            )}
          </svg>
          <div className="mt-3 flex flex-wrap gap-2">
            {desenhando ? (
              <>
                <Button size="sm" disabled={desenhando.length < 3} onClick={() => { mudarSel({ pontos: desenhando, andar }); setDesenhando(null); }}>Concluir ({desenhando.length} pontos)</Button>
                <Button size="sm" variant="ghost" onClick={() => setDesenhando(null)}>Cancelar desenho</Button>
              </>
            ) : (
              <>
                {(Object.keys(NOME_AREA_CERCA) as TipoAreaCerca[]).map((t) => (
                  <Button key={t} size="sm" variant="outline" onClick={() => nova(t)}>+ {NOME_AREA_CERCA[t]}</Button>
                ))}
              </>
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-3 text-xs text-on-surface-variant">
            {(Object.keys(NOME_AREA_CERCA) as TipoAreaCerca[]).map((t) => (
              <span key={t} className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm" style={{ background: COR_AREA_CERCA[t] }} />{NOME_AREA_CERCA[t]}</span>
            ))}
            <span>tracejado = desligada</span>
          </div>
        </Secao>

        <Secao titulo="Área escolhida">
          {sel ? (
            <div className="flex flex-col gap-3 text-sm">
              <input className={campo} value={sel.nome} onChange={(e) => mudarSel({ nome: e.target.value })} aria-label="Nome da área" />
              <select className={campo} value={sel.tipo} onChange={(e) => mudarSel({ tipo: e.target.value as TipoAreaCerca })} aria-label="Tipo">
                {(Object.keys(NOME_AREA_CERCA) as TipoAreaCerca[]).map((t) => <option key={t} value={t}>{NOME_AREA_CERCA[t]}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs text-on-surface-variant">Fecha às<input type="time" className={`${campo} w-full`} value={sel.fecha} onChange={(e) => mudarSel({ fecha: e.target.value })} /></label>
                <label className="text-xs text-on-surface-variant">Abre às<input type="time" className={`${campo} w-full`} value={sel.abre} onChange={(e) => mudarSel({ abre: e.target.value })} /></label>
              </div>
              {sel.fecha === sel.abre && <p className="text-xs text-on-surface-variant">Mesmo horário: vigiada 24 horas (ex.: saída de emergência).</p>}
              <label className="flex items-center gap-2"><input type="checkbox" checked={sel.ativa} onChange={(e) => mudarSel({ ativa: e.target.checked })} /> Cerca ligada</label>
              <p className="text-xs text-on-surface-variant">{sel.andar === 'T' ? 'Térreo' : 'Piso 1'} · {sel.pontos.length} cantos</p>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => { setAndar(sel.andar); setDesenhando([]); }}>Redesenhar</Button>
                <Button size="sm" variant="ghost" onClick={() => { setAreas((l) => l.filter((a) => a.id !== sel.id)); setSel(null); }}>Excluir área</Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-on-surface-variant">Clique numa área no desenho.</p>
          )}
          <ul className="mt-4 flex max-h-72 flex-col gap-1 overflow-y-auto border-t border-outline-variant pt-3 text-xs">
            {areas.map((a) => (
              <li key={a.id}>
                <button onClick={() => { setSel(a.id); setAndar(a.andar); }} className={cn('flex w-full items-center gap-2 rounded-sm px-2 py-1 text-left', a.id === selId ? 'bg-primary/10 font-semibold' : 'hover:bg-surface-container-low')}>
                  <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: COR_AREA_CERCA[a.tipo] }} />
                  <span className="flex-1 truncate text-on-surface">{a.nome}</span>
                  <span className="text-on-surface-variant">{a.fecha === a.abre ? '24 h' : `${a.fecha}–${a.abre}`}</span>
                </button>
              </li>
            ))}
          </ul>
        </Secao>
      </div>

      <Secao titulo="Exceções (equipes autorizadas)" descricao="Quem está nestas equipes pode estar dentro da cerca no horário indicado, sem gerar alerta. Fora do horário, gera alerta normalmente." acao={<Button size="sm" variant="outline" onClick={() => setExcecoes((l) => [...l, { id: `e${Date.now().toString(36)}`, nome: 'Nova equipe', equipe: 'limpeza', areas: [], inicio: '22:30', fim: '02:00', dias: [0, 1, 2, 3, 4, 5, 6] }])}>Nova exceção</Button>}>
        <div className="flex flex-col gap-2">
          {excecoes.map((x) => {
            const m = (p: Partial<ExcecaoCerca>) => setExcecoes((l) => l.map((y) => (y.id === x.id ? { ...y, ...p } : y)));
            return (
              <div key={x.id} className="flex flex-wrap items-center gap-2 rounded-md border border-outline-variant p-2">
                <input className={`${campo} w-48`} value={x.nome} onChange={(e) => m({ nome: e.target.value })} aria-label="Nome da equipe" />
                <select className={campo} value={x.equipe} onChange={(e) => m({ equipe: e.target.value as Equipe })} aria-label="Equipe">
                  {(Object.keys(NOME_EQUIPE) as Equipe[]).map((q) => <option key={q} value={q}>{NOME_EQUIPE[q]}</option>)}
                </select>
                <input type="time" className={campo} value={x.inicio} onChange={(e) => m({ inicio: e.target.value })} aria-label="Início" />
                <span className="text-xs text-on-surface-variant">até</span>
                <input type="time" className={campo} value={x.fim} onChange={(e) => m({ fim: e.target.value })} aria-label="Fim" />
                <div className="flex gap-0.5">
                  {DIAS.map((d, i) => (
                    <button key={d} onClick={() => m({ dias: x.dias.includes(i) ? x.dias.filter((k) => k !== i) : [...x.dias, i].sort() })} className={cn('rounded-sm px-1.5 py-1 text-[11px]', x.dias.includes(i) ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface-variant')}>{d}</button>
                  ))}
                </div>
                <select className={campo} value={x.areas[0] ?? ''} onChange={(e) => m({ areas: e.target.value ? [e.target.value] : [] })} aria-label="Área">
                  <option value="">Todas as áreas</option>
                  {areas.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
                </select>
                <button className="ml-auto text-xs text-error hover:underline" onClick={() => setExcecoes((l) => l.filter((y) => y.id !== x.id))}>Excluir</button>
              </div>
            );
          })}
          {!excecoes.length && <p className="text-sm text-on-surface-variant">Nenhuma exceção.</p>}
        </div>
      </Secao>

      <div className="flex items-center gap-3">
        <Button disabled={pendente || !!desenhando} onClick={() => iniciar(async () => { const r = await salvarCerca(areas, excecoes); setMsg(r.ok ? 'Cerca salva.' : r.erro); })}>Salvar cerca e exceções</Button>
        {msg && <Badge variant={msg === 'Cerca salva.' ? 'success' : 'error'}>{msg}</Badge>}
      </div>
    </div>
  );
}
