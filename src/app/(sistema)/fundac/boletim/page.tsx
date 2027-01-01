'use client';

// Boletim AIP em 3 abas: Notícias (fontes locais), Panorama (resumo inteligente da semana) e Recomendações.
import { SemDadosReais } from '@/components/fundac/real/comum';
import { useModo } from '@/components/fundac/Shell';
import { useState } from 'react';
import { Abas, Caixa, PERIODO_VAZIO, Pagina, SeletorPeriodo, n, noPeriodoData, useAgora, type Periodo } from '@/components/fundac/ui';
import { BOLETIM, CATEGORIAS_BOLETIM, PANORAMA as P, RECOMENDACOES as R, type CategoriaBoletim, type Nivel } from '@/lib/fundac/dados';

type Aba = 'noticias' | 'panorama' | 'recomendacoes';

const fmt = (d: Date) =>
  `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })} · ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
const variacao = (hoje: number, antes: number) => {
  const v = ((hoje - antes) / antes) * 100;
  return `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(0)}%`;
};
const corNivel: Record<Nivel, string> = { NORMAL: 'var(--ok)', ELEVADO: 'var(--atencao)', ALTO: 'var(--critico)' };
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

function BoletimDemo() {
  const [aba, setAba] = useState<Aba>('noticias');
  return (
    <Pagina titulo="Boletim AIP" sub="Notícias da região, panorama da semana e recomendações · conteúdo de exemplo" item="boletim">
      <Abas
        abas={[{ id: 'noticias', nome: 'Notícias' }, { id: 'panorama', nome: 'Panorama' }, { id: 'recomendacoes', nome: 'Recomendações' }]}
        ativa={aba}
        aoTrocar={setAba}
      />
      {aba === 'noticias' && <Noticias />}
      {aba === 'panorama' && <Panorama />}
      {aba === 'recomendacoes' && <Recomendacoes />}
    </Pagina>
  );
}

// ------------------------------------------------------------------ aba 1: notícias
function Noticias() {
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
    <>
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
        <span className="fx-rotulo">{itens.length} itens · fontes locais e oficiais</span>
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
    </>
  );
}

// ------------------------------------------------------------------ aba 2: panorama
function exportarPanorama() {
  const w = window.open('', '_blank', 'width=820,height=1000');
  if (!w) return;
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Panorama ${esc(P.semana)}</title>
<style>body{font:13px/1.5 -apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#15181b;margin:40px}h1{font-size:18px;margin:0}
.sub{color:#535b63;margin:2px 0 18px}h2{font-size:11px;letter-spacing:.12em;text-transform:uppercase;margin:22px 0 8px}
table{border-collapse:collapse;width:100%}td,th{padding:6px 8px;border-bottom:1px solid #dadde1;text-align:left;vertical-align:top}th{font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:#535b63}
.n{font-variant-numeric:tabular-nums;white-space:nowrap}</style></head><body>
<h1>Panorama da semana · ${esc(P.semana)}</h1><p class="sub">Boletim AIP · Feira da Sulanca · FUNDAC · publicado em ${esc(P.publicado)}</p>
<p><b>Nível de atenção: ${P.nivel}</b> — ${esc(P.motivo)}</p>
<h2>Resumo da semana</h2>${P.resumo.map((l) => `<p style="margin:0 0 4px">${esc(l)}</p>`).join('')}
<h2>Tendências e pontos de atenção</h2><table><tr><th>Tendência</th><th>Probabilidade</th><th>Confiança</th><th>Base</th></tr>
${P.tendencias.map((t) => `<tr><td>${esc(t.descricao)}</td><td class="n">${t.probabilidade}%</td><td>${t.confianca}</td><td>${esc(t.base)}</td></tr>`).join('')}</table>
<h2>A semana em números</h2><table>${P.numeros.map((x) => `<tr><td>${esc(x.rotulo)}</td><td class="n">${x.valor.toLocaleString('pt-BR')}</td><td class="n">${variacao(x.valor, x.anterior)} sobre a semana anterior</td></tr>`).join('')}</table>
<h2>Acerto das tendências</h2><p>${P.acerto.percentual}% das tendências se confirmaram em ${esc(P.acerto.periodo)} (${P.acerto.confirmadas} de ${P.acerto.total}).</p>
<h2>Fontes</h2>${P.fontes.map((f) => `<p style="margin:0 0 2px">${esc(f)}</p>`).join('')}
</body></html>`);
  w.document.close();
  w.focus();
  w.print();
}

function Panorama() {
  const [enviado, setEnviado] = useState('');
  const [historico, setHistorico] = useState(false);
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="fx-caixa">
        <div className="fx-caixa-corpo fx-panorama-cab">
          <div>
            <div className="fx-rotulo">Panorama da semana</div>
            <h2>Semana de {P.semana}</h2>
            <div className="pub">Publicado em {P.publicado}</div>
          </div>
          <div className="nivel">
            <div className="fx-rotulo">Nível de atenção da semana</div>
            <div className="valor"><i style={{ background: corNivel[P.nivel] }} aria-hidden="true" />{P.nivel}</div>
            <div className="motivo">{P.motivo}</div>
          </div>
          <div className="fx-acoes-txt" style={{ alignSelf: 'flex-start' }}>
            <button type="button" onClick={exportarPanorama}>Exportar PDF</button>
            <button type="button" className="forte" onClick={() => setEnviado(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }))}>
              {enviado ? `Enviado ao gestor às ${enviado}` : 'Enviar ao gestor'}
            </button>
          </div>
        </div>
      </section>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.6fr) minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 16 }}>
          <Caixa titulo="Resumo da semana">
            <ul className="fx-resumo">
              {P.resumo.map((l) => <li key={l}>{l}</li>)}
            </ul>
          </Caixa>
          <Caixa titulo="Tendências e pontos de atenção" semPadding>
            <ul className="fx-tendencias">
              {P.tendencias.map((t) => (
                <li key={t.descricao}>
                  <div className="prob">
                    <span className="num">{t.probabilidade}%</span>
                    <span className="fx-rotulo">Probabilidade</span>
                  </div>
                  <div>
                    <span className={`fx-status ${t.tipo === 'positiva' ? 'ok' : 'atencao'}`}><i aria-hidden="true" />{t.tipo === 'positiva' ? 'Tendência positiva' : 'Ponto de atenção'}</span>
                    <p className="desc">{t.descricao}</p>
                    <p className="info"><span>Confiança: <b>{t.confianca}</b></span><span>Base: {t.base}</span></p>
                  </div>
                </li>
              ))}
            </ul>
          </Caixa>
        </div>

        <div style={{ display: 'grid', gap: 16 }}>
          <Caixa titulo="A semana em números" semPadding>
            <table className="fx-tabela">
              <thead><tr><th>Indicador</th><th style={{ textAlign: 'right' }}>30/11 a 06/12</th><th style={{ textAlign: 'right' }}>vs. semana anterior</th></tr></thead>
              <tbody>
                {P.numeros.map((x) => (
                  <tr key={x.rotulo}>
                    <td>{x.rotulo}</td>
                    <td className="num" style={{ textAlign: 'right' }}>{n(x.valor)}</td>
                    <td className="num" style={{ textAlign: 'right', color: 'var(--texto-2)' }}>{variacao(x.valor, x.anterior)} <span style={{ color: 'var(--texto-3)' }}>({n(x.anterior)})</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Caixa>
          <Caixa titulo="Acerto das tendências">
            <div className="fx-acerto">
              <span className="num">{P.acerto.percentual}%</span>
              <span>das tendências se confirmaram em {P.acerto.periodo} ({P.acerto.confirmadas} de {P.acerto.total}).</span>
            </div>
            <button type="button" className="fx-texto-btn" style={{ marginTop: 10, color: 'var(--ciano-texto)' }} onClick={() => setHistorico((h) => !h)} aria-expanded={historico}>
              {historico ? 'Ocultar histórico' : 'Ver histórico de tendências'}
            </button>
            {historico && (
              <table className="fx-tabela" style={{ marginTop: 10 }}>
                <thead><tr><th>Semana</th><th>Tendência</th><th style={{ textAlign: 'right' }}>Prob.</th><th>Resultado</th></tr></thead>
                <tbody>
                  {P.historico.map((h) => (
                    <tr key={h.semana + h.descricao}>
                      <td className="num">{h.semana}</td><td style={{ whiteSpace: 'normal' }}>{h.descricao}</td>
                      <td className="num" style={{ textAlign: 'right' }}>{h.probabilidade}%</td>
                      <td><span className={`fx-status ${h.resultado === 'Confirmou' ? 'ok' : 'off'}`}><i aria-hidden="true" />{h.resultado}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Caixa>
          <Caixa titulo="Fontes">
            <ul className="fx-resumo fontes">
              {P.fontes.map((f) => <li key={f}>{f}</li>)}
            </ul>
          </Caixa>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ aba 3: recomendações
function Recomendacoes() {
  const [enviados, setEnviados] = useState<Record<string, boolean>>({});
  const base = (t: string) => <div className="fx-base">Base: {t}</div>;
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <p className="fx-nota">As recomendações ficam mais precisas conforme o sistema acumula dados de uso. As rondas partem principalmente de denúncias do app, avisos enviados, ocorrências e alertas confirmados; o fluxo de pessoas entra como fator complementar.</p>
      <Caixa titulo="Rondas sugeridas" semPadding>
        <table className="fx-tabela fx-tabela-alta">
          <thead><tr><th>Trecho</th><th>Dia / horário</th><th>Origem</th><th>Motivo</th></tr></thead>
          <tbody>
            {R.rondas.map((r) => (
              <tr key={r.id}>
                <td>{r.trecho}</td>
                <td className="num" style={{ whiteSpace: 'nowrap' }}>{r.quando}</td>
                <td><span className="fx-rotulo" style={{ color: 'var(--texto-2)' }}>{r.origem}</span></td>
                <td>{r.motivo}{base(r.base)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Caixa>
      <Caixa titulo="Câmeras para priorizar" semPadding>
        <table className="fx-tabela fx-tabela-alta">
          <thead><tr><th>Código</th><th>Local</th><th>Motivo</th></tr></thead>
          <tbody>
            {R.cameras.map((c) => (
              <tr key={c.codigo}>
                <td className="cod">{c.codigo}</td>
                <td>{c.local}</td>
                <td>{c.motivo}{base(c.base)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Caixa>
      <Caixa titulo="Avisos sugeridos aos feirantes" semPadding>
        <table className="fx-tabela fx-tabela-alta">
          <thead><tr><th>Aviso</th><th>Público</th><th /></tr></thead>
          <tbody>
            {R.avisos.map((a) => (
              <tr key={a.id}>
                <td>{a.texto}{base(a.base)}</td>
                <td>{a.publico}</td>
                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  {enviados[a.id] ? (
                    <span className="fx-status ok"><i aria-hidden="true" />Enviado</span>
                  ) : (
                    <div className="fx-acoes-txt" style={{ justifyContent: 'flex-end' }}>
                      <button type="button" className="forte" onClick={() => setEnviados((e) => ({ ...e, [a.id]: true }))}>Enviar pelo app</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Caixa>
    </div>
  );
}

/** Demonstração: dados de exemplo. Real/Teste: só dados verdadeiros (nunca se misturam). */
export default function BoletimPagina() {
  const modo = useModo();
  return modo === 'demo' ? <BoletimDemo /> : <SemDadosReais titulo="Boletim AIP" item="boletim" />;
}
