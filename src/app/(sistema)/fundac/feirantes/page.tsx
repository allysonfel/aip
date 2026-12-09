'use client';

// Feirantes: denúncias enviadas pelo app, avisos publicados e cadastro.
import { useState } from 'react';
import { Abas, Kpi, Pagina, Status, n } from '@/components/fundac/ui';
import { FEIRANTES as F } from '@/lib/fundac/dados';

type Aba = 'denuncias' | 'avisos' | 'cadastrados';
const tomDenuncia = (s: string) => (s === 'Aguardando validação' ? 'ciano' : s === 'Validada' ? 'ok' : 'off');
const tomApp = (s: string) => (s === 'Ativo' ? 'ok' : s === 'Pendente' ? 'atencao' : 'off');

export default function Feirantes() {
  const [aba, setAba] = useState<Aba>('denuncias');
  const [feito, setFeito] = useState<Record<string, string>>({});
  return (
    <Pagina titulo="Feirantes" sub="Canal entre a central e os feirantes pelo app" item="feirantes">
      <div className="fx-grade-kpi" style={{ marginBottom: 16 }}>
        <Kpi rotulo="Cadastrados" valor={n(F.totais.cadastrados)} />
        <Kpi rotulo="Ativos no app" valor={n(F.totais.ativosApp)} />
        <Kpi rotulo="Denúncias no mês" valor={n(F.totais.denunciasMes)} />
        <Kpi rotulo="Avisos no mês" valor={n(F.totais.avisosMes)} />
      </div>
      <Abas abas={[{ id: 'denuncias', nome: 'Denúncias' }, { id: 'avisos', nome: 'Avisos' }, { id: 'cadastrados', nome: 'Cadastrados' }]} ativa={aba} aoTrocar={setAba} />
      <div className="fx-caixa">
        {aba === 'denuncias' && (
          <table className="fx-tabela">
            <thead><tr><th>Código</th><th>Assunto</th><th>Local</th><th>Recebida</th><th>Situação</th><th /></tr></thead>
            <tbody>
              {F.denuncias.map((d) => {
                const s = feito[d.id] ?? d.status;
                return (
                  <tr key={d.id}>
                    <td className="cod">{d.id}</td><td>{d.assunto}</td><td>{d.local}</td><td className="num">{d.data}</td>
                    <td><Status tom={tomDenuncia(s)}>{s}</Status></td>
                    <td><div className="fx-acoes-txt">
                      {s === 'Aguardando validação' && (<>
                        <button type="button" onClick={() => setFeito((f) => ({ ...f, [d.id]: 'Validada' }))}>Validar</button>
                        <button type="button" onClick={() => setFeito((f) => ({ ...f, [d.id]: 'Descartada' }))}>Descartar</button>
                      </>)}
                    </div></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {aba === 'avisos' && (
          <table className="fx-tabela">
            <thead><tr><th>Código</th><th>Aviso</th><th>Público</th><th>Publicado</th></tr></thead>
            <tbody>
              {F.avisos.map((a) => (
                <tr key={a.id}><td className="cod">{a.id}</td><td>{a.texto}</td><td>{a.publico}</td><td className="num">{a.data}</td></tr>
              ))}
            </tbody>
          </table>
        )}
        {aba === 'cadastrados' && (
          <table className="fx-tabela">
            <thead><tr><th>Box</th><th>Quadra</th><th>Ramo</th><th>App</th></tr></thead>
            <tbody>
              {F.cadastrados.map((c) => (
                <tr key={c.box}><td className="cod">{c.box}</td><td>{c.quadra}</td><td>{c.ramo}</td><td><Status tom={tomApp(c.app)}>{c.app}</Status></td></tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {aba === 'avisos' && <div style={{ marginTop: 12 }}><button type="button" className="fx-btn">Novo aviso</button></div>}
    </Pagina>
  );
}
