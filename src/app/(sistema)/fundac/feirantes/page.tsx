'use client';

// Feirantes: denúncias enviadas pelo app, avisos publicados e cadastro.
import { SemDadosReais } from '@/components/fundac/real/comum';
import { useModo } from '@/components/fundac/Shell';
import { useState } from 'react';
import { Abas, Kpi, Pagina, Status, n } from '@/components/fundac/ui';
import { FEIRANTES as F } from '@/lib/fundac/dados';

type Aba = 'denuncias' | 'avisos' | 'cadastrados';
const tomDenuncia = (s: string) => (s === 'Aguardando validação' ? 'ciano' : s === 'Validada' ? 'ok' : 'off');
const tomApp = (s: string) => (s === 'Ativo' ? 'ok' : s === 'Pendente' ? 'atencao' : 'off');

function FeirantesDemo() {
  const [aba, setAba] = useState<Aba>('denuncias');
  const [feito, setFeito] = useState<Record<string, string>>({});
  const [quadra, setQuadra] = useState('Todas');
  const [busca, setBusca] = useState('');
  const termo = busca.trim().toLowerCase();
  const cad = F.cadastrados.filter((c) => (quadra === 'Todas' || c.quadra === quadra) && (!termo || c.box.toLowerCase().includes(termo) || c.ramo.toLowerCase().includes(termo)));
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
            <thead><tr><th>Código</th><th>Aviso</th><th>Público</th><th>Data</th><th>Situação</th><th style={{ textAlign: 'right' }}>Lidos</th></tr></thead>
            <tbody>
              {F.avisos.map((a) => (
                <tr key={a.id}>
                  <td className="cod">{a.id}</td><td>{a.texto}</td><td>{a.publico}</td><td className="num">{a.data}</td>
                  <td><Status tom={a.situacao === 'Enviado' ? 'ok' : 'ciano'}>{a.situacao}</Status></td>
                  <td className="num" style={{ textAlign: 'right', color: 'var(--texto-2)' }}>{a.situacao === 'Enviado' ? `${n(a.lidos)} de ${n(a.alcance)}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {aba === 'cadastrados' && (
          <>
            <div className="fx-caixa-corpo fx-linha" style={{ borderBottom: '1px solid var(--linha)' }}>
              <input className="fx-entrada" style={{ width: 260 }} placeholder="Buscar por box ou ramo" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar feirante" />
              <div className="fx-filtros" role="group" aria-label="Quadra">
                {['Todas', 'Quadra A', 'Quadra B', 'Quadra C', 'Quadra D', 'Camelódromo'].map((q) => (
                  <button key={q} type="button" className={quadra === q ? 'ativo' : ''} aria-pressed={quadra === q} onClick={() => setQuadra(q)}>{q}</button>
                ))}
              </div>
              <span className="fx-rotulo" style={{ marginLeft: 'auto' }}>{cad.length} de {n(F.totais.cadastrados)} · exemplo</span>
            </div>
            <table className="fx-tabela">
              <thead><tr><th>Box</th><th>Quadra</th><th>Ramo</th><th>App</th><th>Último acesso</th><th style={{ textAlign: 'right' }}>Denúncias enviadas</th><th /></tr></thead>
              <tbody>
                {cad.map((c) => (
                  <tr key={c.box}>
                    <td className="cod">{c.box}</td><td>{c.quadra}</td><td>{c.ramo}</td>
                    <td><Status tom={tomApp(c.app)}>{c.app}</Status></td>
                    <td className="num">{c.ultimo}</td>
                    <td className="num" style={{ textAlign: 'right' }}>{c.denuncias}</td>
                    <td><div className="fx-acoes-txt">{c.app === 'Pendente' ? <button type="button" className="forte">Aprovar acesso</button> : <button type="button">Ver</button>}</div></td>
                  </tr>
                ))}
                {!cad.length && <tr><td colSpan={7} style={{ color: 'var(--texto-3)', padding: 24, textAlign: 'center' }}>Nenhum feirante encontrado.</td></tr>}
              </tbody>
            </table>
          </>
        )}
      </div>
      {aba === 'avisos' && (
        <div className="fx-caixa" style={{ marginTop: 16 }}>
          <div className="fx-caixa-cab"><h2>Novo aviso</h2></div>
          <div className="fx-caixa-corpo fx-linha" style={{ alignItems: 'flex-end' }}>
            <label className="fx-campo" style={{ flex: 1 }}>
              <span className="fx-rotulo">Mensagem</span>
              <input placeholder="Ex.: Reforço de ronda na Quadra B entre 9 h e 11 h" style={{ width: '100%' }} />
            </label>
            <label className="fx-campo">
              <span className="fx-rotulo">Público</span>
              <select defaultValue="Todos">
                {['Todos', 'Quadra A', 'Quadra B', 'Quadra C', 'Quadra D', 'Camelódromo', 'Estacionamento'].map((q) => <option key={q}>{q}</option>)}
              </select>
            </label>
            <label className="fx-campo">
              <span className="fx-rotulo">Envio</span>
              <select defaultValue="Agora"><option>Agora</option><option>Agendar</option></select>
            </label>
            <button type="button" className="fx-btn primario" style={{ height: 30 }}>Enviar aviso</button>
          </div>
        </div>
      )}
    </Pagina>
  );
}

/** Demonstração: dados de exemplo. Real/Teste: só dados verdadeiros (nunca se misturam). */
export default function FeirantesPagina() {
  const modo = useModo();
  return modo === 'demo' ? <FeirantesDemo /> : <SemDadosReais titulo="Feirantes" item="feirantes" texto="O app dos feirantes ainda não existe. Esta tela fica vazia no modo Real até ele ser lançado." />;
}
