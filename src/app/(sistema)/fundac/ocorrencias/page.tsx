'use client';

// Ocorrências: tabela com situação e responsável; ao clicar, detalhe com vídeo (vazio), linha do tempo e exportação em PDF.
import { OcorrenciasReal } from '@/components/fundac/real/OcorrenciasReal';
import { useModo } from '@/components/fundac/Shell';
import { useState } from 'react';
import { IcExportar } from '@/components/fundac/Icones';
import { Pagina, Status, VideoVazio } from '@/components/fundac/ui';
import { OCORRENCIAS, SITUACOES_OCORRENCIA, type SituacaoOcorrencia } from '@/lib/fundac/dados';

type Oc = (typeof OCORRENCIAS)[number];
const tom = (s: SituacaoOcorrencia) => (s === 'Aberta' ? 'ciano' : s === 'Em análise' ? 'atencao' : s === 'Encaminhada' ? 'alto' : 'off');
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Abre o relatório em uma janela de impressão; o navegador salva em PDF. */
function exportarPDF(o: Oc) {
  const w = window.open('', '_blank', 'width=820,height=1000');
  if (!w) return;
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${o.id}</title>
<style>body{font:13px/1.5 -apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:#15181b;margin:40px}
h1{font-size:18px;margin:0 0 2px}.sub{color:#535b63;margin:0 0 20px}table{border-collapse:collapse;width:100%;margin-bottom:20px}
td{padding:6px 8px;border-bottom:1px solid #dadde1;vertical-align:top}td:first-child{width:130px;color:#535b63;text-transform:uppercase;font-size:10px;letter-spacing:.1em}
h2{font-size:11px;letter-spacing:.12em;text-transform:uppercase;margin:0 0 8px}.v{height:160px;border:1px solid #dadde1;display:flex;align-items:center;justify-content:center;color:#7b838b;margin-bottom:20px}</style></head><body>
<h1>Relatório de ocorrência ${esc(o.id)}</h1><p class="sub">Central de monitoramento · Feira da Sulanca · FUNDAC</p>
<table><tr><td>Tipo</td><td>${esc(o.tipo)}</td></tr><tr><td>Local</td><td>${esc(o.local)}</td></tr><tr><td>Câmera</td><td>${esc(o.camera)}</td></tr>
<tr><td>Data e hora</td><td>${esc(o.dataHora)}</td></tr><tr><td>Situação</td><td>${esc(o.situacao)}</td></tr><tr><td>Responsável</td><td>${esc(o.responsavel)}</td></tr>
<tr><td>Resumo</td><td>${esc(o.resumo)}</td></tr></table>
<div class="v">Imagem da ocorrência · aguardando integração</div>
<h2>Linha do tempo</h2><table>${o.linha.map((l) => `<tr><td>${esc(l.hora)}</td><td>${esc(l.texto)}</td></tr>`).join('')}</table>
</body></html>`);
  w.document.close();
  w.focus();
  w.print();
}

function OcorrenciasDemo() {
  const [sel, setSel] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<SituacaoOcorrencia | ''>('');
  const lista = OCORRENCIAS.filter((x) => !filtro || x.situacao === filtro);
  const o = OCORRENCIAS.find((x) => x.id === sel);
  return (
    <Pagina titulo="Ocorrências" sub="Registros abertos a partir de alertas e denúncias" item="ocorrencias">
      <div className="fx-linha" style={{ justifyContent: 'space-between', marginBottom: 16 }}>
        <div className="fx-filtros" role="group" aria-label="Situação">
          <button type="button" className={!filtro ? 'ativo' : ''} aria-pressed={!filtro} onClick={() => setFiltro('')}>Todas</button>
          {SITUACOES_OCORRENCIA.map((s) => (
            <button key={s} type="button" className={filtro === s ? 'ativo' : ''} aria-pressed={filtro === s} onClick={() => setFiltro(filtro === s ? '' : s)}>
              {s} <span className="num" style={{ color: 'var(--texto-3)', marginLeft: 4 }}>{OCORRENCIAS.filter((x) => x.situacao === s).length}</span>
            </button>
          ))}
        </div>
        <span className="fx-rotulo">{lista.length} registros</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: o ? 'minmax(0, 1fr) 400px' : 'minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
        <div className="fx-caixa">
          <table className="fx-tabela">
            <thead><tr><th>Código</th><th>Tipo</th><th>Local</th><th>Câmera</th><th>Data/hora</th><th>Situação</th><th>Responsável</th></tr></thead>
            <tbody>
              {lista.map((x) => (
                <tr key={x.id} onClick={() => setSel(x.id === sel ? null : x.id)} className={x.id === sel ? 'ativo' : ''} style={{ cursor: 'pointer' }}>
                  <td className="cod">{x.id}</td><td>{x.tipo}</td><td>{x.local}</td><td className="cod">{x.camera}</td><td className="num">{x.dataHora}</td>
                  <td><Status tom={tom(x.situacao)}>{x.situacao}</Status></td><td>{x.responsavel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {o && (
          <section className="fx-caixa">
            <div className="fx-caixa-cab">
              <h2>{o.id}</h2>
              <button type="button" className="fx-texto-btn" onClick={() => setSel(null)}>Fechar</button>
            </div>
            <div className="fx-caixa-corpo">
              <VideoVazio rotulo={o.camera} texto="Vídeo / foto da ocorrência · aguardando integração" />
              <p style={{ margin: '12px 0 0', color: 'var(--texto-2)', fontSize: 13 }}>{o.resumo}</p>
              <dl className="fx-dados">
                <dt className="fx-rotulo">Tipo</dt><dd>{o.tipo}</dd>
                <dt className="fx-rotulo">Local</dt><dd>{o.local}</dd>
                <dt className="fx-rotulo">Data/hora</dt><dd className="num">{o.dataHora}</dd>
                <dt className="fx-rotulo">Situação</dt><dd><Status tom={tom(o.situacao)}>{o.situacao}</Status></dd>
                <dt className="fx-rotulo">Responsável</dt><dd>{o.responsavel}</dd>
              </dl>
              <div className="fx-rotulo" style={{ margin: '18px 0 8px' }}>Linha do tempo</div>
              <ol className="fx-linha-tempo">
                {o.linha.map((l, i) => (
                  <li key={i}><span className="num">{l.hora}</span>{l.texto}</li>
                ))}
              </ol>
              <button type="button" className="fx-btn primario" style={{ marginTop: 16, width: '100%', justifyContent: 'center', height: 34 }} onClick={() => exportarPDF(o)}>
                <IcExportar tamanho={14} /> Exportar relatório (PDF)
              </button>
            </div>
          </section>
        )}
      </div>
      {!o && <p style={{ color: 'var(--texto-3)', fontSize: 12, marginTop: 10 }}>Clique em uma ocorrência para ver o detalhe.</p>}
    </Pagina>
  );
}

/** Demonstração: dados de exemplo. Real/Teste: só dados verdadeiros (nunca se misturam). */
export default function OcorrenciasPagina() {
  const modo = useModo();
  return modo === 'demo' ? <OcorrenciasDemo /> : <OcorrenciasReal />;
}
