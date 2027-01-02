'use client';

// Câmeras (modo Real/Teste): vídeo ao vivo com a marcação da IA, ligar/desligar, cadastro e vídeos de teste.
// O endereço das câmeras nunca volta para a tela (só "configurado").
import { useCallback, useEffect, useRef, useState } from 'react';
import { useModo, usePerfil } from '../Shell';
import { Caixa, Pagina, Status } from '../ui';
import PLANO from '@/lib/fundac/cameras-plano.json';
import { api } from './comum';
import { CercaDigital } from './CercaDigital';
import { FogoCamera, type AreaIgnorar } from './FogoCamera';
import { useEvento } from './eventos';

export type CameraReal = {
  id: number; nome: string; area: string; codigo_plano: string | null; fonte: 'rtsp' | 'video'; tem_endereco: boolean; video_id: number | null; video_nome: string | null;
  teste: boolean; ligada: boolean; status: 'online' | 'offline' | 'conectando' | 'desligada'; status_em: string | null; fps: number | null; largura: number | null; altura: number | null;
  leitura_placas?: boolean; sentido_placas?: 'entrada' | 'saida' | null;
  deteccao_fogo?: boolean; fogo_segundos?: number; fogo_ignorar?: AreaIgnorar[];
};
type Video = { id: number; nome: string; duracao_s: number | null; largura: number | null; altura: number | null; origem: string | null; licenca: string | null; autor: string | null; observacao: string | null; cameras: number };

const TOM: Record<CameraReal['status'], 'ok' | 'off' | 'atencao' | 'critico'> = { online: 'ok', offline: 'critico', conectando: 'atencao', desligada: 'off' };
const NOME: Record<CameraReal['status'], string> = { online: 'Online', offline: 'Offline', conectando: 'Conectando', desligada: 'Desligada' };

export function useCamerasReais() {
  const [cameras, setCameras] = useState<CameraReal[] | null>(null);
  const carregar = useCallback(async () => {
    const j = await api<{ cameras: CameraReal[] }>('/api/fundac/cameras');
    if (j.cameras) setCameras(j.cameras);
  }, []);
  useEffect(() => { void carregar(); }, [carregar]);
  useEvento((e) => { if (e.tipo === 'camera') void carregar(); });
  // estado muda também sem evento (q/s): atualiza de tempos em tempos
  useEffect(() => { const t = setInterval(carregar, 15000); return () => clearInterval(t); }, [carregar]);
  return { cameras, carregar };
}

/** Vídeo MJPEG com a marcação da IA; reabre sozinho se a conexão cair. */
export function VideoAoVivo({ cam, largura = 640 }: { cam: CameraReal; largura?: number }) {
  const [chave, setChave] = useState(0);
  const [falhou, setFalhou] = useState(false);
  const ativo = cam.ligada && cam.status === 'online';
  useEffect(() => { setFalhou(false); }, [cam.status, cam.ligada]);
  if (!ativo || falhou) {
    return (
      <div className="fx-video-vazio">
        <span>{!cam.ligada ? 'Desligada' : cam.status === 'offline' ? 'Offline · tentando reconectar sozinho' : cam.status === 'conectando' ? 'Conectando…' : 'Sem imagem'}</span>
        {falhou && <button type="button" onClick={() => { setFalhou(false); setChave((k) => k + 1); }}>Tentar de novo</button>}
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- MJPEG com a marcação da IA (pessoas e veículos)
    <img key={chave} className="fx-video-real" src={`/api/fundac/cameras/${cam.id}/ao-vivo?w=${largura}&k=${chave}`} alt={`Câmera ${cam.nome} ao vivo, com a marcação da IA`} onError={() => setFalhou(true)} />
  );
}

function MedidaServidor() {
  type Estado = {
    aoVivo: boolean; vps?: { cpu_pct: number; mem_pct: number; mem_total_gb: number; mem_usada_gb: number; nucleos: number }; vps_limite_pct?: number;
    vps_historico?: [number, number, number][]; cpu_pct?: number; mem_mb?: number; limite_cpu?: number | null;
    cameras?: { id: number; nome: string; teste: boolean; online: boolean; fps_alvo: number; fps_analisado: number; inferencia_ms: number | null }[];
  };
  const [e, setE] = useState<Estado | null>(null);
  useEffect(() => {
    const ler = async () => setE(await api<Estado>('/api/fundac/motor'));
    void ler();
    const t = setInterval(ler, 5000);
    return () => clearInterval(t);
  }, []);
  if (!e) return null;
  const lim = e.vps_limite_pct ?? 70;
  const hist = (e.vps_historico ?? []).slice(-120);
  const graf = (i: 1 | 2) => hist.map((h, k) => `${(k / Math.max(1, hist.length - 1)) * 300},${60 - (h[i] / 100) * 60}`).join(' ');
  return (
    <Caixa titulo="Servidor de IA · uso da VPS (só administrador)" acao={<Status tom={e.aoVivo ? 'ciano' : 'off'}>{e.aoVivo ? 'Ao vivo' : 'Motor fora do ar'}</Status>}>
      {e.vps ? (
        <div className="fx-medida">
          <div className="barras">
            {([['Processador da VPS', e.vps.cpu_pct, `${e.vps.nucleos} núcleos`], ['Memória da VPS', e.vps.mem_pct, `${e.vps.mem_usada_gb} de ${e.vps.mem_total_gb} GB`]] as const).map(([rot, v, det]) => (
              <div key={rot} className="barra-linha">
                <div className="rot"><span>{rot}</span><b className="num" style={{ color: v > lim ? 'var(--critico)' : undefined }}>{v.toFixed(0)}%</b></div>
                <div className="barra"><span style={{ width: `${Math.min(100, v)}%`, background: v > lim ? 'var(--critico)' : undefined }} /><i style={{ left: `${lim}%` }} title={`Limite de ${lim}%`} /></div>
                <div className="det">{det} · limite {lim}%</div>
              </div>
            ))}
            <div className="det">Motor de IA: {e.cpu_pct?.toFixed(0)}% de 1 núcleo (limite {e.limite_cpu ?? '—'} núcleo) · {e.mem_mb} MB de memória</div>
          </div>
          {hist.length > 2 && (
            <div className="grafico">
              <svg viewBox="0 0 300 60" preserveAspectRatio="none" aria-label="Uso da VPS na última hora">
                <line x1="0" x2="300" y1={60 - (lim / 100) * 60} y2={60 - (lim / 100) * 60} className="limite" />
                <polyline points={graf(1)} className="cpu" />
                <polyline points={graf(2)} className="mem" />
              </svg>
              <div className="det"><span className="cpu">▬</span> processador <span className="mem">▬</span> memória · últimos {Math.round((hist[hist.length - 1][0] - hist[0][0]) / 60)} min</div>
            </div>
          )}
          <table className="fx-tabela">
            <thead><tr><th>Câmera</th><th>Situação</th><th>Quadros analisados</th><th>Tempo da IA por quadro</th></tr></thead>
            <tbody>
              {(e.cameras ?? []).map((c) => (
                <tr key={c.id}><td>{c.nome}{c.teste ? ' · teste' : ''}</td><td>{c.online ? 'Online' : 'Offline'}</td><td className="num">{c.fps_analisado.toFixed(1)} de {c.fps_alvo} por segundo</td><td className="num">{c.inferencia_ms ? `${c.inferencia_ms.toFixed(0)} ms` : '—'}</td></tr>
              ))}
              {!e.cameras?.length && <tr><td colSpan={4}>Nenhuma câmera ligada.</td></tr>}
            </tbody>
          </table>
          <p className="det">Se o processador ou a memória da VPS passar de {lim}% por 20 segundos, o motor desliga sozinho a câmera ligada por último.</p>
        </div>
      ) : (
        <p className="det">Sem medida ainda.</p>
      )}
    </Caixa>
  );
}

function Videos({ videos, recarregar }: { videos: Video[]; recarregar: () => void }) {
  const arquivo = useRef<HTMLInputElement>(null);
  const [meta, setMeta] = useState({ titulo: '', origem: '', licenca: '', autor: '' });
  const [progresso, setProgresso] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const enviar = () => {
    const f = arquivo.current?.files?.[0];
    if (!f) { setMsg('Escolha o arquivo do vídeo.'); return; }
    const x = new XMLHttpRequest();
    x.open('POST', '/api/fundac/videos');
    x.setRequestHeader('X-Nome', encodeURIComponent(f.name));
    if (meta.titulo) x.setRequestHeader('X-Titulo', encodeURIComponent(meta.titulo));
    if (meta.origem) x.setRequestHeader('X-Origem', encodeURIComponent(meta.origem));
    if (meta.licenca) x.setRequestHeader('X-Licenca', encodeURIComponent(meta.licenca));
    if (meta.autor) x.setRequestHeader('X-Autor', encodeURIComponent(meta.autor));
    x.upload.onprogress = (ev) => ev.lengthComputable && setProgresso(Math.round((ev.loaded / ev.total) * 100));
    x.onload = () => {
      setProgresso(null);
      const j = JSON.parse(x.responseText || '{}') as { erro?: string };
      if (x.status >= 400) setMsg(j.erro ?? 'Não foi possível enviar.');
      else { setMsg('Vídeo enviado e convertido.'); setMeta({ titulo: '', origem: '', licenca: '', autor: '' }); if (arquivo.current) arquivo.current.value = ''; recarregar(); }
    };
    x.onerror = () => { setProgresso(null); setMsg('A conexão caiu durante o envio.'); };
    setMsg('');
    setProgresso(0);
    x.send(f);
  };
  const apagar = async (v: Video) => {
    if (!confirm(`Apagar o vídeo "${v.nome}"?`)) return;
    const j = await api(`/api/fundac/videos/${v.id}`, 'DELETE');
    if (j.erro) alert(j.erro); else recarregar();
  };
  return (
    <Caixa titulo="Vídeos de teste">
      <table className="fx-tabela">
        <thead><tr><th>Vídeo</th><th>Duração</th><th>Tamanho</th><th>Origem e licença</th><th /></tr></thead>
        <tbody>
          {videos.map((v) => (
            <tr key={v.id}>
              <td>{v.nome}{v.observacao ? <div className="det">{v.observacao}</div> : null}</td>
              <td className="num">{v.duracao_s ? `${Math.round(v.duracao_s)} s` : '—'}</td>
              <td className="num">{v.largura}×{v.altura}</td>
              <td>{v.origem ? <a href={v.origem} target="_blank" rel="noreferrer">{v.origem.replace(/^https?:\/\/(www\.)?/, '').slice(0, 40)}</a> : '—'}<div className="det">{[v.licenca, v.autor && `autor: ${v.autor}`].filter(Boolean).join(' · ')}</div></td>
              <td>{v.cameras === 0 && <button type="button" className="fx-texto-btn" onClick={() => apagar(v)}>Apagar</button>}</td>
            </tr>
          ))}
          {!videos.length && <tr><td colSpan={5}>Nenhum vídeo enviado.</td></tr>}
        </tbody>
      </table>
      <div className="fx-form-real">
        <h3>Enviar vídeo</h3>
        <input ref={arquivo} type="file" accept="video/*" aria-label="Arquivo do vídeo" />
        <div className="linha">
          <input placeholder="Título (opcional)" value={meta.titulo} onChange={(e) => setMeta({ ...meta, titulo: e.target.value })} />
          <input placeholder="Link de origem" value={meta.origem} onChange={(e) => setMeta({ ...meta, origem: e.target.value })} />
        </div>
        <div className="linha">
          <input placeholder="Licença (ex.: Pexels License, uso comercial livre)" value={meta.licenca} onChange={(e) => setMeta({ ...meta, licenca: e.target.value })} />
          <input placeholder="Autor" value={meta.autor} onChange={(e) => setMeta({ ...meta, autor: e.target.value })} />
        </div>
        <button type="button" className="fx-btn primario" disabled={progresso !== null} onClick={enviar}>{progresso !== null ? (progresso < 100 ? `Enviando ${progresso}%` : 'Convertendo…') : 'Enviar vídeo'}</button>
        {msg && <p className="det">{msg}</p>}
        <p className="det">O vídeo é convertido para até 1280 px e 15 quadros por segundo. Vídeo em pé tem o centro recortado em 16:9.</p>
      </div>
    </Caixa>
  );
}

function NovaCamera({ teste, videos, aoCriar }: { teste: boolean; videos: Video[]; aoCriar: () => void }) {
  const [f, setF] = useState({ nome: '', area: '', codigo_plano: '', endereco: '', video_id: '' });
  const [msg, setMsg] = useState('');
  const salvar = async () => {
    const corpo = teste ? { nome: f.nome, area: f.area, codigo_plano: f.codigo_plano, fonte: 'video', video_id: Number(f.video_id), ligada: false } : { nome: f.nome, area: f.area, codigo_plano: f.codigo_plano, fonte: 'rtsp', endereco: f.endereco, ligada: true };
    const j = await api('/api/fundac/cameras', 'POST', corpo);
    if (j.erro) { setMsg(j.erro); return; }
    setF({ nome: '', area: '', codigo_plano: '', endereco: '', video_id: '' });
    setMsg(teste ? 'Câmera de teste cadastrada (desligada). Ligue-a na lista.' : 'Câmera cadastrada.');
    aoCriar();
  };
  return (
    <Caixa titulo={teste ? 'Nova câmera de vídeo de teste' : 'Nova câmera'}>
      <div className="fx-form-real">
        <div className="linha">
          <input placeholder="Nome (ex.: Portão 02 · entrada)" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />
          <input placeholder="Área (ex.: Portões, Estacionamento)" value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} />
        </div>
        <div className="linha">
          <select value={f.codigo_plano} onChange={(e) => setF({ ...f, codigo_plano: e.target.value })} aria-label="Câmera do plano">
            <option value="">Câmera do plano (opcional)</option>
            {(PLANO as { codigo: string; local: string | null }[]).map((c) => <option key={c.codigo} value={c.codigo}>{c.codigo} · {c.local}</option>)}
          </select>
          {teste ? (
            <select value={f.video_id} onChange={(e) => setF({ ...f, video_id: e.target.value })} aria-label="Vídeo">
              <option value="">Escolha o vídeo</option>
              {videos.map((v) => <option key={v.id} value={v.id}>{v.nome}</option>)}
            </select>
          ) : (
            <input type="password" autoComplete="off" placeholder="Endereço do vídeo (rtsp://…) — fica protegido" value={f.endereco} onChange={(e) => setF({ ...f, endereco: e.target.value })} />
          )}
        </div>
        <button type="button" className="fx-btn primario" onClick={salvar}>Cadastrar</button>
        {msg && <p className="det">{msg}</p>}
        {!teste && <p className="det">O endereço e a senha ficam cifrados no banco. Não aparecem na tela, no código nem nos registros.</p>}
      </div>
    </Caixa>
  );
}

export function CamerasReal() {
  const modo = useModo();
  const perfil = usePerfil();
  const admin = perfil === 'admin';
  const teste = modo === 'teste';
  const { cameras, carregar } = useCamerasReais();
  const [videos, setVideos] = useState<Video[]>([]);
  const [aberta, setAberta] = useState<number | null>(null);
  const [aviso, setAviso] = useState('');
  const [cerca, setCerca] = useState<number | null>(null);
  const [fogo, setFogo] = useState<number | null>(null);
  const carregarVideos = useCallback(async () => {
    if (!admin) return;
    const j = await api<{ videos: Video[] }>('/api/fundac/videos');
    if (j.videos) setVideos(j.videos);
  }, [admin]);
  useEffect(() => { void carregarVideos(); }, [carregarVideos]);
  useEvento((e) => { if (e.tipo === 'camera' && e.motivo) setAviso(e.motivo); });

  const alternar = async (c: CameraReal) => {
    const j = await api<{ desligadas?: number[] }>(`/api/fundac/cameras/${c.id}`, 'PATCH', { ligada: !c.ligada });
    if (j.erro) setAviso(j.erro);
    else if (j.desligadas?.length) setAviso('Só um vídeo de teste fica ligado por vez: o que estava ligado foi desligado.');
    await carregar();
  };
  const placas = async (c: CameraReal, corpo: { leitura_placas?: boolean; sentido_placas?: string | null }) => {
    const j = await api(`/api/fundac/cameras/${c.id}`, 'PATCH', corpo);
    if (j.erro) setAviso(j.erro);
    await carregar();
  };
  const apagar = async (c: CameraReal) => {
    if (!confirm(`Apagar a câmera "${c.nome}"? Os alertas dela continuam no histórico.`)) return;
    await api(`/api/fundac/cameras/${c.id}`, 'DELETE');
    await carregar();
  };
  const lista = cameras ?? [];
  const online = lista.filter((c) => c.status === 'online').length;
  return (
    <Pagina titulo="Câmeras" sub={`${teste ? 'Modo Teste · vídeos de teste' : 'Modo Real'} · ${lista.length} cadastrada(s) · ${online} online · plano: 145 câmeras com IA (88 novas + 57 aproveitadas)`} item="cameras">
      {aviso && <div className="fx-aviso-real" role="status">{aviso} <button type="button" className="fx-texto-btn" onClick={() => setAviso('')}>Fechar</button></div>}
      {admin && <MedidaServidor />}
      {cameras === null ? (
        <p className="det">Carregando…</p>
      ) : !lista.length ? (
        <div className="fx-vazio-real"><strong>Nenhuma câmera {teste ? 'de teste' : 'real'} cadastrada.</strong><p>{teste ? 'Envie um vídeo e cadastre uma câmera de teste abaixo.' : 'As câmeras da feira aparecem aqui quando forem instaladas e cadastradas.'}</p></div>
      ) : (
        <div className="fx-grade-real">
          {lista.map((c) => (
            <div key={c.id} className={`fx-cam-real${aberta === c.id ? ' aberta' : ''}`}>
              <div className="cab">
                <div>
                  <div className="nome">{c.nome}</div>
                  <div className="det">{[c.area, c.codigo_plano && `plano ${c.codigo_plano}`, c.teste ? `Vídeo de teste${c.video_nome ? `: ${c.video_nome}` : ''}` : c.tem_endereco ? 'endereço configurado' : 'sem endereço'].filter(Boolean).join(' · ')}</div>
                </div>
                <Status tom={TOM[c.status]}>{NOME[c.status]}{c.status === 'online' && c.fps ? ` · ${c.fps.toFixed(1)} q/s` : ''}</Status>
              </div>
              <button type="button" className="tela" onClick={() => setAberta(aberta === c.id ? null : c.id)} aria-label={aberta === c.id ? 'Diminuir' : 'Ampliar'}>
                <VideoAoVivo cam={c} largura={aberta === c.id ? 1280 : 640} />
              </button>
              <div className="fx-acoes-txt">
                {admin && <button type="button" className={c.ligada ? '' : 'forte'} onClick={() => alternar(c)}>{c.ligada ? 'Desligar' : 'Ligar'}</button>}
                <button type="button" onClick={() => setCerca(c.id)}>Cerca digital</button>
                {(admin || c.deteccao_fogo) && <button type="button" onClick={() => setFogo(c.id)}>Fumaça e fogo{c.deteccao_fogo ? ' · ligado' : ''}</button>}
                {admin && <button type="button" onClick={() => apagar(c)}>Apagar</button>}
              </div>
              {admin && (
                <div className="fx-acoes-txt fx-placas-cam">
                  <label><input type="checkbox" checked={!!c.leitura_placas} onChange={(e) => placas(c, { leitura_placas: e.target.checked })} /> Ler placas</label>
                  {c.leitura_placas && (
                    <select aria-label="Sentido das passagens" value={c.sentido_placas ?? ''} onChange={(e) => placas(c, { sentido_placas: e.target.value || null })}>
                      <option value="">Sem entrada/saída</option>
                      <option value="entrada">Câmera de entrada</option>
                      <option value="saida">Câmera de saída</option>
                    </select>
                  )}
                </div>
              )}
              {!admin && c.leitura_placas && <div className="det">Lê placas{c.sentido_placas ? ` · ${c.sentido_placas === 'entrada' ? 'entrada' : 'saída'}` : ''}</div>}
            </div>
          ))}
        </div>
      )}
      {fogo !== null && lista.find((c) => c.id === fogo) && (
        <FogoCamera cam={lista.find((c) => c.id === fogo)!} podeEditar={admin} fechar={() => setFogo(null)} aoMudar={carregar} />
      )}
      {cerca !== null && lista.find((c) => c.id === cerca) && (
        <CercaDigital cam={lista.find((c) => c.id === cerca)!} podeEditar={admin} fechar={() => setCerca(null)} />
      )}
      {teste && <p className="det" style={{ marginTop: 8 }}>Só um vídeo de teste fica ligado por vez. Ao ligar um, o outro desliga. A marcação (caixas com número) é feita pela IA em cada quadro analisado.</p>}
      {admin && <NovaCamera teste={teste} videos={videos} aoCriar={carregar} />}
      {admin && teste && <Videos videos={videos} recarregar={carregarVideos} />}
    </Pagina>
  );
}
