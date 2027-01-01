'use client';

// Leitura de placas (etapa 4, modo Real/Teste): passagens de veículos, busca por placa, correção e Lista Fundac.
// A placa serve só para a segurança da feira: o sistema não consulta dono, endereço nem nenhum serviço externo.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ESTADOS, type Estado } from '@/lib/fundac/placas';
import { useModo, usePerfil } from '../Shell';
import { pode } from '../perfis';
import { Caixa, Kpi, Pagina, n } from '../ui';
import { MapaTrajeto } from './BuscaReal';
import { api } from './comum';
import { useEvento } from './eventos';

type Camera = { id: number; nome: string; lat: number | null; lng: number | null; mesma_area: number[]; placas: boolean };
type Passagem = {
  id: number; camera_id: number; camera: string | null; passou_em: string; tipo: string; placa: string; placa_lida: string; placa_corrigida: string | null;
  estado: Estado; padrao: string | null; conf: number | null; leituras: number; trocas: number[]; largura_placa_px: number | null; sentido: string | null;
  corrigido_por: string | null; corrigido_em: string | null; ocorrencia_id: number | null; tem_foto: boolean; tem_placa: boolean;
  alerta: { id: number; status: string; resultado: string } | null; combina: 'exata' | 'possivel';
};
type Resumo = { n: number; hoje: number; lidas: number; nl: number; de: string | null; ate: string | null };

const quando = (iso: string, comData = true) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Recife', ...(comData ? { day: '2-digit', month: '2-digit' } : {}), hour: '2-digit', minute: '2-digit', second: '2-digit' });
const hojeRecife = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Recife' });

/** Placa com os caracteres duvidosos marcados. */
function Placa({ p }: { p: Passagem }) {
  if (p.placa_corrigida) return <span className="fx-placa">{p.placa_corrigida}</span>;
  if (!p.placa_lida) return <span className="fx-placa vazia">não legível</span>;
  return (
    <span className="fx-placa" aria-label={`Placa ${p.placa_lida.replace(/\?/g, ' dúvida ')}`}>
      {p.placa_lida.split('').map((c, i) => (
        <span key={i} className={c === '?' ? 'duvida' : p.trocas.includes(i) ? 'parecido' : ''} title={c === '?' ? 'Caractere que não deu para ler com segurança' : p.trocas.includes(i) ? 'Caractere parecido ajustado pelo formato da placa' : undefined}>{c}</span>
      ))}
    </span>
  );
}

function CartaoPassagem({ p, aoMudar, ordem }: { p: Passagem; aoMudar: () => void; ordem?: number }) {
  const perfil = usePerfil();
  const podeCorrigir = pode(perfil, 'veiculos');
  const podeOcorrencia = pode(perfil, 'ocorrencias');
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState(p.placa_corrigida ?? p.placa_lida.replace(/\?/g, ''));
  const [msg, setMsg] = useState('');
  const [grande, setGrande] = useState<'veiculo' | 'placa' | null>(null);
  const salvar = async (placa: string | null) => {
    const j = await api(`/api/fundac/veiculos/${p.id}`, 'PATCH', { placa });
    if (j.erro) setMsg(j.erro); else { setEditando(false); setMsg(''); aoMudar(); }
  };
  const ocorrencia = async () => {
    const j = await api('/api/fundac/ocorrencias', 'POST', { veiculoId: p.id });
    setMsg(j.erro ?? 'Ocorrência aberta. A equipe foi avisada no painel; ninguém de fora foi acionado. Esta passagem não será apagada pelo prazo.');
    aoMudar();
  };
  return (
    <article className="fx-placa-cartao">
      <div className="fotos">
        {p.tem_foto && (
          <button type="button" onClick={() => setGrande('veiculo')} aria-label="Ampliar foto do veículo">
            {/* eslint-disable-next-line @next/next/no-img-element -- foto da passagem (só para quem está logado) */}
            <img src={`/api/fundac/veiculos/${p.id}/foto?tipo=veiculo`} alt={`${p.tipo} em ${p.camera ?? 'câmera'}`} loading="lazy" />
          </button>
        )}
        {p.tem_placa && (
          <button type="button" className="recorte" onClick={() => setGrande('placa')} aria-label="Ampliar recorte da placa">
            {/* eslint-disable-next-line @next/next/no-img-element -- recorte da placa */}
            <img src={`/api/fundac/veiculos/${p.id}/foto?tipo=placa`} alt="Recorte da placa" loading="lazy" />
          </button>
        )}
      </div>
      <div className="info">
        <div className="l1">{ordem ? <b className="ordem">{ordem}</b> : null}<Placa p={p} /> <span className={`fx-placa-estado ${p.placa_corrigida ? 'corrigida' : p.estado}`}>{p.placa_corrigida ? 'Corrigida' : ESTADOS[p.estado]}</span>{p.combina === 'possivel' && <span className="fx-placa-estado possivel">Combina em parte</span>}</div>
        <div className="l2 num">{quando(p.passou_em)} · {p.camera ?? 'Câmera apagada'}{p.sentido ? ` · ${p.sentido === 'entrada' ? 'entrada' : 'saída'}` : ''}</div>
        <div className="l2">{p.tipo}{p.padrao ? ` · placa ${p.padrao === 'mercosul' ? 'Mercosul' : 'antiga'}` : ''} · confiança {p.conf != null ? `${Math.round(p.conf * 100)}%` : '—'} · {p.leituras} leitura(s)</div>
        {p.placa_corrigida && <div className="l2 det">Leitura da IA: {p.placa_lida || 'não legível'} · corrigida por {p.corrigido_por ?? '—'} em {p.corrigido_em ? quando(p.corrigido_em) : '—'}</div>}
        {p.alerta && <div className="l2"><span className="fx-placa-estado alerta">{p.alerta.resultado === 'confirmada' ? 'Placa em atenção' : 'Possível placa em atenção'}</span></div>}
        {p.ocorrencia_id && <div className="l2 det">Ocorrência aberta (guardada além do prazo)</div>}
        {editando ? (
          <div className="fx-linha" style={{ gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
            <input value={valor} onChange={(e) => setValor(e.target.value.toUpperCase())} maxLength={8} aria-label="Placa correta" style={{ maxWidth: 120 }} />
            <button type="button" className="fx-btn primario" onClick={() => salvar(valor)}>Salvar</button>
            {p.placa_corrigida && <button type="button" className="fx-btn" onClick={() => salvar(null)}>Voltar à leitura da IA</button>}
            <button type="button" className="fx-btn" onClick={() => setEditando(false)}>Cancelar</button>
          </div>
        ) : (
          <div className="fx-acoes-txt">
            {podeCorrigir && <button type="button" onClick={() => setEditando(true)}>Corrigir placa</button>}
            {podeOcorrencia && !p.ocorrencia_id && <button type="button" onClick={ocorrencia}>Virar ocorrência</button>}
          </div>
        )}
        {msg && <div className="fx-aviso-real">{msg}</div>}
      </div>
      {grande && (
        <div className="fx-foto-grande" role="dialog" aria-label="Foto ampliada" onClick={() => setGrande(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- foto ampliada */}
          <img src={`/api/fundac/veiculos/${p.id}/foto?tipo=${grande}`} alt={grande === 'placa' ? 'Recorte da placa' : 'Foto do veículo'} />
          <span>Clique para fechar</span>
        </div>
      )}
    </article>
  );
}

/** Busca por placa inteira ou parte, câmera, dia e horário. Resultados em ordem no tempo e no mapa. */
export function BuscaPlacas({ inicial = 'hoje' }: { inicial?: 'hoje' | 'nada' }) {
  const [cams, setCams] = useState<Camera[]>([]);
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [placa, setPlaca] = useState('');
  const [camera, setCamera] = useState('');
  const [dia, setDia] = useState(inicial === 'hoje' ? hojeRecife() : '');
  const [horaDe, setHoraDe] = useState('');
  const [horaAte, setHoraAte] = useState('');
  const [estado, setEstado] = useState('');
  const [res, setRes] = useState<Passagem[] | null>(null);
  const [limite, setLimite] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const carregarOpcoes = useCallback(async () => {
    const j = await api<{ cameras: Camera[]; resumo: Resumo }>('/api/fundac/veiculos');
    if (j.erro) setErro(j.erro); else { setCams(j.cameras); setResumo(j.resumo); }
  }, []);
  const periodo = useMemo(() => (dia ? { de: `${dia}T${horaDe || '00:00'}:00-03:00`, ate: `${dia}T${horaAte || '23:59'}:59-03:00` } : {}), [dia, horaDe, horaAte]);
  const buscar = useCallback(async () => {
    setOcupado(true); setErro('');
    const j = await api<{ resultados: Passagem[]; limite: boolean }>('/api/fundac/veiculos', 'POST', { placa, cameras: camera ? [Number(camera)] : undefined, estado: estado || undefined, ...periodo });
    setOcupado(false);
    if (j.erro) setErro(j.erro); else { setRes(j.resultados); setLimite(j.limite); }
  }, [placa, camera, estado, periodo]);
  useEffect(() => { void carregarOpcoes(); }, [carregarOpcoes]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- só na primeira vez (passagens de hoje)
  useEffect(() => { if (inicial === 'hoje') void buscar(); }, []);
  useEvento((e) => { if (e.tipo === 'veiculo') void carregarOpcoes(); });
  const recarregar = () => { void buscar(); void carregarOpcoes(); };
  const comMapa = res && res.length > 0 && placa.replace(/[^A-Za-z0-9]/g, '').length >= 3;
  const mapa = useMemo(() => ({
    cameras: cams.filter((c) => c.lat != null && c.lng != null).map((c) => ({ id: c.id, nome: c.nome, lat: c.lat as number, lng: c.lng as number, mesma_area: c.mesma_area })),
    linha: (res ?? []).map((p) => ({ id: p.id, camera_id: p.camera_id })),
  }), [cams, res]);
  const semCameras = cams.length > 0 && !cams.some((c) => c.placas);
  return (
    <>
      {erro && <div className="fx-erro-real" role="alert">{erro}</div>}
      {semCameras && <div className="fx-aviso-real">Nenhuma câmera deste modo está marcada para ler placas. O admin marca em Câmeras → “Ler placas”.</div>}
      <Caixa titulo="Buscar pela placa">
        <div className="fx-busca-campos">
          <label className="fx-campo"><span className="fx-rotulo">Placa (inteira ou parte)</span>
            <input value={placa} onChange={(e) => setPlaca(e.target.value.toUpperCase())} placeholder="ABC1D23, 1D2 ou AB?1*" maxLength={10} onKeyDown={(e) => { if (e.key === 'Enter') void buscar(); }} />
          </label>
          <label className="fx-campo"><span className="fx-rotulo">Câmera</span>
            <select value={camera} onChange={(e) => setCamera(e.target.value)}>
              <option value="">Todas</option>
              {cams.filter((c) => c.placas).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </label>
          <label className="fx-campo"><span className="fx-rotulo">Dia</span><input type="date" value={dia} onChange={(e) => setDia(e.target.value)} /></label>
          <label className="fx-campo"><span className="fx-rotulo">Das</span><input type="time" value={horaDe} onChange={(e) => setHoraDe(e.target.value)} disabled={!dia} /></label>
          <label className="fx-campo"><span className="fx-rotulo">Até</span><input type="time" value={horaAte} onChange={(e) => setHoraAte(e.target.value)} disabled={!dia} /></label>
          <label className="fx-campo"><span className="fx-rotulo">Leitura</span>
            <select value={estado} onChange={(e) => setEstado(e.target.value)}>
              <option value="">Todas</option>
              {Object.entries(ESTADOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </div>
        <div className="fx-linha" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
          <button type="button" className="fx-btn primario" disabled={ocupado} onClick={buscar}>{ocupado ? 'Buscando…' : 'Buscar'}</button>
          <button type="button" className="fx-btn" onClick={() => { setPlaca(''); setCamera(''); setDia(''); setHoraDe(''); setHoraAte(''); setEstado(''); setRes(null); }}>Limpar</button>
          {resumo && <span className="fx-busca-nota">{n(resumo.n)} passagens guardadas{resumo.de && resumo.ate ? ` · de ${quando(resumo.de)} a ${quando(resumo.ate)}` : ''}. “?” = caractere que a IA não leu com segurança. Leitura parcial ou parecida aparece como “Combina em parte”, nunca como certa. Cada busca fica no histórico.</span>}
        </div>
      </Caixa>
      {res && (
        <Caixa titulo={`Passagens em ordem (${res.length}${limite ? ', mostrando as primeiras' : ''})`}>
          {comMapa && <MapaTrajeto t={mapa} />}
          {res.length === 0 ? <p className="fx-busca-nota">Nenhuma passagem com esses filtros.</p> : (
            <div className="fx-placa-grade">{res.map((p, i) => <CartaoPassagem key={p.id} p={p} aoMudar={recarregar} ordem={comMapa ? i + 1 : undefined} />)}</div>
          )}
        </Caixa>
      )}
    </>
  );
}

export function VeiculosReal() {
  const modo = useModo();
  const [r, setR] = useState<Resumo | null>(null);
  useEffect(() => { void api<{ resumo: Resumo }>('/api/fundac/veiculos').then((j) => { if (j.resumo) setR(j.resumo); }); }, []);
  return (
    <Pagina titulo="Veículos" sub={`${modo === 'teste' ? 'Modo Teste · vídeos de teste' : 'Modo Real'} · leitura de placas só para a segurança da feira`} item="veiculos">
      <p className="fx-busca-aviso">A placa é lida só dentro dos veículos que a IA encontrou e quando estão perto o bastante. Quando não dá para ler com segurança, fica “não legível” ou parcial, com os caracteres duvidosos marcados. O sistema não consulta dono, endereço nem nenhum serviço externo.</p>
      {r && (
        <div className="fx-grade-kpi">
          <Kpi rotulo="Passagens hoje" valor={n(r.hoje)} />
          <Kpi rotulo="Guardadas" valor={n(r.n)} />
          <Kpi rotulo="Placa lida" valor={r.n ? `${Math.round((100 * r.lidas) / r.n)}%` : '—'} det={`${n(r.lidas)} de ${n(r.n)}`} />
          <Kpi rotulo="Não legível" valor={n(r.nl)} />
        </div>
      )}
      <div style={{ marginTop: 16 }}><BuscaPlacas /></div>
    </Pagina>
  );
}

type ItemLista = { id: number; placa: string; motivo: string; valida_ate: string | null; ativa: boolean; vencida: boolean; criado_em: string; criado_por: string | null; alertas: number };

/** Lista Fundac · placas em atenção (só admin). */
export function ListaFundacReal() {
  const modo = useModo();
  const [lista, setLista] = useState<ItemLista[] | null>(null);
  const [novo, setNovo] = useState({ placa: '', motivo: '', valida_ate: '' });
  const [msg, setMsg] = useState('');
  const carregar = useCallback(async () => {
    const j = await api<{ lista: ItemLista[] }>('/api/fundac/placas-atencao');
    if (j.erro) setMsg(j.erro); else setLista(j.lista);
  }, []);
  useEffect(() => { void carregar(); }, [carregar]);
  const incluir = async (e: React.FormEvent) => {
    e.preventDefault();
    const j = await api('/api/fundac/placas-atencao', 'POST', { placa: novo.placa, motivo: novo.motivo, valida_ate: novo.valida_ate ? `${novo.valida_ate}T23:59:59-03:00` : null });
    if (j.erro) setMsg(j.erro); else { setNovo({ placa: '', motivo: '', valida_ate: '' }); setMsg('Placa incluída. Quando ela passar numa câmera de placas, o alerta aparece na Fila.'); await carregar(); }
  };
  const alterar = async (i: ItemLista, corpo: Record<string, unknown>) => {
    const j = await api(`/api/fundac/placas-atencao/${i.id}`, 'PATCH', corpo);
    if (j.erro) setMsg(j.erro);
    await carregar();
  };
  return (
    <Pagina titulo="Listas" sub={`${modo === 'teste' ? 'Modo Teste' : 'Modo Real'} · Lista Fundac · placas em atenção`} item="listas">
      {msg && <div className="fx-aviso-real" role="status">{msg} <button type="button" className="fx-texto-btn" onClick={() => setMsg('')}>Fechar</button></div>}
      <p className="fx-busca-aviso">Quando uma placa da lista passa, aparece um alerta na Fila com a foto, a câmera e o horário. O alerta só avisa no painel: o operador confere a foto antes de qualquer ação. Leitura parcial ou parecida aparece como “possível”, nunca como confirmada. O Radar fica só no modo Demonstração.</p>
      <Caixa titulo="Placas em atenção">
        {lista === null ? <p className="det">Carregando…</p> : !lista.length ? <p className="fx-busca-nota">Nenhuma placa na lista.</p> : (
          <div className="fx-tabela-rolavel">
            <table className="fx-tabela">
              <thead><tr><th>Placa</th><th>Motivo</th><th>Vale até</th><th>Situação</th><th>Alertas</th><th>Incluída por</th><th /></tr></thead>
              <tbody>
                {lista.map((i) => (
                  <tr key={i.id}>
                    <td className="cod">{i.placa}</td><td>{i.motivo}</td>
                    <td className="num">{i.valida_ate ? new Date(i.valida_ate).toLocaleDateString('pt-BR', { timeZone: 'America/Recife' }) : 'sem prazo'}</td>
                    <td>{!i.ativa ? 'Retirada' : i.vencida ? 'Vencida' : 'Ativa'}</td>
                    <td className="num">{i.alertas}</td>
                    <td>{i.criado_por ?? '—'} · {quando(i.criado_em)}</td>
                    <td className="fx-acoes-txt"><button type="button" onClick={() => alterar(i, { ativa: !i.ativa })}>{i.ativa ? 'Retirar' : 'Reativar'}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <form className="fx-form-real" onSubmit={incluir}>
          <h3>Incluir placa</h3>
          <div className="linha">
            <input placeholder="Placa (ABC1234 ou ABC1D23)" value={novo.placa} maxLength={8} onChange={(e) => setNovo({ ...novo, placa: e.target.value.toUpperCase() })} aria-label="Placa" />
            <input placeholder="Motivo" value={novo.motivo} maxLength={200} onChange={(e) => setNovo({ ...novo, motivo: e.target.value })} aria-label="Motivo" />
            <label className="det">Vale até <input type="date" value={novo.valida_ate} onChange={(e) => setNovo({ ...novo, valida_ate: e.target.value })} aria-label="Vale até (vazio = sem prazo)" /></label>
          </div>
          <button type="submit" className="fx-btn primario">Incluir</button>
        </form>
      </Caixa>
    </Pagina>
  );
}
