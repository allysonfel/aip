'use client';

// Movimento: contagem por portão e por horário, espaço do mapa de calor e rondas sugeridas.
import { BarrasHora, Caixa, Kpi, Pagina, n } from '@/components/fundac/ui';
import { MOVIMENTO as M } from '@/lib/fundac/dados';

export default function Movimento() {
  const entradas = M.porPortao.reduce((s, p) => s + p.entradas, 0);
  const saidas = M.porPortao.reduce((s, p) => s + p.saidas, 0);
  const max = Math.max(...M.porPortao.map((p) => p.entradas));
  const pico = M.porHora.indexOf(Math.max(...M.porHora)) + M.horaInicial;
  return (
    <Pagina titulo="Movimento" sub="Contagem de pessoas nos portões · dados de exemplo" item="movimento">
      <div className="fx-grade-kpi">
        <Kpi rotulo="Entradas hoje" valor={n(entradas)} />
        <Kpi rotulo="Saídas hoje" valor={n(saidas)} />
        <Kpi rotulo="Na feira agora" valor={n(entradas - saidas)} det="estimativa" />
        <Kpi rotulo="Horário de pico" valor={`${String(pico).padStart(2, '0')}h`} />
      </div>
      <div className="fx-duas" style={{ marginTop: 16 }}>
        <Caixa titulo="Entradas por portão" semPadding>
          <table className="fx-tabela">
            <thead><tr><th>Portão</th><th style={{ textAlign: 'right' }}>Entradas</th><th style={{ textAlign: 'right' }}>Saídas</th><th style={{ width: '40%' }} /></tr></thead>
            <tbody>
              {M.porPortao.map((p) => (
                <tr key={p.portao}>
                  <td>{p.portao}</td>
                  <td className="num" style={{ textAlign: 'right' }}>{n(p.entradas)}</td>
                  <td className="num" style={{ textAlign: 'right' }}>{n(p.saidas)}</td>
                  <td><div style={{ height: 6, width: `${(p.entradas / max) * 100}%`, background: p.entradas === max ? 'var(--ciano)' : 'var(--texto-3)' }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Caixa>
        <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
          <Caixa titulo="Entradas por horário">
            <BarrasHora valores={M.porHora} horaInicial={M.horaInicial} />
          </Caixa>
          <Caixa titulo="Mapa de calor">
            <div className="fx-vazio" style={{ height: 180 }}>Mapa de calor da ocupação · em construção</div>
          </Caixa>
        </div>
      </div>
      <div style={{ marginTop: 16 }}>
        <Caixa titulo="Rondas sugeridas" semPadding>
          <table className="fx-tabela">
            <thead><tr><th>Rota</th><th>Trajeto</th><th>Motivo</th><th>Janela</th></tr></thead>
            <tbody>
              {M.rondas.map((r) => (
                <tr key={r.rota}><td className="cod">{r.rota}</td><td>{r.trajeto}</td><td>{r.motivo}</td><td className="num">{r.janela}</td></tr>
              ))}
            </tbody>
          </table>
        </Caixa>
      </div>
    </Pagina>
  );
}
