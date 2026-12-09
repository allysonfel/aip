'use client';

// Boletim AIP: notícias e avisos da região que afetam a feira, com filtro por categoria e período.
import { useState } from 'react';
import { PERIODO_VAZIO, Pagina, SeletorPeriodo, noPeriodoData, useAgora, type Periodo } from '@/components/fundac/ui';
import { BOLETIM, CATEGORIAS_BOLETIM, type CategoriaBoletim } from '@/lib/fundac/dados';

const fmt = (d: Date) =>
  `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })} · ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;

export default function Boletim() {
  const agora = useAgora();
  const [cat, setCat] = useState<CategoriaBoletim | ''>('');
  const [periodo, setPeriodo] = useState<Periodo>(PERIODO_VAZIO);
  // a lista só aparece depois de montar: as datas são relativas ao momento em que a página abre
  const itens = agora
    ? BOLETIM.map((b) => ({ ...b, quando: new Date(agora.getTime() - b.horasAtras * 3600000) })).filter(
        (b) => (!cat || b.categoria === cat) && noPeriodoData(periodo, b.quando, agora),
      )
    : [];
  return (
    <Pagina titulo="Boletim AIP" sub="Informações da região que podem afetar a feira · conteúdo de exemplo" item="boletim">
      <div className="fx-caixa" style={{ marginBottom: 16 }}>
        <div className="fx-caixa-corpo" style={{ display: 'grid', gap: 14 }}>
          <div>
            <div className="fx-rotulo" style={{ marginBottom: 6 }}>Categoria</div>
            <div className="fx-filtros" role="group" aria-label="Categoria">
              <button type="button" className={!cat ? 'ativo' : ''} aria-pressed={!cat} onClick={() => setCat('')}>Todas</button>
              {CATEGORIAS_BOLETIM.map((c) => (
                <button key={c} type="button" className={cat === c ? 'ativo' : ''} aria-pressed={cat === c} onClick={() => setCat(cat === c ? '' : c)}>{c}</button>
              ))}
            </div>
          </div>
          <SeletorPeriodo valor={periodo} aoMudar={setPeriodo} />
        </div>
      </div>
      <div className="fx-linha" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <span className="fx-rotulo">{itens.length} itens</span>
        <span className="fx-rotulo" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><i className="fx-marca-24h" aria-hidden="true" /> Últimas 24 h</span>
      </div>
      <div className="fx-caixa fx-boletim">
        {itens.map((b) => {
          const recente = b.horasAtras <= 24;
          return (
            <article key={b.id} className={recente ? 'recente' : ''}>
              <div className="meta">
                <span>{b.categoria}</span>
                <span>{b.regiao}</span>
                {recente && <span className="novo">Últimas 24 h</span>}
              </div>
              <h3>{b.titulo}</h3>
              <p>{b.resumo}</p>
              <div className="pe"><span>Fonte: {b.fonte}</span><span className="num">{fmt(b.quando)}</span></div>
            </article>
          );
        })}
        {agora && !itens.length && <div className="fx-vazio" style={{ border: 0 }}>Nenhum item com esses filtros.</div>}
      </div>
    </Pagina>
  );
}
