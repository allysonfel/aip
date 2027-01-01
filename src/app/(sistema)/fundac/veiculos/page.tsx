'use client';

// Veículos: entradas, saídas, permanência, tipos e fluxo por horário (dados de exemplo).
import { SemDadosReais } from '@/components/fundac/real/comum';
import { useModo } from '@/components/fundac/Shell';
import { BarrasHora, Caixa, Kpi, Pagina, n } from '@/components/fundac/ui';
import { VEICULOS as V } from '@/lib/fundac/dados';

function VeiculosDemo() {
  const total = V.porTipo.reduce((s, t) => s + t.n, 0);
  return (
    <Pagina titulo="Veículos" sub="Leitura de placas no Portão 11 e no estacionamento" item="veiculos">
      <div className="fx-grade-kpi">
        <Kpi rotulo="Entradas hoje" valor={n(V.entradasHoje)} />
        <Kpi rotulo="Saídas hoje" valor={n(V.saidasHoje)} />
        <Kpi rotulo="No local agora" valor={n(V.noLocal)} det="de 380 vagas" />
        <Kpi rotulo="Permanência média" valor={V.permanenciaMedia} />
      </div>
      <div className="fx-duas" style={{ marginTop: 16 }}>
        <Caixa titulo="Fluxo por horário · entradas">
          <BarrasHora valores={V.porHora} horaInicial={V.horaInicial} />
        </Caixa>
        <Caixa titulo="Tipos de veículo · hoje">
          <table className="fx-tabela">
            <tbody>
              {V.porTipo.map((t) => (
                <tr key={t.tipo}>
                  <td>{t.tipo}</td>
                  <td className="num" style={{ textAlign: 'right' }}>{n(t.n)}</td>
                  <td className="num" style={{ textAlign: 'right', color: 'var(--texto-3)', width: 60 }}>{Math.round((t.n / total) * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Caixa>
      </div>
      <div style={{ marginTop: 16 }}>
        <Caixa titulo="Últimas leituras" semPadding>
          <table className="fx-tabela">
            <thead><tr><th>Placa</th><th>Tipo</th><th>Evento</th><th>Acesso</th><th>Hora</th></tr></thead>
            <tbody>
              {V.recentes.map((r) => (
                <tr key={r.placa + r.hora}>
                  <td className="cod">{r.placa}</td><td>{r.tipo}</td><td>{r.evento}</td><td>{r.acesso}</td><td className="num">{r.hora}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Caixa>
      </div>
    </Pagina>
  );
}

/** Demonstração: dados de exemplo. Real/Teste: só dados verdadeiros (nunca se misturam). */
export default function VeiculosPagina() {
  const modo = useModo();
  return modo === 'demo' ? <VeiculosDemo /> : <SemDadosReais titulo="Veículos" item="veiculos" texto="A leitura de placas ainda não está ligada às câmeras. Nesta etapa a IA só encontra e acompanha os veículos na tela Câmeras." />;
}
