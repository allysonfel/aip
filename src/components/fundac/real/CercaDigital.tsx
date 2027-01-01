'use client';

// Cerca digital: desenhar as áreas de uma câmera sobre a imagem atual.
// Toque (ou clique) para pôr os pontos; arraste um ponto para ajustar; arraste o "+" do meio de um
// lado para criar um ponto ali. Funciona com dedo (iPhone) e mouse. Várias áreas por câmera.
import { useCallback, useEffect, useRef, useState, type PointerEvent as PE } from 'react';
import {
  areaDistante, DIAS_CURTOS, DIAS_NOMES, NOME_ALVO, noHorario, textoHorario,
  type Alvo, type AreaCerca, type Escala, type Ponto,
} from '@/lib/fundac/cerca';
import { api } from './comum';
import type { CameraReal } from './CamerasReal';
import { useEvento } from './eventos';

type Rascunho = {
  id: number | null; nome: string; poligono: Ponto[]; alvo: Alvo; dias: number[];
  diaTodo: boolean; hora_inicio: string; hora_fim: string; tempo_min_s: string; ativa: boolean;
};

const NOVO: Rascunho = { id: null, nome: '', poligono: [], alvo: 'pessoa', dias: [0, 1, 2, 3, 4, 5, 6], diaTodo: true, hora_inicio: '22:00', hora_fim: '05:00', tempo_min_s: '2', ativa: true };
const AVISO_DISTANTE = 'Área distante, a detecção pode falhar';

function estadoArea(a: AreaCerca): { cls: 'normal' | 'inativa'; texto: string } {
  if (!a.ativa) return { cls: 'inativa', texto: 'Pausada' };
  if (!noHorario(a)) return { cls: 'inativa', texto: 'Fora do horário agora' };
  return { cls: 'normal', texto: 'Valendo agora' };
}

export function CercaDigital({ cam, podeEditar, fechar }: { cam: CameraReal; podeEditar: boolean; fechar: () => void }) {
  const [areas, setAreas] = useState<AreaCerca[] | null>(null);
  const [escala, setEscala] = useState<Escala | null>(null);
  const [tam, setTam] = useState<{ w: number; h: number } | null>(null);
  const [semImagem, setSemImagem] = useState(false);
  const [versao, setVersao] = useState(() => Date.now());
  const [aoVivo, setAoVivo] = useState(false);
  const [r, setR] = useState<Rascunho | null>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const arrasto = useRef<number | null>(null);

  const carregar = useCallback(async () => {
    const j = await api<{ areas: AreaCerca[] }>(`/api/fundac/areas?camera=${cam.id}`);
    if (j.areas) setAreas(j.areas);
    const e = await api<Escala>(`/api/fundac/cameras/${cam.id}/escala`);
    if (!e.erro) setEscala(e);
  }, [cam.id]);
  useEffect(() => { void carregar(); }, [carregar]);
  useEvento((e) => { if (e.tipo === 'areas' && e.camera === cam.id && !r) void carregar(); });
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') (r ? setR(null) : fechar()); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [r, fechar]);

  const ponto = (e: PE): Ponto => {
    const b = svg.current!.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width));
    const y = Math.min(1, Math.max(0, (e.clientY - b.top) / b.height));
    return [Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000];
  };
  const baixo = (e: PE<SVGSVGElement>) => {
    if (!r) return;
    e.preventDefault();
    const alvo = e.target as SVGElement;
    const v = alvo.getAttribute('data-v');
    const m = alvo.getAttribute('data-m');
    svg.current?.setPointerCapture(e.pointerId);
    if (v !== null) {
      arrasto.current = Number(v);
      setSel(Number(v));
    } else if (m !== null) {
      const i = Number(m) + 1;
      const p = ponto(e);
      setR({ ...r, poligono: [...r.poligono.slice(0, i), p, ...r.poligono.slice(i)] });
      arrasto.current = i;
      setSel(i);
    } else if (r.poligono.length < 24) {
      setR({ ...r, poligono: [...r.poligono, ponto(e)] });
      setSel(r.poligono.length);
    }
  };
  const mover = (e: PE<SVGSVGElement>) => {
    if (!r || arrasto.current === null) return;
    const i = arrasto.current;
    const p = ponto(e);
    setR((atual) => (atual ? { ...atual, poligono: atual.poligono.map((q, k) => (k === i ? p : q)) } : atual));
  };
  const soltar = () => { arrasto.current = null; };

  const editar = (a: AreaCerca) => {
    setErro('');
    setSel(null);
    setAoVivo(false);
    setR({
      id: a.id, nome: a.nome, poligono: a.poligono, alvo: a.alvo, dias: a.dias, diaTodo: !a.hora_inicio,
      hora_inicio: a.hora_inicio ?? '22:00', hora_fim: a.hora_fim ?? '05:00', tempo_min_s: String(a.tempo_min_s), ativa: a.ativa,
    });
  };
  const salvar = async () => {
    if (!r) return;
    setErro('');
    if (r.poligono.length < 3) return setErro('Toque na imagem para marcar pelo menos 3 pontos.');
    setSalvando(true);
    const corpo = {
      camera_id: cam.id, nome: r.nome, poligono: r.poligono, alvo: r.alvo, dias: r.dias, ativa: r.ativa,
      hora_inicio: r.diaTodo ? null : r.hora_inicio, hora_fim: r.diaTodo ? null : r.hora_fim, tempo_min_s: r.tempo_min_s === '' ? 2 : Number(r.tempo_min_s.replace(',', '.')),
    };
    const j = r.id ? await api(`/api/fundac/areas/${r.id}`, 'PATCH', corpo) : await api('/api/fundac/areas', 'POST', corpo);
    setSalvando(false);
    if (j.erro) return setErro(j.erro);
    setR(null);
    await carregar();
  };
  const pausar = async (a: AreaCerca) => {
    const j = await api(`/api/fundac/areas/${a.id}`, 'PATCH', { ativa: !a.ativa });
    if (j.erro) setErro(j.erro);
    await carregar();
  };
  const excluir = async (a: AreaCerca) => {
    if (!confirm(`Excluir a área "${a.nome}"? Os alertas dela continuam no histórico.`)) return;
    const j = await api(`/api/fundac/areas/${a.id}`, 'DELETE');
    if (j.erro) setErro(j.erro);
    await carregar();
  };

  const w = tam?.w ?? 960;
  const h = tam?.h ?? 540;
  const raio = Math.max(w, h) * 0.013;
  const toque = Math.max(w, h) * 0.035; // área de toque maior que o ponto (dedo)
  const distanteRascunho = r && r.poligono.length >= 3 ? areaDistante(r.poligono, escala).distante : false;
  const pts = (p: Ponto[]) => p.map(([x, y]) => `${x * w},${y * h}`).join(' ');
  const online = cam.ligada && cam.status === 'online';
  const src = aoVivo && online ? `/api/fundac/cameras/${cam.id}/ao-vivo?w=1280` : `/api/fundac/cameras/${cam.id}/quadro?cru=1&t=${versao}`;

  return (
    <div className="fx-cerca" role="dialog" aria-modal="true" aria-label={`Cerca digital · ${cam.nome}`}>
      <div className="fx-cerca-cab">
        <div>
          <strong>Cerca digital</strong>
          <span>{cam.nome}{cam.teste ? ' · Vídeo de teste' : ''}</span>
        </div>
        <div className="fx-acoes-txt">
          {online && !r && <button type="button" onClick={() => setAoVivo((v) => !v)}>{aoVivo ? 'Ver imagem parada' : 'Ver ao vivo com a IA'}</button>}
          {!aoVivo && <button type="button" onClick={() => { setSemImagem(false); setVersao(Date.now()); }}>Atualizar imagem</button>}
          <button type="button" onClick={fechar}>Fechar</button>
        </div>
      </div>
      <div className="fx-cerca-corpo">
        <div className="fx-cerca-tela">
          {semImagem && !aoVivo ? (
            <div className="fx-video-vazio"><span>Sem imagem desta câmera ainda. Ligue a câmera por alguns segundos para guardar a imagem atual.</span></div>
          ) : (
            <div className="fx-cerca-img" style={{ aspectRatio: `${w} / ${h}` }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- imagem atual da câmera (só para quem está logado) */}
              <img key={src} src={src} alt={`Imagem atual da câmera ${cam.nome}`} draggable={false}
                onLoad={(e) => { const i = e.currentTarget; if (i.naturalWidth) setTam({ w: i.naturalWidth, h: i.naturalHeight }); }}
                onError={() => setSemImagem(true)} />
              <svg ref={svg} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={r ? 'editando' : ''}
                onPointerDown={baixo} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}>
                {!aoVivo && (areas ?? []).filter((a) => a.id !== r?.id).map((a) => (
                  <g key={a.id} className={`area ${estadoArea(a).cls}`}>
                    <polygon points={pts(a.poligono)} />
                    <text x={Math.min(...a.poligono.map((p) => p[0])) * w + 6} y={Math.min(...a.poligono.map((p) => p[1])) * h + 18} style={{ fontSize: Math.max(12, w * 0.016) }}>{a.nome}</text>
                  </g>
                ))}
                {r && (
                  <g className="rascunho">
                    {r.poligono.length >= 2 && <polygon points={pts(r.poligono)} />}
                    {r.poligono.length >= 3 && r.poligono.map((p, i) => {
                      const q = r.poligono[(i + 1) % r.poligono.length];
                      const mx = ((p[0] + q[0]) / 2) * w;
                      const my = ((p[1] + q[1]) / 2) * h;
                      return (
                        <g key={`m${i}`}>
                          <circle cx={mx} cy={my} r={raio * 0.75} className="meio" />
                          <circle cx={mx} cy={my} r={toque * 0.7} data-m={i} className="toque" />
                        </g>
                      );
                    })}
                    {r.poligono.map(([x, y], i) => (
                      <g key={`v${i}`}>
                        <circle cx={x * w} cy={y * h} r={raio} className={`vertice${sel === i ? ' sel' : ''}`} />
                        <circle cx={x * w} cy={y * h} r={toque} data-v={i} className="toque" />
                      </g>
                    ))}
                  </g>
                )}
              </svg>
            </div>
          )}
          <div className="fx-cerca-legenda">
            <span className="c normal" /> Normal <span className="c dentro" /> Alguém dentro no horário <span className="c inativa" /> Pausada ou fora do horário
            <span className="det">{aoVivo ? ' · as cores ao vivo são desenhadas pelo motor' : ' · no vídeo ao vivo a área fica vermelha quando há alguém dentro'}</span>
          </div>
        </div>

        <div className="fx-cerca-lado">
          {r ? (
            <div className="fx-form-real fx-cerca-form">
              <p className="det">{r.poligono.length < 3 ? 'Toque na imagem para marcar os cantos da área (pelo menos 3).' : 'Arraste um ponto para ajustar. Arraste o "+" no meio de um lado para criar um ponto.'}</p>
              {distanteRascunho && <div className="fx-aviso-real" role="alert">{AVISO_DISTANTE}</div>}
              <label>Nome da área<input value={r.nome} maxLength={60} onChange={(e) => setR({ ...r, nome: e.target.value })} placeholder="Ex.: Depósito fechado" /></label>
              <fieldset>
                <legend>Vale para</legend>
                <div className="fx-segmento">
                  {(['pessoa', 'veiculo', 'ambos'] as Alvo[]).map((a) => (
                    <button key={a} type="button" className={r.alvo === a ? 'ativo' : ''} aria-pressed={r.alvo === a} onClick={() => setR({ ...r, alvo: a })}>{a === 'ambos' ? 'Os dois' : NOME_ALVO[a]}</button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>Dias</legend>
                <div className="fx-dias">
                  {DIAS_CURTOS.map((d, i) => (
                    <button key={i} type="button" title={DIAS_NOMES[i]} aria-label={DIAS_NOMES[i]} aria-pressed={r.dias.includes(i)} className={r.dias.includes(i) ? 'ativo' : ''}
                      onClick={() => setR({ ...r, dias: r.dias.includes(i) ? r.dias.filter((x) => x !== i) : [...r.dias, i].sort() })}>{d}</button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>Horário (Recife)</legend>
                <label className="fx-check"><input type="checkbox" checked={r.diaTodo} onChange={(e) => setR({ ...r, diaTodo: e.target.checked })} /> O dia todo</label>
                {!r.diaTodo && (
                  <div className="fx-horas">
                    <label>Das<input type="time" value={r.hora_inicio} onChange={(e) => setR({ ...r, hora_inicio: e.target.value })} /></label>
                    <label>às<input type="time" value={r.hora_fim} onChange={(e) => setR({ ...r, hora_fim: e.target.value })} /></label>
                    {r.hora_fim < r.hora_inicio && <span className="det">Vira a noite: vale de {r.hora_inicio} até {r.hora_fim} do dia seguinte.</span>}
                  </div>
                )}
              </fieldset>
              <label>Tempo mínimo dentro (segundos)<input inputMode="decimal" value={r.tempo_min_s} onChange={(e) => setR({ ...r, tempo_min_s: e.target.value })} /></label>
              <label className="fx-check"><input type="checkbox" checked={!r.ativa} onChange={(e) => setR({ ...r, ativa: !e.target.checked })} /> Pausada</label>
              <div className="fx-acoes-txt">
                <button type="button" disabled={!r.poligono.length} onClick={() => { setR({ ...r, poligono: r.poligono.slice(0, -1) }); setSel(null); }}>Desfazer ponto</button>
                {sel !== null && sel < r.poligono.length && r.poligono.length > 3 && <button type="button" onClick={() => { setR({ ...r, poligono: r.poligono.filter((_, k) => k !== sel) }); setSel(null); }}>Remover ponto</button>}
                <button type="button" disabled={!r.poligono.length} onClick={() => { setR({ ...r, poligono: [] }); setSel(null); }}>Limpar</button>
              </div>
              {erro && <div className="fx-erro-real">{erro}</div>}
              <div className="fx-acoes-txt">
                <button type="button" className="forte" disabled={salvando} onClick={salvar}>{salvando ? 'Salvando…' : 'Salvar área'}</button>
                <button type="button" onClick={() => { setR(null); setErro(''); }}>Cancelar</button>
              </div>
            </div>
          ) : (
            <>
              {podeEditar && <button type="button" className="fx-btn primario" onClick={() => { setAoVivo(false); setErro(''); setSel(null); setR({ ...NOVO, nome: `Área ${(areas?.length ?? 0) + 1}` }); }}>Nova área</button>}
              {erro && <div className="fx-erro-real">{erro}</div>}
              {areas === null ? <p className="det">Carregando…</p> : !areas.length ? (
                <p className="det">Nenhuma área nesta câmera.{podeEditar ? ' Toque em "Nova área" e marque os cantos na imagem.' : ''}</p>
              ) : (
                <ul className="fx-cerca-lista">
                  {areas.map((a) => {
                    const est = estadoArea(a);
                    return (
                      <li key={a.id}>
                        <div className="l1"><span className={`c ${est.cls}`} /><strong>{a.nome}</strong><span className="det">{est.texto}</span></div>
                        <div className="det">{NOME_ALVO[a.alvo]} · {textoHorario(a)} · mínimo {String(a.tempo_min_s).replace('.', ',')} s dentro</div>
                        {a.distante && <div className="fx-aviso-real">{AVISO_DISTANTE}</div>}
                        <div className="det">Mudada por {a.atualizado_por ?? '—'} em {new Date(a.atualizado_em).toLocaleString('pt-BR', { timeZone: 'America/Recife', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</div>
                        {podeEditar && (
                          <div className="fx-acoes-txt">
                            <button type="button" onClick={() => editar(a)}>Editar</button>
                            <button type="button" onClick={() => pausar(a)}>{a.ativa ? 'Pausar' : 'Reativar'}</button>
                            <button type="button" onClick={() => excluir(a)}>Excluir</button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
              {!podeEditar && <p className="det">Só o administrador cria ou muda áreas.</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
