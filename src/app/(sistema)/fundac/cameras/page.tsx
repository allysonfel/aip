'use client';

// Câmeras: grade de quadros vazios com filtros por área; código, local e status de cada câmera.
import { CamerasReal } from '@/components/fundac/real/CamerasReal';
import { useModo } from '@/components/fundac/Shell';
import { useState } from 'react';
import { Pagina, Status, VideoVazio } from '@/components/fundac/ui';
import { CAMERAS, GRUPOS_CAMERA, type GrupoCamera } from '@/lib/fundac/dados';

function CamerasDemo() {
  const [grupo, setGrupo] = useState<GrupoCamera | 'Todas'>('Todas');
  const lista = CAMERAS.filter((c) => grupo === 'Todas' || c.grupo === grupo);
  const online = CAMERAS.filter((c) => c.online).length;
  return (
    <Pagina titulo="Câmeras" sub={`${CAMERAS.length} câmeras · ${online} online · ${CAMERAS.length - online} offline`} item="cameras">
      <div className="fx-linha" style={{ marginBottom: 16, justifyContent: 'space-between' }}>
        <div className="fx-filtros" role="group" aria-label="Filtrar câmeras">
          {(['Todas', ...GRUPOS_CAMERA] as const).map((g) => (
            <button key={g} type="button" className={g === grupo ? 'ativo' : ''} aria-pressed={g === grupo} onClick={() => setGrupo(g)}>{g}</button>
          ))}
        </div>
        <span className="fx-rotulo">{lista.length} exibidas</span>
      </div>
      <div className="fx-grade-cameras">
        {lista.map((c) => (
          <div key={c.codigo} className="fx-cam">
            <VideoVazio texto={c.online ? 'Aguardando integração' : 'Sem sinal'} />
            <div className="info">
              <div>
                <div className="cod">{c.codigo}</div>
                <div className="local">{c.local}</div>
              </div>
              <Status tom={c.online ? 'ok' : 'critico'}>{c.online ? 'Online' : 'Offline'}</Status>
            </div>
          </div>
        ))}
      </div>
    </Pagina>
  );
}

/** Demonstração: dados de exemplo. Real/Teste: só dados verdadeiros (nunca se misturam). */
export default function CamerasPagina() {
  const modo = useModo();
  return modo === 'demo' ? <CamerasDemo /> : <CamerasReal />;
}
