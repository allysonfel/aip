'use client';

// Alertas: histórico com filtros (tipo, gravidade, local, data) e lista em tabela.
import { AlertasReal } from '@/components/fundac/real/AlertasReal';
import { useModo } from '@/components/fundac/Shell';
import { useMemo, useState } from 'react';
import { PERIODO_VAZIO, Pagina, SeletorPeriodo, Status, corGravidade, noPeriodo, nomeGravidade, useAgora, type Periodo } from '@/components/fundac/ui';
import { GRAVIDADES, HISTORICO_ALERTAS, LOCAIS_FILTRO, TIPOS_ALERTA } from '@/lib/fundac/dados';

const localDe = (l: string) => (l.startsWith('Portão') ? 'Portões' : LOCAIS_FILTRO.find((x) => l.startsWith(x)) ?? 'Outros');

function AlertasDemo() {
  const [tipo, setTipo] = useState('');
  const [grav, setGrav] = useState('');
  const [local, setLocal] = useState('');
  const [periodo, setPeriodo] = useState<Periodo>(PERIODO_VAZIO);
  const agora = useAgora();
  const lista = useMemo(
    () => HISTORICO_ALERTAS.filter((a) => (!tipo || a.tipo === tipo) && (!grav || a.gravidade === grav) && (!local || localDe(a.local) === local) && (!agora || noPeriodo(periodo, a.data, a.hora, agora))),
    [tipo, grav, local, periodo, agora],
  );
  const limpar = () => { setTipo(''); setGrav(''); setLocal(''); setPeriodo(PERIODO_VAZIO); };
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
          <button type="button" className="fx-btn" onClick={limpar}>Limpar filtros</button>
          <span className="fx-rotulo" style={{ marginLeft: 'auto', alignSelf: 'center' }}>{lista.length} registros</span>
        </div>
        <div className="fx-caixa-corpo" style={{ paddingTop: 0 }}>
          <SeletorPeriodo valor={periodo} aoMudar={setPeriodo} />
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

/** Demonstração: dados de exemplo. Real/Teste: só dados verdadeiros (nunca se misturam). */
export default function AlertasPagina() {
  const modo = useModo();
  return modo === 'demo' ? <AlertasDemo /> : <AlertasReal />;
}
