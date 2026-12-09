'use client';

// Movimento: pessoas por portão e por horário, comparação com o mesmo dia da semana anterior,
// espaço do mapa de pontos quentes e rondas sugeridas.
import { BarrasHora, Caixa, Kpi, Pagina, n } from '@/components/fundac/ui';
import { MOVIMENTO as M } from '@/lib/fundac/dados';

const varia = (hoje: number, antes: number) => {
  const v = ((hoje - antes) / antes) * 100;
  return `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1).replace('.', ',')}%`;
};

export default function Movimento() {
  const entradas = M.porPortao.reduce((s, p) => s + p.entradas, 0);
  const saidas = M.porPortao.reduce((s, p) => s + p.saidas, 0);
  const anterior = M.porPortao.reduce((s, p) => s + p.anterior, 0);
  const max = Math.max(...M.porPortao.map((p) => p.entradas));
  const pico = M.porHora.indexOf(Math.max(...M.porHora)) + M.horaInicial;
  const picoAnt = M.porHoraAnterior.indexOf(Math.max(...M.porHoraAnterior)) + M.horaInicial;
  const hh = (h: number) => `${String(h).padStart(2, '0')}h`;
  return (
    <Pagina titulo="Movimento" sub="Contagem de pessoas nos portões · dados de exemplo" item="movimento">
      <div className="fx-grade-kpi">
        <Kpi rotulo="Entradas hoje" valor={n(entradas)} det={`${varia(entradas, anterior)} sobre ${M.diaAnterior} (${n(anterior)})`} />
        <Kpi rotulo="Saídas hoje" valor={n(saidas)} />
        <Kpi rotulo="Na feira agora" valor={n(entradas - saidas)} det="estimativa" />
        <Kpi rotulo="Horário de pico" valor={hh(pico)} det={`${M.diaAnterior}: ${hh(picoAnt)}`} />
      </div>
      <div className="fx-duas" style={{ marginTop: 16, gridTemplateColumns: 'minmax(0, 1.25fr) minmax(0, 1fr)' }}>
        <Caixa titulo="Pessoas por portão" semPadding>
          <table className="fx-tabela">
            <thead>
              <tr><th>Portão</th><th style={{ textAlign: 'right' }}>Entradas</th><th style={{ textAlign: 'right' }}>Saídas</th><th style={{ textAlign: 'right' }}>Semana ant.</th><th style={{ textAlign: 'right' }}>Variação</th><th style={{ width: '26%' }} /></tr>
            </thead>
            <tbody>
              {M.porPortao.map((p) => (
                <tr key={p.portao}>
                  <td>{p.portao}</td>
                  <td className="num" style={{ textAlign: 'right' }}>{n(p.entradas)}</td>
                  <td className="num" style={{ textAlign: 'right' }}>{n(p.saidas)}</td>
                  <td className="num" style={{ textAlign: 'right', color: 'var(--texto-3)' }}>{n(p.anterior)}</td>
                  <td className="num" style={{ textAlign: 'right', color: p.entradas >= p.anterior ? 'var(--texto)' : 'var(--texto-2)' }}>{varia(p.entradas, p.anterior)}</td>
                  <td><div style={{ height: 6, width: `${(p.entradas / max) * 100}%`, background: p.entradas === max ? 'var(--ciano)' : 'var(--texto-3)' }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Caixa>
        <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          <Caixa titulo="Entradas por horário" acao={<span className="fx-legenda-barras"><i className="hoje" /> Hoje <i className="ant" /> {M.diaAnterior}</span>}>
            <BarrasHora valores={M.porHora} horaInicial={M.horaInicial} anteriores={M.porHoraAnterior} />
          </Caixa>
          <Caixa titulo="Pontos quentes">
            <div className="fx-vazio" style={{ height: 200 }}>Mapa de pontos quentes · em construção</div>
          </Caixa>
        </div>
      </div>
      <div style={{ marginTop: 16 }}>
        <Caixa titulo="Rondas sugeridas" semPadding>
          <table className="fx-tabela">
            <thead><tr><th style={{ width: 120 }}>Horário</th><th>Trecho</th><th>Motivo</th></tr></thead>
            <tbody>
              {M.rondas.map((r) => (
                <tr key={r.horario}><td className="num">{r.horario}</td><td>{r.trecho}</td><td style={{ color: 'var(--texto-2)' }}>{r.motivo}</td></tr>
              ))}
            </tbody>
          </table>
        </Caixa>
      </div>
    </Pagina>
  );
}
