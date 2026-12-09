'use client';

// Alertas: histórico com filtros (tipo, gravidade, local, data) e lista em tabela.
import { useMemo, useState } from 'react';
import { Pagina, Status, nomeGravidade, corGravidade } from '@/components/fundac/ui';
import { GRAVIDADES, HISTORICO_ALERTAS, LOCAIS_FILTRO, TIPOS_ALERTA } from '@/lib/fundac/dados';

const localDe = (l: string) => (l.startsWith('Portão') ? 'Portões' : LOCAIS_FILTRO.find((x) => l.startsWith(x)) ?? 'Outros');
const paraISO = (d: string) => d.split('/').reverse().join('-');

export default function Alertas() {
  const [tipo, setTipo] = useState('');
  const [grav, setGrav] = useState('');
  const [local, setLocal] = useState('');
  const [data, setData] = useState('');
  const lista = useMemo(
    () => HISTORICO_ALERTAS.filter((a) => (!tipo || a.tipo === tipo) && (!grav || a.gravidade === grav) && (!local || localDe(a.local) === local) && (!data || paraISO(a.data) === data)),
    [tipo, grav, local, data],
  );
  const limpar = () => { setTipo(''); setGrav(''); setLocal(''); setData(''); };
  return (
    <Pagina titulo="Alertas" sub="Histórico de alertas gerados pelas câmeras e pelo Radar AIP" item="alertas">
      <div className="fx-caixa" style={{ marginBottom: 16 }}>
        <div className="fx-caixa-corpo fx-linha">
          <div className="fx-campo">
            <span className="fx-rotulo">Tipo</span>
            <select value={tipo} onChange={(e) => setTipo(e.target.value)}>
              <option value="">Todos</option>
              {TIPOS_ALERTA.map((t) => <option key={t.tipo}>{t.tipo}</option>)}
            </select>
          </div>
          <div className="fx-campo">
            <span className="fx-rotulo">Gravidade</span>
            <select value={grav} onChange={(e) => setGrav(e.target.value)}>
              <option value="">Todas</option>
              {GRAVIDADES.map((g) => <option key={g.id} value={g.id}>{g.nome}</option>)}
            </select>
          </div>
          <div className="fx-campo">
            <span className="fx-rotulo">Local</span>
            <select value={local} onChange={(e) => setLocal(e.target.value)}>
              <option value="">Todos</option>
              {LOCAIS_FILTRO.map((l) => <option key={l}>{l}</option>)}
            </select>
          </div>
          <div className="fx-campo">
            <span className="fx-rotulo">Data</span>
            <input type="date" value={data} onChange={(e) => setData(e.target.value)} />
          </div>
          <button type="button" className="fx-btn" onClick={limpar}>Limpar filtros</button>
          <span className="fx-rotulo" style={{ marginLeft: 'auto', alignSelf: 'center' }}>{lista.length} registros</span>
        </div>
      </div>
      <div className="fx-caixa">
        <table className="fx-tabela">
          <thead>
            <tr><th>Gravidade</th><th>Tipo</th><th>Local</th><th>Câmera</th><th>Data</th><th>Hora</th><th>Situação</th><th>Código</th></tr>
          </thead>
          <tbody>
            {lista.map((a) => (
              <tr key={a.id}>
                <td className="barra" style={{ ['--g' as string]: corGravidade(a.gravidade) }}><Status tom={a.gravidade}>{nomeGravidade(a.gravidade)}</Status></td>
                <td>{a.tipo}</td>
                <td>{a.local}</td>
                <td className="cod">{a.camera}</td>
                <td className="num">{a.data}</td>
                <td className="num">{a.hora}</td>
                <td><Status tom={a.status === 'Aberto' ? 'ciano' : 'off'}>{a.status}</Status></td>
                <td className="cod">{a.id}</td>
              </tr>
            ))}
            {!lista.length && <tr><td colSpan={8} style={{ color: 'var(--texto-3)', padding: 24, textAlign: 'center' }}>Nenhum alerta com esses filtros.</td></tr>}
          </tbody>
        </table>
      </div>
    </Pagina>
  );
}
