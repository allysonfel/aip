'use client';

// Mapa tático (modo Real/Teste): o plano das 145 câmeras no mapa; as que não têm câmera ligada ficam
// "Planejada". Fila com os alertas verdadeiros do modo atual, que chegam na hora.
import { useCallback, useEffect, useMemo, useState } from 'react';
import MapaGL, { type Estado, type Visao } from '../MapaTatico';
import { useModo, usePerfil, useTema } from '../Shell';
import { pode } from '../perfis';
import { Relogio, Status } from '../ui';
import { BotaoSom, CartaoAlerta } from './comum';
import { VideoAoVivo, useCamerasReais } from './CamerasReal';
import { buscarAlertas, useEvento, type AlertaReal } from './eventos';

const VISOES: Visao[] = ['Tático 3D', 'Tático 2D', 'Satélite'];

export function MapaReal() {
  const perfil = usePerfil();
  const tema = useTema();
  const modo = useModo();
  const [visao, setVisao] = useState<Visao>('Tático 2D');
  const verAlertas = pode(perfil, 'alertas');
  const verCameras = pode(perfil, 'cameras');
  const { cameras } = useCamerasReais();
  const [alertas, setAlertas] = useState<AlertaReal[]>([]);
  const carregar = useCallback(() => { if (verAlertas) void buscarAlertas('limite=50').then(setAlertas); }, [verAlertas]);
  useEffect(carregar, [carregar]);
  useEvento((e) => { if (e.tipo === 'alerta' || e.tipo === 'alerta_atualizado') carregar(); }, verAlertas);

  const porCodigo = useMemo(() => new Map((cameras ?? []).filter((c) => c.codigo_plano).map((c) => [c.codigo_plano!, c])), [cameras]);
  const estadoBase = useCallback((codigo: string): Estado => {
    const c = porCodigo.get(codigo);
    if (!c || !c.ligada) return 'plano';
    return c.status === 'online' ? 'online' : 'offline';
  }, [porCodigo]);
  const videoDe = useCallback((codigo: string) => {
    const c = porCodigo.get(codigo);
    return verCameras && c && c.ligada && c.status === 'online' ? `/api/fundac/cameras/${c.id}/ao-vivo?w=640` : null;
  }, [porCodigo, verCameras]);
  const alertasMapa = useMemo(() => {
    const m: Record<string, 'critico' | 'alto'> = {};
    const idParaCodigo = new Map((cameras ?? []).map((c) => [c.id, c.codigo_plano]));
    for (const a of alertas) {
      const cod = a.camera_id ? idParaCodigo.get(a.camera_id) : null;
      if (cod && a.status === 'aberto' && (a.gravidade === 'critico' || a.gravidade === 'alto') && m[cod] !== 'critico') m[cod] = a.gravidade;
    }
    return m;
  }, [alertas, cameras]);
  const lista = cameras ?? [];
  const abertos = alertas.filter((a) => a.status === 'aberto').length;
  const online = lista.filter((c) => c.status === 'online');

  return (
    <div className="fx-tatico">
      <div className="fx-indicadores">
        <div className="ind alerta">
          <div className="fx-rotulo">Alertas abertos</div>
          <div className="valor">{verAlertas ? abertos : '—'}</div>
        </div>
        <div className="ind">
          <div className="fx-rotulo">Câmeras online</div>
          <div className="valor">{online.length}<small>/{lista.length} {modo === 'teste' ? 'de teste' : 'cadastradas'}</small></div>
        </div>
        <div className="ind">
          <div className="fx-rotulo">Câmeras com IA (plano)</div>
          <div className="valor">145<small> · 88 novas</small></div>
        </div>
        <Relogio />
      </div>
      <div className="fx-tatico-corpo">
        <div className="fx-tatico-esq">
          <div className="fx-mapa">
            <MapaGL visao={visao} tema={tema} alertas={alertasMapa} offline={[]} foco={null} estadoBase={estadoBase} videoDe={videoDe} />
            <div className="visoes">
              <div className="fx-segmento" role="group" aria-label="Visão do mapa">
                {VISOES.map((v) => (
                  <button key={v} type="button" className={v === visao ? 'ativo' : ''} aria-pressed={v === visao} onClick={() => setVisao(v)}>{v}</button>
                ))}
              </div>
            </div>
            <div className="legenda">
              <Status tom="off">Planejada</Status>
              <Status tom="ciano">Online</Status>
              <Status tom="alto">Alerta</Status>
            </div>
          </div>
          {verCameras && online.length > 0 && (
            <div className="fx-miniaturas">
              <div className="cab"><span className="fx-rotulo">Câmeras ao vivo (marcação da IA)</span></div>
              <div className="grade">
                {online.slice(0, 4).map((c) => (
                  <div key={c.id} className="fx-mini-real"><VideoAoVivo cam={c} largura={480} /><span>{c.nome}</span></div>
                ))}
              </div>
            </div>
          )}
        </div>
        {verAlertas && (
          <aside className="fx-direita" aria-label="Fila de alertas">
            <div className="sec-cab">
              <h2>Fila de alertas</h2>
              <span className="fx-cab-dir"><BotaoSom /><Status tom="ciano">Tempo real</Status></span>
            </div>
            <div className="fx-fila">
              {alertas.length ? alertas.map((a) => <CartaoAlerta key={a.id} a={a} aoMudar={carregar} compacto />) : (
                <p className="det" style={{ padding: 12 }}>Nenhum alerta {modo === 'teste' ? 'de teste' : 'real'} ainda.</p>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
