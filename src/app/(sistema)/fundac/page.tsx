'use client';

// Mapa tático (tela inicial): indicadores, mapa tático (MapLibre), fila de alertas, denúncias e miniaturas.
import { MapaReal } from '@/components/fundac/real/MapaReal';
import { useModo } from '@/components/fundac/Shell';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePerfil, useTema } from '@/components/fundac/Shell';
import MapaGL, { type Visao } from '@/components/fundac/MapaTatico';
import { pode } from '@/components/fundac/perfis';
import { IcImagem, IcSeta } from '@/components/fundac/Icones';
import { Relogio, Status, VideoVazio, corGravidade, n, nomeGravidade } from '@/components/fundac/ui';
import { CAMERAS, DENUNCIAS, FILA_ALERTAS, GRAVIDADES, INDICADORES } from '@/lib/fundac/dados';

const VISOES: Visao[] = ['Tático 3D', 'Tático 2D', 'Satélite'];
const OFFLINE = CAMERAS.filter((c) => !c.online).map((c) => c.codigo);
const MINIATURAS = ['Portão 02', 'Estacionamento', 'Quadra A', 'Quadra B', 'Quadra C', 'Quadra D', 'ADM', 'Último alerta'];
const peso = (g: string) => GRAVIDADES.find((x) => x.id === g)?.peso ?? 0;

/** Lista com rolagem própria; esmaece a borda de baixo enquanto houver itens abaixo. */
function Rolavel({ className, rotulo, children }: { className: string; rotulo: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [mais, setMais] = useState(false);
  const medir = useCallback(() => {
    const e = ref.current;
    if (e) setMais(e.scrollHeight - e.scrollTop - e.clientHeight > 4);
  }, []);
  useEffect(() => {
    const e = ref.current;
    if (!e) return;
    const ro = new ResizeObserver(medir);
    ro.observe(e);
    return () => ro.disconnect();
  }, [medir]);
  useEffect(medir);
  return (
    <div className={`fx-rola${mais ? ' mais' : ''}`}>
      <div ref={ref} className={className} onScroll={medir} tabIndex={0} role="region" aria-label={rotulo}>
        {children}
      </div>
    </div>
  );
}

function MapaTaticoDemo() {
  const perfil = usePerfil();
  const tema = useTema();
  const [visao, setVisao] = useState<Visao>('Tático 2D');
  const [foco, setFoco] = useState<{ codigo: string; n: number } | null>(null);
  const [miniAberta, setMiniAberta] = useState(true);
  const [feitos, setFeitos] = useState<Record<string, string>>({});
  const [denFeitas, setDenFeitas] = useState<Record<string, string>>({});
  const podeAgir = pode(perfil, 'alertas');
  const verDenuncias = pode(perfil, 'feirantes');

  // ordem: gravidade (crítico primeiro) e, dentro dela, o mais recente primeiro
  const fila = useMemo(() => [...FILA_ALERTAS].sort((a, b) => peso(b.gravidade) - peso(a.gravidade) || b.hora.localeCompare(a.hora)), []);
  const abertos = fila.filter((a) => !feitos[a.id]).length;
  // câmeras com alerta em aberto (descartado sai do mapa) ganham a cor da gravidade
  const alertasCam = useMemo(() => {
    const m: Record<string, 'critico' | 'alto'> = {};
    for (const a of fila) {
      if (feitos[a.id] === 'Descartado' || (a.gravidade !== 'critico' && a.gravidade !== 'alto')) continue;
      if (m[a.camera] !== 'critico') m[a.camera] = a.gravidade;
    }
    return m;
  }, [fila, feitos]);

  return (
    <div className="fx-tatico">
      <div className="fx-indicadores">
        <div className="ind">
          <div className="fx-rotulo">Câmeras com IA (plano)</div>
          <div className="valor">
            {INDICADORES.camerasTotal}<small> · {INDICADORES.camerasNovas} novas</small>
          </div>
        </div>
        <div className="ind alerta">
          <div className="fx-rotulo">Alertas ativos</div>
          <div className="valor">{abertos}</div>
        </div>
        <div className="ind">
          <div className="fx-rotulo">Câmeras online</div>
          <div className="valor">
            {INDICADORES.camerasOnline}<small>/{INDICADORES.camerasTotal}</small>
          </div>
        </div>
        <div className="ind">
          <div className="fx-rotulo">Veículos no estacionamento</div>
          <div className="valor">
            {n(INDICADORES.veiculos)}<small>/{INDICADORES.vagas} vagas</small>
          </div>
        </div>
        <Relogio />
      </div>

      <div className="fx-tatico-corpo">
        <div className="fx-tatico-esq">
          <div className="fx-mapa">
            <MapaGL visao={visao} tema={tema} alertas={alertasCam} offline={OFFLINE} foco={foco} />
            <div className="visoes">
              <div className="fx-segmento" role="group" aria-label="Visão do mapa">
                {VISOES.map((v) => (
                  <button key={v} type="button" className={v === visao ? 'ativo' : ''} aria-pressed={v === visao} onClick={() => setVisao(v)}>
                    {v}
                  </button>
                ))}
              </div>
            </div>
            <div className="legenda">
              <Status tom="ciano">Câmera online</Status>
              <Status tom="off">Offline</Status>
              <Status tom="alto">Alerta alto</Status>
              <Status tom="critico">Alerta crítico</Status>
            </div>
          </div>

          <div className="fx-miniaturas">
            <div className="cab">
              <span className="fx-rotulo">Câmeras em destaque</span>
              <button type="button" onClick={() => setMiniAberta((v) => !v)} aria-expanded={miniAberta}>
                {miniAberta ? 'Recolher' : 'Mostrar'}
                <IcSeta tamanho={14} style={{ transform: miniAberta ? 'none' : 'rotate(180deg)' }} />
              </button>
            </div>
            {miniAberta && (
              <div className="grade">
                {MINIATURAS.map((m) => (
                  <VideoVazio key={m} rotulo={m} />
                ))}
              </div>
            )}
          </div>
        </div>

        <aside className="fx-direita" aria-label="Fila de alertas">
          <div className="sec-cab">
            <h2>Fila de alertas</h2>
            <Status tom="ciano">Tempo real</Status>
          </div>
          <Rolavel className="fx-fila" rotulo="Fila de alertas">
            {fila.map((a) => (
              <div
                key={a.id}
                className={`fx-alerta clicavel${feitos[a.id] ? ' feito' : ''}${foco?.codigo === a.camera ? ' focado' : ''}`}
                style={{ ['--g' as string]: corGravidade(a.gravidade) }}
                title="Ver no mapa"
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest('button')) return;
                  setFoco((f) => ({ codigo: a.camera, n: (f?.n ?? 0) + 1 }));
                }}
              >
                <div className="l1">
                  <span className="tipo">{a.tipo}</span>
                  <span className="hora">{a.hora}</span>
                </div>
                <div className="l2">
                  {a.local}
                  <span className="cam">CAM {a.camera}</span>
                </div>
                <div className="l3">
                  <Status tom={a.gravidade}>{feitos[a.id] ?? nomeGravidade(a.gravidade)}</Status>
                  {podeAgir && !feitos[a.id] && (
                    <div className="fx-acoes-txt">
                      <button type="button" className="forte" onClick={() => setFeitos((f) => ({ ...f, [a.id]: 'Confirmado' }))}>Confirmar</button>
                      <button type="button" onClick={() => setFeitos((f) => ({ ...f, [a.id]: 'Descartado' }))}>Descartar</button>
                      <button type="button" className={a.gravidade === 'critico' ? 'perigo' : ''} onClick={() => setFeitos((f) => ({ ...f, [a.id]: 'Acionado' }))}>Acionar</button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </Rolavel>

          {verDenuncias && (
            <div className="fx-denuncias">
              <div className="sec-cab">
                <h2>Denúncias do app</h2>
                <span className="fx-rotulo">Aguardando validação</span>
              </div>
              <Rolavel className="fx-den-lista" rotulo="Denúncias do app">
              {DENUNCIAS.map((d) => (
                <div key={d.id} className="fx-denuncia" style={{ opacity: denFeitas[d.id] ? 0.45 : 1 }}>
                  <div className="fx-foto" aria-label="Foto enviada (vazia)">
                    <IcImagem tamanho={16} />
                  </div>
                  <div>
                    <div className="tit">{d.titulo}</div>
                    <div className="meta">
                      {d.local} · <span className="num">{d.hora}</span>
                    </div>
                    <div className="fx-acoes-txt" style={{ marginTop: 6 }}>
                      {denFeitas[d.id] ? (
                        <Status tom="off">{denFeitas[d.id]}</Status>
                      ) : (
                        <>
                          <button type="button" className="forte" onClick={() => setDenFeitas((f) => ({ ...f, [d.id]: 'Validada' }))}>Validar</button>
                          <button type="button" onClick={() => setDenFeitas((f) => ({ ...f, [d.id]: 'Descartada' }))}>Descartar</button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              </Rolavel>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

/** Demonstração: dados de exemplo. Real/Teste: só dados verdadeiros (nunca se misturam). */
export default function MapaTaticoPagina() {
  const modo = useModo();
  return modo === 'demo' ? <MapaTaticoDemo /> : <MapaReal />;
}
