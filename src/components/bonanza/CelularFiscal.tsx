'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { RETORNO, type Retorno } from '@/lib/bonanza/textos-autoatendimento';

export type ChamadoFiscal = {
  chave: string; // compra-id + divergência (a mesma do retorno no painel)
  terminal: string;
  titulo: string;
  produto: string;
  valor: number;
  valorTexto: string;
  clipe: string;
  quadro: string;
  orientacao: string;
  telaCliente: string;
};

export type ResolvidoNaTela = { chave: string; terminal: string; titulo: string; produto: string; valorTexto: string };
export type TerminalInfo = { nome: string; itens: number; total: string };

type Etapa = 'novo' | 'a_caminho' | 'no_terminal' | 'resolvido';
type Estado = { etapa: Etapa; chegou: number; aceito?: number; noTerminal?: number; resolvido?: number; retorno?: Retorno };

const CHAVE_DEMO = 'bonanza-fiscal-app-v2';
const ATRASO_CHAMADOS_MS = [2500, 9000, 16000];

function ler(): Record<string, Estado> {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_DEMO) || '{}');
  } catch {
    return {};
  }
}
function gravar(e: Record<string, Estado>) {
  try {
    localStorage.setItem(CHAVE_DEMO, JSON.stringify(e));
  } catch {
    /* sem armazenamento: vale só nesta tela */
  }
}
function gravarRetorno(chave: string, r: Retorno) {
  try {
    localStorage.setItem(`bonanza-retorno-${chave}`, r);
  } catch {
    /* idem */
  }
}

function desde(ms: number, agora: number) {
  const s = Math.max(0, Math.floor((agora - ms) / 1000));
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`;
}
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export function CelularFiscal({ chamados, resolvidosNaTela, terminais, inicial }: { chamados: ChamadoFiscal[]; resolvidosNaTela: ResolvidoNaTela[]; terminais: TerminalInfo[]; inicial?: string }) {
  const [estado, setEstado] = useState<Record<string, Estado>>({});
  const [aba, setAba] = useState<'chamados' | 'terminais' | 'historico'>('chamados');
  const [aberto, setAberto] = useState<string | null>(null);
  const [aviso, setAviso] = useState<ChamadoFiscal | null>(null);
  const [agora, setAgora] = useState(() => Date.now());
  const timers = useRef<number[]>([]);

  const atualizar = useCallback((f: (e: Record<string, Estado>) => Record<string, Estado>) => {
    setEstado((e) => {
      const novo = f(e);
      gravar(novo);
      return novo;
    });
  }, []);

  /** Os chamados chegam um a um, como notificação. */
  const iniciarDemo = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    gravar({});
    setEstado({});
    setAberto(null);
    setAba('chamados');
    chamados.forEach((c, i) => {
      const id = window.setTimeout(() => {
        atualizar((e) => ({ ...e, [c.chave]: { etapa: 'novo', chegou: Date.now() } }));
        setAviso(c);
        window.setTimeout(() => setAviso((a) => (a?.chave === c.chave ? null : a)), 4200);
      }, ATRASO_CHAMADOS_MS[i] ?? 2500 + i * 7000);
      timers.current.push(id);
    });
  }, [chamados, atualizar]);

  useEffect(() => {
    const salvo = ler();
    if (Object.keys(salvo).length) setEstado(salvo);
    else iniciarDemo();
    if (inicial && chamados.some((c) => c.chave === inicial)) setAberto(inicial);
    const relogio = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => {
      window.clearInterval(relogio);
      timers.current.forEach((t) => window.clearTimeout(t));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const abertos = chamados.filter((c) => estado[c.chave] && estado[c.chave].etapa !== 'resolvido');
  const resolvidos = chamados.filter((c) => estado[c.chave]?.etapa === 'resolvido');
  const atual = chamados.find((c) => c.chave === aberto) ?? null;
  const tempoMedio = useMemo(() => {
    const ts = resolvidos.map((c) => (estado[c.chave].resolvido ?? 0) - estado[c.chave].chegou).filter((x) => x > 0);
    return ts.length ? desde(0, ts.reduce((a, b) => a + b, 0) / ts.length) : '-';
  }, [resolvidos, estado]);
  const recuperado = resolvidos.filter((c) => estado[c.chave].retorno === 'abordou').reduce((s, c) => s + c.valor, 0);

  const passo = (c: ChamadoFiscal, etapa: Etapa, retorno?: Retorno) => {
    atualizar((e) => {
      const ant = e[c.chave] ?? { etapa: 'novo', chegou: Date.now() };
      const t = Date.now();
      return { ...e, [c.chave]: { ...ant, etapa, ...(etapa === 'a_caminho' ? { aceito: t } : {}), ...(etapa === 'no_terminal' ? { noTerminal: t } : {}), ...(etapa === 'resolvido' ? { resolvido: t, retorno } : {}) } };
    });
    if (retorno) gravarRetorno(c.chave, retorno);
  };

  const estadoTerminal = (nome: string) => {
    const c = abertos.find((x) => x.terminal === nome);
    if (c) {
      const et = estado[c.chave].etapa;
      return { cor: 'bg-[#d92d20]', texto: et === 'no_terminal' ? 'Fiscal no terminal' : et === 'a_caminho' ? 'Fiscal a caminho' : 'Aguardando fiscal', detalhe: `${c.titulo}: ${c.produto}` };
    }
    const r = resolvidosNaTela.find((x) => x.terminal === nome);
    if (r) return { cor: 'bg-[#16a34a]', texto: 'Cliente corrigiu na tela', detalhe: `${r.titulo}: ${r.produto}` };
    return { cor: 'bg-white/30', texto: 'Compra normal', detalhe: 'Nenhum aviso' };
  };

  return (
    <div className="mx-auto w-full max-w-[380px]">
      <div className={cn('rounded-[2.6rem] border-[10px] border-neutral-900 bg-neutral-900 shadow-2xl', aviso && 'animate-[tremer_0.45s_ease-in-out_2]')}>
        <style>{`@keyframes tremer{0%,100%{transform:translateX(0)}20%{transform:translateX(-4px) rotate(-0.6deg)}40%{transform:translateX(4px) rotate(0.6deg)}60%{transform:translateX(-3px)}80%{transform:translateX(3px)}}@keyframes descer{from{transform:translateY(-120%);opacity:0}to{transform:translateY(0);opacity:1}}`}</style>
        <div className="relative flex h-[740px] flex-col overflow-hidden rounded-[2rem] bg-[#0f1115] text-white">
          {/* barra de status */}
          <div className="flex items-center justify-between px-6 pb-1 pt-3 text-[11px] font-semibold text-white/70">
            <span>14:32</span>
            <span className="h-5 w-24 rounded-full bg-black" />
            <span>5G ▮▮▮</span>
          </div>

          {/* notificação chegando */}
          {aviso && (
            <button type="button" onClick={() => { setAberto(aviso.chave); setAba('chamados'); setAviso(null); }} className="absolute inset-x-3 top-10 z-20 rounded-2xl bg-white/95 p-3 text-left text-neutral-900 shadow-2xl animate-[descer_0.35s_ease-out]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">AIP Fiscal · agora</p>
              <p className="text-sm font-bold">Chamado no {aviso.terminal}</p>
              <p className="text-xs text-neutral-700">{aviso.titulo}: {aviso.produto} ({aviso.valorTexto})</p>
            </button>
          )}

          {/* cabeçalho do app */}
          <div className="flex items-center justify-between px-4 pb-2 pt-1">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-white/45">AIP Fiscal · Bonanza</p>
              <p className="text-lg font-bold leading-tight">{atual ? atual.terminal : aba === 'chamados' ? 'Chamados' : aba === 'terminais' ? 'Terminais' : 'Histórico do turno'}</p>
            </div>
            {atual ? (
              <button type="button" onClick={() => setAberto(null)} className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">
                Voltar
              </button>
            ) : (
              <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/80">Turno manhã</span>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
            {atual ? (
              <Detalhe c={atual} e={estado[atual.chave]} agora={agora} passo={passo} />
            ) : aba === 'chamados' ? (
              <>
                <div className="mb-3 grid grid-cols-3 gap-2 text-center">
                  <Indicador rotulo="Abertos" valor={String(abertos.length)} destaque={abertos.length > 0} />
                  <Indicador rotulo="Resolvidos" valor={String(resolvidos.length)} />
                  <Indicador rotulo="Na tela" valor={String(resolvidosNaTela.length)} />
                </div>
                {abertos.length === 0 ? (
                  <div className="rounded-xl bg-white/[0.05] p-4 text-center text-sm text-white/60">{Object.keys(estado).length ? 'Nenhum chamado aberto. Tudo certo nos terminais.' : 'Aguardando chamados...'}</div>
                ) : (
                  <ul className="space-y-2">
                    {abertos.map((c) => {
                      const e = estado[c.chave];
                      return (
                        <li key={c.chave}>
                          <button type="button" onClick={() => setAberto(c.chave)} className="w-full rounded-xl bg-white/[0.07] p-3 text-left transition-colors hover:bg-white/[0.12]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold">{c.terminal}</span>
                              <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold uppercase', e.etapa === 'novo' ? 'bg-[#d92d20]' : 'bg-[#b45309]')}>{e.etapa === 'novo' ? 'Novo' : e.etapa === 'a_caminho' ? 'A caminho' : 'No terminal'}</span>
                            </div>
                            <p className="mt-1 text-sm">{c.titulo}</p>
                            <p className="text-xs text-white/60">
                              {c.produto} · {c.valorTexto} · há {desde(e.chegou, agora)}
                            </p>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {resolvidosNaTela.length > 0 && (
                  <>
                    <p className="mb-2 mt-5 text-[11px] font-semibold uppercase tracking-wider text-white/45">Resolvidos na tela, sem você</p>
                    <ul className="space-y-1.5">
                      {resolvidosNaTela.map((r) => (
                        <li key={r.chave} className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.04] px-3 py-2 text-xs">
                          <span>
                            <span className="font-semibold">{r.terminal}</span> · {r.produto}
                          </span>
                          <span className="text-[#4ade80]">cliente corrigiu</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            ) : aba === 'terminais' ? (
              <div className="grid grid-cols-2 gap-2">
                {terminais.map((t) => {
                  const s = estadoTerminal(t.nome);
                  return (
                    <div key={t.nome} className="rounded-xl bg-white/[0.06] p-3">
                      <div className="flex items-center gap-1.5">
                        <span className={cn('h-2.5 w-2.5 rounded-full', s.cor)} />
                        <span className="text-xs font-bold">{t.nome.replace('Autoatendimento', 'Terminal')}</span>
                      </div>
                      <p className="mt-1.5 text-xs font-semibold">{s.texto}</p>
                      <p className="mt-0.5 text-[11px] leading-snug text-white/55">{s.detalhe}</p>
                      <p className="mt-2 text-[11px] text-white/45">
                        {t.itens} itens · {t.total}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <>
                <div className="mb-3 grid grid-cols-2 gap-2 text-center">
                  <Indicador rotulo="Tempo médio" valor={tempoMedio} />
                  <Indicador rotulo="Recuperado" valor={brl(recuperado)} />
                </div>
                {resolvidos.length === 0 ? (
                  <div className="rounded-xl bg-white/[0.05] p-4 text-center text-sm text-white/60">Nenhum chamado resolvido ainda neste turno.</div>
                ) : (
                  <ul className="space-y-2">
                    {resolvidos.map((c) => {
                      const e = estado[c.chave];
                      return (
                        <li key={c.chave} className="rounded-xl bg-white/[0.05] p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold">{c.terminal}</span>
                            <span className={cn('text-[11px] font-semibold', e.retorno === 'abordou' ? 'text-[#4ade80]' : e.retorno === 'furto' ? 'text-[#f87171]' : 'text-white/60')}>{e.retorno ? RETORNO[e.retorno].nome : ''}</span>
                          </div>
                          <p className="text-xs text-white/60">
                            {c.titulo}: {c.produto} · resolvido em {desde(e.chegou, e.resolvido ?? e.chegou)}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            )}
          </div>

          {/* abas */}
          {!atual && (
            <nav className="grid grid-cols-3 border-t border-white/10 bg-black/30 px-2 pb-4 pt-2 text-[11px] font-semibold">
              {(
                [
                  ['chamados', 'Chamados', abertos.length],
                  ['terminais', 'Terminais', 0],
                  ['historico', 'Histórico', 0],
                ] as const
              ).map(([k, nome, n]) => (
                <button key={k} type="button" onClick={() => setAba(k)} className={cn('relative rounded-lg py-2', aba === k ? 'bg-white/10 text-white' : 'text-white/55')}>
                  {nome}
                  {n > 0 && <span className="absolute right-3 top-1 rounded-full bg-[#d92d20] px-1.5 text-[10px] leading-4">{n}</span>}
                </button>
              ))}
            </nav>
          )}
          <div className="mx-auto mb-2 h-1 w-28 rounded-full bg-white/30" />
        </div>
      </div>
      <div className="mt-4 flex justify-center">
        <button type="button" onClick={iniciarDemo} className="rounded border border-outline-variant bg-surface px-4 py-2 text-xs font-semibold text-on-surface hover:bg-surface-container-low">
          Reiniciar demonstração
        </button>
      </div>
    </div>
  );
}

function Indicador({ rotulo, valor, destaque = false }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className={cn('rounded-xl p-2', destaque ? 'bg-[#d92d20]/25' : 'bg-white/[0.06]')}>
      <p className="text-base font-bold leading-tight">{valor}</p>
      <p className="text-[10px] uppercase tracking-wider text-white/50">{rotulo}</p>
    </div>
  );
}

function Detalhe({ c, e, agora, passo }: { c: ChamadoFiscal; e: Estado | undefined; agora: number; passo: (c: ChamadoFiscal, etapa: Etapa, r?: Retorno) => void }) {
  const etapa = e?.etapa ?? 'novo';
  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-[#d92d20] p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-white/80">{e ? `chamado há ${desde(e.chegou, agora)}` : 'chamado'}</p>
        <p className="text-base font-bold">{c.titulo}</p>
        <p className="text-xs text-white/90">
          {c.produto} · {c.valorTexto}
        </p>
      </div>
      <video src={c.clipe} autoPlay muted loop playsInline controls className="max-h-[230px] w-full rounded-xl bg-black object-contain" />
      <div className="rounded-xl bg-white/[0.06] p-3 text-xs">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-white/45">A tela do cliente mostrou</p>
        <p className="mt-1 italic text-white/85">“{c.telaCliente}”</p>
        <p className="mt-1 text-white/55">O cliente tocou em Pagar sem corrigir. O pagamento está aguardando você.</p>
      </div>
      <div className="rounded-xl bg-white/[0.06] p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-white/45">Como atender</p>
        <p className="mt-1 text-sm leading-relaxed">{c.orientacao}</p>
      </div>

      {etapa === 'novo' && (
        <button type="button" onClick={() => passo(c, 'a_caminho')} className="w-full rounded-xl bg-[#2563eb] py-3 text-sm font-bold">
          Estou indo
        </button>
      )}
      {etapa === 'a_caminho' && (
        <button type="button" onClick={() => passo(c, 'no_terminal')} className="w-full rounded-xl bg-[#2563eb] py-3 text-sm font-bold">
          Cheguei no terminal
        </button>
      )}
      {etapa === 'no_terminal' && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-white/60">O que aconteceu?</p>
          {(Object.keys(RETORNO) as Retorno[]).map((r) => (
            <button key={r} type="button" onClick={() => passo(c, 'resolvido', r)} className={cn('w-full rounded-xl py-3 text-sm font-bold', r === 'abordou' ? 'bg-[#16a34a]' : r === 'furto' ? 'bg-[#b42318]' : 'bg-white/15')}>
              {RETORNO[r].nome}
            </button>
          ))}
        </div>
      )}
      {etapa === 'resolvido' && e?.retorno && (
        <div className="rounded-xl bg-[#16a34a]/20 p-3 text-sm">
          <p className="font-bold text-[#4ade80]">Pagamento liberado no terminal</p>
          <p className="mt-0.5 text-xs text-white/70">
            {RETORNO[e.retorno].nome} · resolvido em {desde(e.chegou, e.resolvido ?? e.chegou)}. O retorno fica registrado no painel.
          </p>
        </div>
      )}
    </div>
  );
}
