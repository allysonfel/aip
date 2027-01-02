'use client';

// Fumaça e fogo (etapa 5) de uma câmera: ligar/desligar, segundos de sinal contínuo antes do alerta
// e áreas de ignorar (ex.: a chapa de uma barraca de comida). Fogo dentro de uma área de ignorar NÃO gera alerta.
// Desenho igual ao da cerca digital: toque para pôr os pontos, arraste para ajustar.
import { useEffect, useRef, useState, type PointerEvent as PE } from 'react';
import type { Ponto } from '@/lib/fundac/cerca';
import { api } from './comum';
import type { CameraReal } from './CamerasReal';

export type AreaIgnorar = { nome: string; poligono: Ponto[] };
export const AVISO_FOGO = 'Apoio à segurança. Não substitui alarme de incêndio, extintores nem brigada.';
export const AVISO_IGNORAR = 'Atenção: fogo ou fumaça dentro de uma área de ignorar NÃO gera alerta. Use só onde há fogo ou vapor normal (chapa, churrasqueira, panela) e desenhe o menor espaço possível.';
const SEGUNDOS = [3, 5, 8, 10, 15, 20, 30];

export function FogoCamera({ cam, podeEditar, fechar, aoMudar }: { cam: CameraReal; podeEditar: boolean; fechar: () => void; aoMudar: () => void }) {
  const [areas, setAreas] = useState<AreaIgnorar[]>(cam.fogo_ignorar ?? []);
  const [r, setR] = useState<AreaIgnorar | null>(null);
  const [tam, setTam] = useState<{ w: number; h: number } | null>(null);
  const [semImagem, setSemImagem] = useState(false);
  const [versao, setVersao] = useState(() => Date.now());
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');
  const [salvando, setSalvando] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const arrasto = useRef<number | null>(null);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') (r ? setR(null) : fechar()); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [r, fechar]);

  const mudar = async (corpo: Record<string, unknown>, msg?: string) => {
    setErro('');
    setOk('');
    setSalvando(true);
    const j = await api(`/api/fundac/cameras/${cam.id}`, 'PATCH', corpo);
    setSalvando(false);
    if (j.erro) { setErro(j.erro); return false; }
    if (msg) setOk(msg);
    aoMudar();
    return true;
  };

  const ponto = (e: PE): Ponto => {
    const b = svg.current!.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width));
    const y = Math.min(1, Math.max(0, (e.clientY - b.top) / b.height));
    return [Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000];
  };
  const baixo = (e: PE<SVGSVGElement>) => {
    if (!r) return;
    e.preventDefault();
    const v = (e.target as SVGElement).getAttribute('data-v');
    svg.current?.setPointerCapture(e.pointerId);
    if (v !== null) arrasto.current = Number(v);
    else if (r.poligono.length < 24) setR({ ...r, poligono: [...r.poligono, ponto(e)] });
  };
  const mover = (e: PE<SVGSVGElement>) => {
    if (!r || arrasto.current === null) return;
    const i = arrasto.current;
    const p = ponto(e);
    setR((a) => (a ? { ...a, poligono: a.poligono.map((q, k) => (k === i ? p : q)) } : a));
  };
  const soltar = () => { arrasto.current = null; };

  const salvarArea = async () => {
    if (!r) return;
    if (r.poligono.length < 3) return setErro('Toque na imagem para marcar pelo menos 3 pontos.');
    const nova = [...areas, { nome: r.nome.trim() || `Área ${areas.length + 1}`, poligono: r.poligono }];
    if (await mudar({ fogo_ignorar: nova }, 'Área de ignorar salva. Fogo ou fumaça dentro dela não gera alerta.')) { setAreas(nova); setR(null); }
  };
  const excluir = async (i: number) => {
    if (!confirm(`Excluir a área de ignorar "${areas[i].nome}"? A partir de agora, fogo ali volta a gerar alerta.`)) return;
    const nova = areas.filter((_, k) => k !== i);
    if (await mudar({ fogo_ignorar: nova }, 'Área excluída.')) setAreas(nova);
  };

  const w = tam?.w ?? 960;
  const h = tam?.h ?? 540;
  const raio = Math.max(w, h) * 0.013;
  const toque = Math.max(w, h) * 0.035;
  const pts = (p: Ponto[]) => p.map(([x, y]) => `${x * w},${y * h}`).join(' ');
  const src = `/api/fundac/cameras/${cam.id}/quadro?cru=1&t=${versao}`;

  return (
    <div className="fx-cerca" role="dialog" aria-modal="true" aria-label={`Fumaça e fogo · ${cam.nome}`}>
      <div className="fx-cerca-cab">
        <div>
          <strong>Fumaça e fogo</strong>
          <span>{cam.nome}{cam.teste ? ' · Vídeo de teste' : ''}</span>
        </div>
        <div className="fx-acoes-txt">
          <button type="button" onClick={() => { setSemImagem(false); setVersao(Date.now()); }}>Atualizar imagem</button>
          <button type="button" onClick={fechar}>Fechar</button>
        </div>
      </div>
      <div className="fx-cerca-corpo">
        <div className="fx-cerca-tela">
          {semImagem ? (
            <div className="fx-video-vazio"><span>Sem imagem desta câmera ainda. Ligue a câmera por alguns segundos para guardar a imagem atual.</span></div>
          ) : (
            <div className="fx-cerca-img" style={{ aspectRatio: `${w} / ${h}` }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- imagem atual da câmera (só para quem está logado) */}
              <img key={src} src={src} alt={`Imagem atual da câmera ${cam.nome}`} draggable={false}
                onLoad={(e) => { const i = e.currentTarget; if (i.naturalWidth) setTam({ w: i.naturalWidth, h: i.naturalHeight }); }}
                onError={() => setSemImagem(true)} />
              <svg ref={svg} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={r ? 'editando' : ''}
                onPointerDown={baixo} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}>
                {areas.map((a, i) => (
                  <g key={i} className="area inativa">
                    <polygon points={pts(a.poligono)} />
                    <text x={Math.min(...a.poligono.map((p) => p[0])) * w + 6} y={Math.min(...a.poligono.map((p) => p[1])) * h + 18} style={{ fontSize: Math.max(12, w * 0.016) }}>{a.nome} (ignorada)</text>
                  </g>
                ))}
                {r && (
                  <g className="rascunho">
                    {r.poligono.length >= 2 && <polygon points={pts(r.poligono)} />}
                    {r.poligono.map(([x, y], i) => (
                      <g key={i}>
                        <circle cx={x * w} cy={y * h} r={raio} className="vertice" />
                        <circle cx={x * w} cy={y * h} r={toque} data-v={i} className="toque" />
                      </g>
                    ))}
                  </g>
                )}
              </svg>
            </div>
          )}
          <p className="fx-aviso-fogo">{AVISO_FOGO} Só avisa no painel: não liga para ninguém e não aciona sirene.</p>
        </div>

        <div className="fx-cerca-lado">
          <div className="fx-form-real fx-cerca-form">
            <label className="fx-check">
              <input type="checkbox" checked={!!cam.deteccao_fogo} disabled={!podeEditar || salvando}
                onChange={(e) => mudar({ deteccao_fogo: e.target.checked }, e.target.checked ? 'Detecção de fumaça e fogo ligada nesta câmera.' : 'Detecção de fumaça e fogo desligada nesta câmera.')} />
              Detectar fumaça e fogo nesta câmera
            </label>
            <label>Alertar quando o sinal continuar por
              <select value={cam.fogo_segundos ?? 5} disabled={!podeEditar || salvando} onChange={(e) => mudar({ fogo_segundos: Number(e.target.value) }, 'Tempo salvo.')}>
                {SEGUNDOS.map((s) => <option key={s} value={s}>{s} segundos{s === 5 ? ' (padrão)' : ''}</option>)}
              </select>
            </label>
            <p className="det">Menos segundos avisa antes, mas erra mais (vapor, faróis, reflexos). A IA olha 1 imagem por segundo.</p>
          </div>
          <div className="fx-aviso-real" role="note">{AVISO_IGNORAR}</div>
          {r ? (
            <div className="fx-form-real fx-cerca-form">
              <p className="det">{r.poligono.length < 3 ? 'Toque na imagem para marcar os cantos da área (pelo menos 3).' : 'Arraste um ponto para ajustar.'}</p>
              <label>Nome<input value={r.nome} maxLength={60} onChange={(e) => setR({ ...r, nome: e.target.value })} placeholder="Ex.: Chapa da barraca 12" /></label>
              <div className="fx-acoes-txt">
                <button type="button" disabled={!r.poligono.length} onClick={() => setR({ ...r, poligono: r.poligono.slice(0, -1) })}>Desfazer ponto</button>
                <button type="button" disabled={!r.poligono.length} onClick={() => setR({ ...r, poligono: [] })}>Limpar</button>
              </div>
              <div className="fx-acoes-txt">
                <button type="button" className="forte" disabled={salvando} onClick={salvarArea}>{salvando ? 'Salvando…' : 'Salvar área de ignorar'}</button>
                <button type="button" onClick={() => { setR(null); setErro(''); }}>Cancelar</button>
              </div>
            </div>
          ) : (
            <>
              {podeEditar && <button type="button" className="fx-btn primario" onClick={() => { setErro(''); setOk(''); setR({ nome: `Área ${areas.length + 1}`, poligono: [] }); }}>Nova área de ignorar</button>}
              {!areas.length ? <p className="det">Nenhuma área de ignorar. Toda a imagem é analisada.</p> : (
                <ul className="fx-cerca-lista">
                  {areas.map((a, i) => (
                    <li key={i}>
                      <div className="l1"><span className="c inativa" /><strong>{a.nome}</strong><span className="det">Fogo aqui não gera alerta</span></div>
                      {podeEditar && <div className="fx-acoes-txt"><button type="button" onClick={() => excluir(i)}>Excluir</button></div>}
                    </li>
                  ))}
                </ul>
              )}
              {!podeEditar && <p className="det">Só o administrador muda estas opções.</p>}
            </>
          )}
          {ok && <div className="fx-ok-real">{ok}</div>}
          {erro && <div className="fx-erro-real">{erro}</div>}
        </div>
      </div>
    </div>
  );
}
