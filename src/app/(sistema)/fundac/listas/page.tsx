'use client';

// Listas (acesso restrito): Radar AIP e Lista negra Fundac. Sem fotos reais: o quadro fica vazio.
import { SemDadosReais } from '@/components/fundac/real/comum';
import { useModo } from '@/components/fundac/Shell';
import { useState } from 'react';
import { IcCadeado, IcImagem } from '@/components/fundac/Icones';
import { Abas, Pagina } from '@/components/fundac/ui';
import { LISTA_NEGRA, RADAR_AIP, type RegistroLista } from '@/lib/fundac/dados';

type Aba = 'radar' | 'negra';

function ListasDemo() {
  const [aba, setAba] = useState<Aba>('radar');
  const [negra, setNegra] = useState<RegistroLista[]>(LISTA_NEGRA);
  const [incluindo, setIncluindo] = useState(false);
  const [novo, setNovo] = useState({ descricao: '', origem: '', bo: '' });
  const lista: RegistroLista[] = aba === 'radar' ? RADAR_AIP : negra;
  const incluir = (e: React.FormEvent) => {
    e.preventDefault();
    if (!novo.origem.trim()) return;
    const num = Math.max(...negra.map((x) => Number(x.id.slice(3)))) + 1;
    const id = `LN-${String(num).padStart(4, '0')}`;
    setNegra([
      { id, identificacao: `Registro ${id} · ${novo.descricao.trim() || 'sem descrição'}`, origem: novo.origem.trim(), fonte: novo.bo.trim() ? `BO nº ${novo.bo.trim()}` : undefined, inclusao: new Date().toLocaleDateString('pt-BR'), ultima: 'Sem registro na feira' },
      ...negra,
    ]);
    setNovo({ descricao: '', origem: '', bo: '' });
    setIncluindo(false);
  };
  return (
    <Pagina titulo="Listas" sub="Acesso restrito · cada consulta fica registrada" item="listas">
      <div className="fx-linha" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
        <Abas abas={[{ id: 'radar', nome: 'Radar AIP' }, { id: 'negra', nome: 'Lista negra Fundac' }]} ativa={aba} aoTrocar={setAba} />
        <span className="fx-rotulo" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><IcCadeado tamanho={13} /> Restrito ao perfil Admin</span>
      </div>
      <p style={{ color: 'var(--texto-2)', margin: '0 0 14px', fontSize: 13 }}>
        {aba === 'radar'
          ? 'Pessoas divulgadas oficialmente pela polícia. O aparecimento em qualquer câmera da feira gera alerta crítico.'
          : 'Pessoas incluídas pela administração da feira. O aparecimento em qualquer câmera da feira gera alerta alto.'}
      </p>
      <div className="fx-caixa">
        <table className="fx-tabela">
          <thead>
            <tr><th style={{ width: 72 }}>Foto</th><th>Identificação</th><th>Origem</th><th>Data de inclusão</th><th>Última aparição</th><th /></tr>
          </thead>
          <tbody>
            {lista.map((p) => (
              <tr key={p.id}>
                <td><div className="fx-foto"><IcImagem tamanho={18} /></div></td>
                <td><div className="cod">{p.id}</div><div style={{ color: 'var(--texto-2)' }}>{p.identificacao.split(' · ').slice(1).join(' · ')}</div></td>
                <td><div>{p.origem}</div>{p.fonte && <div style={{ color: 'var(--texto-3)', fontSize: 12 }}>{p.fonte}</div>}</td>
                <td className="num">{p.inclusao}</td>
                <td className="num">{p.ultima}</td>
                <td><div className="fx-acoes-txt"><button type="button">Ver histórico</button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {aba === 'radar' ? (
        <div className="fx-linha" style={{ marginTop: 12 }}>
          <button type="button" className="fx-btn">Incluir registro</button>
          <span style={{ color: 'var(--texto-3)', fontSize: 12 }}>Lista permanente, sem prazo de validade. Cada inclusão cita a fonte oficial da divulgação.</span>
        </div>
      ) : incluindo ? (
        <form className="fx-caixa" style={{ marginTop: 12 }} onSubmit={incluir}>
          <div className="fx-caixa-cab"><h2>Incluir na Lista negra Fundac</h2></div>
          <div className="fx-caixa-corpo fx-linha" style={{ alignItems: 'flex-end' }}>
            <label className="fx-campo" style={{ flex: 1 }}>
              <span className="fx-rotulo">Descrição</span>
              <input value={novo.descricao} onChange={(e) => setNovo({ ...novo, descricao: e.target.value })} placeholder="Ex.: masculino, 25–35 anos" style={{ width: '100%' }} />
            </label>
            <label className="fx-campo" style={{ flex: 1.4 }}>
              <span className="fx-rotulo">Origem</span>
              <input required value={novo.origem} onChange={(e) => setNovo({ ...novo, origem: e.target.value })} placeholder="Ex.: Registro da administração, Ocorrência interna" style={{ width: '100%' }} />
            </label>
            <label className="fx-campo">
              <span className="fx-rotulo">Nº do BO (opcional)</span>
              <input value={novo.bo} onChange={(e) => setNovo({ ...novo, bo: e.target.value })} placeholder="Se existir" />
            </label>
            <button type="submit" className="fx-btn primario" style={{ height: 30 }}>Incluir</button>
            <button type="button" className="fx-btn" style={{ height: 30 }} onClick={() => setIncluindo(false)}>Cancelar</button>
          </div>
        </form>
      ) : (
        <div className="fx-linha" style={{ marginTop: 12 }}>
          <button type="button" className="fx-btn" onClick={() => setIncluindo(true)}>Incluir registro</button>
        </div>
      )}
    </Pagina>
  );
}

/** Demonstração: dados de exemplo. Real/Teste: só dados verdadeiros (nunca se misturam). */
export default function ListasPagina() {
  const modo = useModo();
  return modo === 'demo' ? <ListasDemo /> : <SemDadosReais titulo="Listas" item="listas" texto="A lista de restrição ainda não está ligada às câmeras. O Radar fica só no modo Demonstração por enquanto." />;
}
