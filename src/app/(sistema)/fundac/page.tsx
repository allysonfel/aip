'use client';

// Mapa tático (tela inicial): indicadores, mapa (espaço reservado), fila de alertas, denúncias e miniaturas.
import { useMemo, useState } from 'react';
import { usePerfil } from '@/components/fundac/Shell';
import { pode } from '@/components/fundac/perfis';
import { IcImagem, IcSeta } from '@/components/fundac/Icones';
import { Relogio, Status, VideoVazio, corGravidade, n, nomeGravidade } from '@/components/fundac/ui';
import { DENUNCIAS, FILA_ALERTAS, GRAVIDADES, INDICADORES } from '@/lib/fundac/dados';

const VISOES = ['Tático 3D', 'Tático 2D', 'Satélite'] as const;
const MINIATURAS = ['Portão 02', 'Estacionamento', 'Quadra A', 'Quadra B', 'Quadra C', 'Quadra D', 'ADM', 'Último alerta'];
const peso = (g: string) => GRAVIDADES.find((x) => x.id === g)?.peso ?? 0;

export default function MapaTatico() {
  const perfil = usePerfil();
  const [visao, setVisao] = useState<(typeof VISOES)[number]>('Tático 2D');
  const [miniAberta, setMiniAberta] = useState(true);
  const [feitos, setFeitos] = useState<Record<string, string>>({});
  const [denFeitas, setDenFeitas] = useState<Record<string, string>>({});
  const podeAgir = pode(perfil, 'alertas');
  const verDenuncias = pode(perfil, 'feirantes');

  // ordem: gravidade (crítico primeiro) e, dentro dela, o mais recente primeiro
  const fila = useMemo(() => [...FILA_ALERTAS].sort((a, b) => peso(b.gravidade) - peso(a.gravidade) || b.hora.localeCompare(a.hora)), []);
  const abertos = fila.filter((a) => !feitos[a.id]).length;

  return (
    <div className="fx-tatico">
      <div className="fx-indicadores">
        <div className="ind">
          <div className="fx-rotulo">Pessoas na feira agora</div>
          <div className="valor">{n(INDICADORES.pessoas)}</div>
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
            <div className="grade" />
            <div className="msg">Mapa tático – em construção</div>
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
              <Status tom="ok">Câmera online</Status>
              <Status tom="off">Offline</Status>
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
          <div className="fx-fila">
            {fila.map((a) => (
              <div key={a.id} className={`fx-alerta${feitos[a.id] ? ' feito' : ''}`} style={{ ['--g' as string]: corGravidade(a.gravidade) }}>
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
          </div>

          {verDenuncias && (
            <div className="fx-denuncias">
              <div className="sec-cab">
                <h2>Denúncias do app</h2>
                <span className="fx-rotulo">Aguardando validação</span>
              </div>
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
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
