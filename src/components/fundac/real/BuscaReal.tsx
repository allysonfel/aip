'use client';

// Busca (modo Real/Teste): pela roupa (cor de cima, cor de baixo, mochila/bolsa, chapéu/boné, câmera, dia e horário) ou
// "buscar parecidas" a partir de uma pessoa que já apareceu. O operador confirma quais resultados são a
// mesma pessoa e o trajeto (linha do tempo e caminho no mapa) usa só as confirmadas.
// Sem rosto, sem nome: só a aparência da roupa. A semelhança nunca diz que é a mesma pessoa com certeza.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePerfil } from '../Shell';
import { pode } from '../perfis';
import { Caixa, Pagina } from '../ui';
import { api } from './comum';

type Resultado = {
  id: number; camera_id: number; camera: string | null; entrou_em: string; saiu_em: string;
  cor_cima: string; cor_baixo: string; mochila_bolsa: string; chapeu_bone?: string; fotos: number;
  nota?: number; semelhanca?: 'alta' | 'media' | 'baixa';
};
type Opcoes = { cameras: { id: number; nome: string }[]; cores: string[]; cores_calca?: string[]; total: number; de: string | null; ate: string | null };
type Trajeto = {
  trajeto: { id: number; titulo: string; ocorrencia_id: number | null };
  referencia: Resultado | null;
  linha: (Resultado & { referencia: boolean })[];
  descartadas: (Resultado & { motivo: string })[];
  decisoes: { pessoa_id: number; decisao: 'mesma' | 'outra' }[];
  cameras: { id: number; nome: string; lat: number; lng: number; mesma_area: number[] }[];
};

const AMOSTRA: Record<string, string> = {
  preto: '#111', branco: '#f4f4f4', cinza: '#8a8f94', vermelho: '#c62828', laranja: '#ef6c00', amarelo: '#f9d71c',
  verde: '#2e7d32', azul: '#1e5bd8', roxo: '#6a1b9a', rosa: '#ec6fa6', 'marrom/bege': '#a47148',
  escura: '#24272b', clara: '#e6e3da', // grupos da calça
};
const NIVEL = { alta: 'Semelhança alta', media: 'Semelhança média', baixa: 'Semelhança baixa' } as const;
const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const quando = (iso: string, comData = true) =>
  new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Recife', ...(comData ? { day: '2-digit', month: '2-digit', year: 'numeric' } : {}), hour: '2-digit', minute: '2-digit', second: '2-digit' });

function Foto({ p, grande }: { p: Resultado; grande?: boolean }) {
  const [n, setN] = useState(0);
  const total = Math.max(1, p.fotos);
  return (
    <div className={`fx-busca-foto${grande ? ' grande' : ''}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- recorte do corpo (só para quem pode buscar) */}
      <img src={`/api/fundac/pessoas/${p.id}/foto?n=${n}`} alt={`Pessoa em ${p.camera ?? 'câmera'}: parte de cima ${p.cor_cima}, parte de baixo ${p.cor_baixo}`} loading="lazy" />
      {total > 1 && (
        <div className="pontos" role="group" aria-label="Outras imagens da mesma passagem">
          {Array.from({ length: total }, (_, i) => (
            <button key={i} type="button" aria-label={`Imagem ${i + 1} de ${total}`} aria-pressed={i === n} className={i === n ? 'ativo' : ''} onClick={() => setN(i)} />
          ))}
        </div>
      )}
    </div>
  );
}

function Cores({ p }: { p: Resultado }) {
  const item = (rot: string, c: string) => (
    <span className="cor"><i style={{ background: AMOSTRA[c] ?? 'transparent', borderStyle: AMOSTRA[c] ? 'solid' : 'dashed' }} aria-hidden="true" />{rot} {c}</span>
  );
  return (
    <div className="fx-busca-cores">
      {item('Cima', p.cor_cima)}
      {item('Calça', p.cor_baixo)}
      <span className="cor">Mochila/bolsa: {p.mochila_bolsa}</span>
      {p.chapeu_bone && <span className="cor">Chapéu/boné: {p.chapeu_bone}</span>}
    </div>
  );
}

function Cartao({ p, children }: { p: Resultado; children?: React.ReactNode }) {
  return (
    <article className="fx-busca-cartao">
      <Foto p={p} />
      <div className="info">
        <div className="cam">{p.camera ?? 'Câmera apagada'}</div>
        <div className="hora num">{quando(p.entrou_em)} <span>até {quando(p.saiu_em, false)}</span></div>
        {p.semelhanca && <span className={`fx-busca-nivel ${p.semelhanca}`}>{NIVEL[p.semelhanca]}</span>}
        <Cores p={p} />
        {children}
      </div>
    </article>
  );
}

/** Caminho no mapa: as câmeras com posição e as passagens confirmadas, em ordem. */
export function MapaTrajeto({ t }: { t: { cameras: Trajeto['cameras']; linha: { id: number; camera_id: number }[] } }) {
  const pontos = t.cameras;
  const usadas = new Set(t.linha.map((l) => l.camera_id));
  if (pontos.length < 1 || !t.linha.some((l) => pontos.some((c) => c.id === l.camera_id))) {
    return <p className="fx-busca-nota">As câmeras deste trajeto ainda não têm posição no mapa. A linha do tempo ao lado vale do mesmo jeito.</p>;
  }
  const lat0 = pontos.reduce((a, c) => a + c.lat, 0) / pontos.length;
  const xy = (c: { lat: number; lng: number }) => ({ x: (c.lng) * 111320 * Math.cos((lat0 * Math.PI) / 180), y: -c.lat * 110540 });
  const todos = pontos.map((c) => ({ ...c, ...xy(c) }));
  const minX = Math.min(...todos.map((p) => p.x)), maxX = Math.max(...todos.map((p) => p.x));
  const minY = Math.min(...todos.map((p) => p.y)), maxY = Math.max(...todos.map((p) => p.y));
  const W = 560, H = 320, M = 36;
  const esc = Math.min((W - 2 * M) / Math.max(1, maxX - minX), (H - 2 * M) / Math.max(1, maxY - minY));
  const pos = (id: number) => {
    const c = todos.find((p) => p.id === id);
    return c ? { x: M + (c.x - minX) * esc + ((W - 2 * M) - (maxX - minX) * esc) / 2, y: M + (c.y - minY) * esc + ((H - 2 * M) - (maxY - minY) * esc) / 2 } : null;
  };
  const caminho = t.linha.map((l) => pos(l.camera_id)).filter((p): p is { x: number; y: number } => !!p);
  const metros = Math.round(Math.max(maxX - minX, maxY - minY));
  return (
    <figure className="fx-busca-mapa">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Caminho confirmado passando por ${t.linha.length} passagens`}>
        <defs>
          <marker id="fx-seta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--ciano)" /></marker>
        </defs>
        {caminho.slice(1).map((p, i) => {
          const a = caminho[i];
          if (a.x === p.x && a.y === p.y) return null;
          return <line key={i} x1={a.x} y1={a.y} x2={p.x} y2={p.y} stroke="var(--ciano)" strokeWidth="2.5" markerEnd="url(#fx-seta)" />;
        })}
        {todos.map((c) => {
          const p = pos(c.id)!;
          const usada = usadas.has(c.id);
          return (
            <g key={c.id}>
              <circle cx={p.x} cy={p.y} r={usada ? 7 : 4} fill={usada ? 'var(--ciano)' : 'var(--texto-3)'}><title>{c.nome.replace(/^Teste · /, '')}</title></circle>
              {usada && <text x={p.x + 10} y={p.y + 4} fontSize="11" fill="var(--texto)">{c.nome.replace(/^Teste · /, '')}</text>}
            </g>
          );
        })}
        {t.linha.map((l, i) => {
          const p = pos(l.camera_id);
          return p ? <text key={l.id} x={p.x - 4} y={p.y - 11 - (t.linha.slice(0, i).filter((x) => x.camera_id === l.camera_id).length * 12)} fontSize="11" fontWeight="700" fill="var(--ciano-texto)">{i + 1}</text> : null;
        })}
      </svg>
      <figcaption>Posição das câmeras no mapa · área de cerca de {metros} m. Os números seguem a ordem no tempo; os pontos cinza são as outras câmeras (nome ao passar o dedo ou o mouse).</figcaption>
    </figure>
  );
}

export function BuscaReal({ topo }: { topo?: React.ReactNode } = {}) {
  const perfil = usePerfil();
  const podeOcorrencia = pode(perfil, 'ocorrencias');
  const [op, setOp] = useState<Opcoes | null>(null);
  const [cima, setCima] = useState('');
  const [baixo, setBaixo] = useState('');
  const [mochila, setMochila] = useState(false);
  const [chapeu, setChapeu] = useState(false);
  const [camera, setCamera] = useState('');
  const [dia, setDia] = useState('');
  const [horaDe, setHoraDe] = useState('');
  const [horaAte, setHoraAte] = useState('');
  const [res, setRes] = useState<Resultado[] | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  // trajeto aberto
  const [traj, setTraj] = useState<Trajeto | null>(null);
  const [parecidas, setParecidas] = useState<Resultado[] | null>(null);
  const [recentes, setRecentes] = useState<{ id: number; titulo: string; confirmadas: number; atualizado_em: string }[]>([]);

  useEffect(() => {
    void api<Opcoes>('/api/fundac/busca').then((j) => { if (!j.erro) setOp(j); else setErro(j.erro); });
    void api<{ trajetos: typeof recentes }>('/api/fundac/trajetos').then((j) => { if (j.trajetos) setRecentes(j.trajetos); });
  }, []);

  const periodo = useMemo(() => {
    if (!dia) return {};
    return { de: `${dia}T${horaDe || '00:00'}:00-03:00`, ate: `${dia}T${horaAte || '23:59'}:59-03:00` };
  }, [dia, horaDe, horaAte]);
  const cams = camera ? [Number(camera)] : undefined;

  const buscar = async () => {
    setOcupado(true); setErro(''); setAviso('');
    const j = await api<{ resultados: Resultado[] }>('/api/fundac/busca', 'POST', { tipo: 'roupa', cima: cima || undefined, baixo: baixo || undefined, mochila, chapeu, cameras: cams, ...periodo });
    setOcupado(false);
    if (j.erro) setErro(j.erro); else setRes(j.resultados);
  };
  const limpar = () => { setCima(''); setBaixo(''); setMochila(false); setChapeu(false); setCamera(''); setDia(''); setHoraDe(''); setHoraAte(''); setRes(null); };

  const abrirTrajeto = useCallback(async (id: number) => {
    const t = await api<Trajeto>(`/api/fundac/trajetos/${id}`);
    if (t.erro) { setErro(t.erro); return null; }
    setTraj(t);
    return t;
  }, []);
  const buscarParecidas = useCallback(async (trajetoId: number, pessoaId: number) => {
    setOcupado(true);
    const j = await api<{ resultados: Resultado[] }>('/api/fundac/busca', 'POST', { tipo: 'parecidas', pessoaId, trajetoId, cameras: cams, ...periodo });
    setOcupado(false);
    if (j.erro) setErro(j.erro); else setParecidas(j.resultados);
  }, [cams, periodo]);
  const comecar = async (p: Resultado) => {
    setErro(''); setAviso('');
    const j = await api<{ id: number }>('/api/fundac/trajetos', 'POST', { referenciaId: p.id });
    if (j.erro) { setErro(j.erro); return; }
    await abrirTrajeto(j.id);
    await buscarParecidas(j.id, p.id);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const reabrir = async (id: number) => {
    const t = await abrirTrajeto(id);
    if (t?.referencia) await buscarParecidas(id, t.referencia.id);
  };
  const decidir = async (p: Resultado, decisao: 'mesma' | 'outra' | 'desfazer') => {
    if (!traj) return;
    const j = await api(`/api/fundac/trajetos/${traj.trajeto.id}`, 'POST', { pessoaId: p.id, decisao, semelhanca: p.nota });
    if (j.erro) { setErro(j.erro); return; }
    const t = await abrirTrajeto(traj.trajeto.id);
    // confirmou "É a mesma": busca de novo sozinho, com todas as fotos confirmadas
    if (decisao === 'mesma' && t?.referencia) {
      setAviso('Buscando de novo com todas as confirmadas…');
      await buscarParecidas(traj.trajeto.id, t.referencia.id);
      setAviso('');
    }
  };
  const virarOcorrencia = async () => {
    if (!traj) return;
    const j = await api<{ id: number }>(`/api/fundac/trajetos/${traj.trajeto.id}`, 'PATCH', {});
    if (j.erro) setErro(j.erro);
    else { setAviso('Ocorrência aberta. A equipe foi avisada no painel; ninguém de fora foi acionado. As passagens deste trajeto não serão apagadas pelo prazo.'); await abrirTrajeto(traj.trajeto.id); }
  };
  const decisao = (id: number) => traj?.decisoes.find((d) => Number(d.pessoa_id) === id)?.decisao;

  const escolha = (valor: string, setValor: (v: string) => void, rotulo: string, cores: string[] = op?.cores ?? []) => (
    <div className="fx-busca-grupo">
      <span className="fx-rotulo">{rotulo}</span>
      <div className="fx-filtros" role="group" aria-label={rotulo}>
        {cores.map((c) => (
          <button key={c} type="button" className={valor === c ? 'ativo' : ''} aria-pressed={valor === c} onClick={() => setValor(valor === c ? '' : c)}>
            <i className="fx-busca-amostra" style={{ background: AMOSTRA[c] }} aria-hidden="true" />{maiuscula(c)}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <Pagina titulo="Busca" sub="Pela aparência da roupa · sem rosto e sem nome" item="busca">
      {topo}
      <p className="fx-busca-aviso">A busca compara só a aparência da roupa (cores, mochila/bolsa e chapéu/boné). Pessoas diferentes podem se vestir igual: a semelhança <b>nunca</b> confirma que é a mesma pessoa. Confirme olhando as fotos.</p>
      {erro && <div className="fx-erro-real" role="alert">{erro}</div>}
      {aviso && <div className="fx-ok-real" role="status">{aviso}</div>}

      {traj && (
        <Caixa titulo="Trajeto" acao={<button type="button" className="fx-texto-btn" onClick={() => { setTraj(null); setParecidas(null); }}>Fechar trajeto</button>}>
          <div className="fx-busca-trajeto">
            <div>
              <h3 className="fx-busca-sub">Pessoa de partida</h3>
              {traj.referencia ? <Cartao p={traj.referencia} /> : <p className="fx-busca-nota">A passagem de partida foi apagada pelo prazo.</p>}
              <h3 className="fx-busca-sub">Linha do tempo (só as confirmadas)</h3>
              <ol className="fx-linha-tempo fx-busca-linha">
                {traj.linha.map((l, i) => (
                  <li key={l.id} className={l.referencia ? 'atual' : ''}>
                    <span className="num">{quando(l.entrou_em, false)}</span>
                    <span><b>{i + 1}.</b> {l.camera ?? 'Câmera'} · até {quando(l.saiu_em, false)}{l.referencia ? ' · partida' : ''}</span>
                  </li>
                ))}
              </ol>
              {traj.linha.length < 2 && <p className="fx-busca-nota">Confirme abaixo os resultados que são a mesma pessoa para montar o caminho.</p>}
              {traj.descartadas.length > 0 && (
                <div className="fx-busca-descartes">
                  <b>Descartadas (passagem impossível):</b>
                  <ul>{traj.descartadas.map((d) => <li key={d.id}>{d.camera} às {quando(d.entrou_em, false)}: {d.motivo}.</li>)}</ul>
                </div>
              )}
              <div className="fx-linha" style={{ marginTop: 12, gap: 8, flexWrap: 'wrap' }}>
                {traj.referencia && <button type="button" className="fx-btn" disabled={ocupado} onClick={() => buscarParecidas(traj.trajeto.id, traj.referencia!.id)}>Buscar de novo agora</button>}
                {podeOcorrencia && !traj.trajeto.ocorrencia_id && traj.linha.length >= 1 && <button type="button" className="fx-btn" onClick={virarOcorrencia}>Virar ocorrência</button>}
                {traj.trajeto.ocorrencia_id && <span className="fx-busca-nota">Ocorrência aberta (as passagens ficam guardadas).</span>}
              </div>
            </div>
            <MapaTrajeto t={traj} />
          </div>
          <h3 className="fx-busca-sub">Parecidas {parecidas ? `(${parecidas.length})` : ''}</h3>
          {ocupado && !parecidas && <p className="fx-busca-nota">Buscando…</p>}
          {parecidas && parecidas.length === 0 && <p className="fx-busca-nota">Nenhuma passagem parecida no período.</p>}
          <div className="fx-busca-grade">
            {(parecidas ?? []).map((p) => {
              const d = decisao(p.id);
              return (
                <Cartao key={p.id} p={p}>
                  <div className="fx-acoes-txt">
                    {d ? (
                      <>
                        <span className={`fx-busca-decidido ${d}`}>{d === 'mesma' ? 'Confirmada: mesma pessoa' : 'Recusada: outra pessoa'}</span>
                        <button type="button" onClick={() => decidir(p, 'desfazer')}>Desfazer</button>
                      </>
                    ) : (
                      <>
                        <button type="button" className="forte" onClick={() => decidir(p, 'mesma')}>É a mesma</button>
                        <button type="button" onClick={() => decidir(p, 'outra')}>Não é</button>
                      </>
                    )}
                  </div>
                </Cartao>
              );
            })}
          </div>
        </Caixa>
      )}

      <Caixa titulo="Buscar pela roupa">
        {escolha(cima, setCima, 'Cor da parte de cima')}
        {escolha(baixo, setBaixo, 'Cor da calça (só ajuda na ordem)', op?.cores_calca ?? [])}
        <div className="fx-busca-grupo">
          <span className="fx-rotulo">Acessório</span>
          <div className="fx-filtros"><button type="button" className={mochila ? 'ativo' : ''} aria-pressed={mochila} onClick={() => setMochila(!mochila)}>Mochila ou bolsa</button><button type="button" className={chapeu ? 'ativo' : ''} aria-pressed={chapeu} onClick={() => setChapeu(!chapeu)}>Chapéu ou boné</button></div>
        </div>
        <div className="fx-busca-campos">
          <label className="fx-campo"><span className="fx-rotulo">Câmera</span>
            <select value={camera} onChange={(e) => setCamera(e.target.value)}>
              <option value="">Todas</option>
              {(op?.cameras ?? []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </label>
          <label className="fx-campo"><span className="fx-rotulo">Dia</span><input type="date" value={dia} onChange={(e) => setDia(e.target.value)} /></label>
          <label className="fx-campo"><span className="fx-rotulo">Das</span><input type="time" value={horaDe} onChange={(e) => setHoraDe(e.target.value)} disabled={!dia} /></label>
          <label className="fx-campo"><span className="fx-rotulo">Até</span><input type="time" value={horaAte} onChange={(e) => setHoraAte(e.target.value)} disabled={!dia} /></label>
        </div>
        <div className="fx-linha" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
          <button type="button" className="fx-btn primario" disabled={ocupado} onClick={buscar}>{ocupado ? 'Buscando…' : 'Buscar'}</button>
          <button type="button" className="fx-btn" onClick={limpar}>Limpar</button>
          {op && <span className="fx-busca-nota">{op.total} passagens guardadas{op.de && op.ate ? ` · de ${quando(op.de)} a ${quando(op.ate)}` : ''}. Quando não dá para ver, fica “não visível”. A cor da calça não tira ninguém da lista: só põe primeiro quem combina.</span>}
        </div>
      </Caixa>

      {res && (
        <Caixa titulo={`Resultados (${res.length})`}>
          {res.length === 0 ? <p className="fx-busca-nota">Nenhuma passagem com essa roupa no período.</p> : (
            <div className="fx-busca-grade">
              {res.map((p) => (
                <Cartao key={p.id} p={p}>
                  <div className="fx-acoes-txt"><button type="button" className="forte" onClick={() => comecar(p)}>Buscar parecidas</button></div>
                </Cartao>
              ))}
            </div>
          )}
        </Caixa>
      )}

      {recentes.length > 0 && (
        <Caixa titulo="Trajetos recentes">
          <ul className="fx-busca-recentes">
            {recentes.map((t) => (
              <li key={t.id}><button type="button" className="fx-texto-btn" onClick={() => reabrir(t.id)}>{t.titulo}</button> <span className="fx-busca-nota">{t.confirmadas} confirmada(s)</span></li>
            ))}
          </ul>
        </Caixa>
      )}
    </Pagina>
  );
}
