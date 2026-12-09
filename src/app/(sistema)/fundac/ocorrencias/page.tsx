'use client';

// Ocorrências: registro com vídeo (vazio), local, horário e situação; exportação de relatório.
import { useState } from 'react';
import { IcExportar } from '@/components/fundac/Icones';
import { Pagina, Status, VideoVazio } from '@/components/fundac/ui';
import { OCORRENCIAS } from '@/lib/fundac/dados';

const tom = (s: string) => (s === 'Em andamento' ? 'ciano' : s === 'Concluída' ? 'ok' : 'off');

export default function Ocorrencias() {
  const [sel, setSel] = useState(OCORRENCIAS[0].id);
  const o = OCORRENCIAS.find((x) => x.id === sel) ?? OCORRENCIAS[0];
  return (
    <Pagina titulo="Ocorrências" sub="Registros abertos a partir de alertas e denúncias" item="ocorrencias">
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)', gap: 16 }}>
        <div className="fx-caixa">
          <table className="fx-tabela">
            <thead><tr><th>Código</th><th>Ocorrência</th><th>Local</th><th>Horário</th><th>Situação</th></tr></thead>
            <tbody>
              {OCORRENCIAS.map((x) => (
                <tr key={x.id} onClick={() => setSel(x.id)} className={x.id === sel ? 'ativo' : ''} style={{ cursor: 'pointer' }}>
                  <td className="cod">{x.id}</td><td>{x.titulo}</td><td>{x.local}</td><td className="num">{x.hora}</td>
                  <td><Status tom={tom(x.status)}>{x.status}</Status></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <section className="fx-caixa">
          <div className="fx-caixa-cab">
            <h2>{o.id}</h2>
            <button type="button" className="fx-btn"><IcExportar tamanho={14} /> Exportar relatório</button>
          </div>
          <div className="fx-caixa-corpo">
            <VideoVazio rotulo={o.camera} texto="Vídeo da ocorrência · aguardando integração" />
            <dl style={{ display: 'grid', gridTemplateColumns: '110px 1fr', gap: '8px 12px', margin: '14px 0 0', fontSize: 13 }}>
              <dt className="fx-rotulo">Ocorrência</dt><dd style={{ margin: 0 }}>{o.titulo}</dd>
              <dt className="fx-rotulo">Local</dt><dd style={{ margin: 0 }}>{o.local}</dd>
              <dt className="fx-rotulo">Câmera</dt><dd className="cod" style={{ margin: 0 }}>{o.camera}</dd>
              <dt className="fx-rotulo">Horário</dt><dd className="num" style={{ margin: 0 }}>{o.hora}</dd>
              <dt className="fx-rotulo">Situação</dt><dd style={{ margin: 0 }}><Status tom={tom(o.status)}>{o.status}</Status></dd>
            </dl>
          </div>
        </section>
      </div>
    </Pagina>
  );
}
