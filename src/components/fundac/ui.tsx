'use client';

// Peças reutilizáveis da central: cabeçalho de página, relógio, status, vídeo vazio, restrição por perfil.
import { useEffect, useState } from 'react';
import { usePerfil } from './Shell';
import { Sino } from './Sino';
import { pode, type ItemId } from './perfis';
import { GRAVIDADES, type Gravidade } from '@/lib/fundac/dados';

/** Hora atual, atualizada a cada segundo (null antes de montar, para não divergir do servidor). */
export function useAgora() {
  const [agora, setAgora] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setAgora(new Date());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  return agora;
}

export function Relogio() {
  const agora = useAgora();
  const hora = agora ? agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '--:--:--';
  const data = agora ? agora.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }).replace('.', '') : '';
  return (
    <div className="fx-topo-dir">
      <Sino />
      <div className="fx-relogio">
        <div className="hora">{hora}</div>
        <div className="data">{data}</div>
      </div>
    </div>
  );
}

export function Cabecalho({ titulo, sub }: { titulo: string; sub?: string }) {
  return (
    <header className="fx-cabeca">
      <div>
        <h1>{titulo}</h1>
        {sub && <p className="sub">{sub}</p>}
      </div>
      <Relogio />
    </header>
  );
}

/** Página com cabeçalho de sistema e conteúdo rolável; bloqueia quem não tem permissão. */
export function Pagina({ titulo, sub, item, children }: { titulo: string; sub?: string; item: ItemId; children: React.ReactNode }) {
  const perfil = usePerfil();
  return (
    <>
      <Cabecalho titulo={titulo} sub={sub} />
      <div className="fx-conteudo">{pode(perfil, item) ? children : <div className="fx-aviso-acesso">Este perfil não tem acesso a esta página.</div>}</div>
    </>
  );
}

export const corGravidade = (g: Gravidade) => `var(--${g})`;
export const nomeGravidade = (g: Gravidade) => GRAVIDADES.find((x) => x.id === g)?.nome ?? g;

/** Status: quadrado de 6 px + texto em caixa alta pequena. */
export function Status({ tom, children }: { tom: 'critico' | 'alto' | 'atencao' | 'ok' | 'off' | 'ciano'; children: React.ReactNode }) {
  return (
    <span className={`fx-status ${tom}`}>
      <i aria-hidden="true" />
      {children}
    </span>
  );
}

/** Quadro de vídeo vazio (sem imagem até a integração com as câmeras). */
export function VideoVazio({ rotulo, texto = 'Aguardando integração', children }: { rotulo?: string; texto?: string; children?: React.ReactNode }) {
  return (
    <div className="fx-video">
      {rotulo && <span className="canto">{rotulo}</span>}
      {texto}
      {children}
    </div>
  );
}

export function Kpi({ rotulo, valor, det }: { rotulo: string; valor: React.ReactNode; det?: string }) {
  return (
    <div className="fx-kpi">
      <div className="fx-rotulo">{rotulo}</div>
      <div className="valor">{valor}</div>
      {det && <div className="det">{det}</div>}
    </div>
  );
}

export function Caixa({ titulo, acao, children, semPadding }: { titulo: string; acao?: React.ReactNode; children: React.ReactNode; semPadding?: boolean }) {
  return (
    <section className="fx-caixa">
      <div className="fx-caixa-cab">
        <h2>{titulo}</h2>
        {acao}
      </div>
      <div className={semPadding ? '' : 'fx-caixa-corpo'}>{children}</div>
    </section>
  );
}

/** Gráfico de barras simples por hora (sem biblioteca). `anteriores` marca, com um traço, o valor da semana anterior. */
export function BarrasHora({ valores, horaInicial, anteriores }: { valores: number[]; horaInicial: number; anteriores?: number[] }) {
  const max = Math.max(...valores, ...(anteriores ?? []));
  const h = (i: number) => `${String(horaInicial + i).padStart(2, '0')}h`;
  return (
    <div className="fx-barras">
      {valores.map((v, i) => (
        <div key={i} className={`col${v === Math.max(...valores) ? ' pico' : ''}`} title={`${h(i)}: ${v.toLocaleString('pt-BR')}${anteriores ? ` · semana anterior: ${anteriores[i].toLocaleString('pt-BR')}` : ''}`}>
          <span className="h">{v.toLocaleString('pt-BR')}</span>
          <div className="area">
            <div className="b" style={{ height: `${(v / max) * 100}%` }} />
            {anteriores && <i className="ant" style={{ bottom: `${(anteriores[i] / max) * 100}%` }} />}
          </div>
          <span className="h">{h(i)}</span>
        </div>
      ))}
    </div>
  );
}

export function Abas<T extends string>({ abas, ativa, aoTrocar }: { abas: { id: T; nome: string }[]; ativa: T; aoTrocar: (id: T) => void }) {
  return (
    <div className="fx-abas" role="tablist">
      {abas.map((a) => (
        <button key={a.id} type="button" role="tab" aria-selected={a.id === ativa} className={a.id === ativa ? 'ativo' : ''} onClick={() => aoTrocar(a.id)}>
          {a.nome}
        </button>
      ))}
    </div>
  );
}

export const n = (v: number) => v.toLocaleString('pt-BR');

/** Período usado em todas as buscas e filtros de data. "Personalizado" abre data e hora de início e de fim. */
export const PERIODOS = ['Última hora', 'Hoje', 'Ontem', 'Últimos 7 dias', 'Personalizado'] as const;
export type Periodo = { tipo: (typeof PERIODOS)[number] | ''; inicio: string; fim: string };
export const PERIODO_VAZIO: Periodo = { tipo: '', inicio: '', fim: '' };

export function SeletorPeriodo({ valor, aoMudar, rotulo = 'Período' }: { valor: Periodo; aoMudar: (p: Periodo) => void; rotulo?: string }) {
  return (
    <div>
      <div className="fx-rotulo" style={{ marginBottom: 6 }}>{rotulo}</div>
      <div className="fx-filtros" role="group" aria-label={rotulo}>
        {PERIODOS.map((p) => (
          <button key={p} type="button" className={valor.tipo === p ? 'ativo' : ''} aria-pressed={valor.tipo === p} onClick={() => aoMudar({ ...valor, tipo: valor.tipo === p ? '' : p })}>
            {p}
          </button>
        ))}
      </div>
      {valor.tipo === 'Personalizado' && (
        <div className="fx-periodo-pers">
          <label className="fx-campo">
            <span className="fx-rotulo">Início</span>
            <input type="datetime-local" value={valor.inicio} max={valor.fim || undefined} onChange={(e) => aoMudar({ ...valor, inicio: e.target.value })} />
          </label>
          <label className="fx-campo">
            <span className="fx-rotulo">Fim</span>
            <input type="datetime-local" value={valor.fim} min={valor.inicio || undefined} onChange={(e) => aoMudar({ ...valor, fim: e.target.value })} />
          </label>
        </div>
      )}
    </div>
  );
}

/** Diz se a data/hora (dd/mm/aaaa, hh:mm[:ss]) cai no período, tendo `agora` como referência. */
export function noPeriodo(p: Periodo, data: string, hora: string, agora: Date): boolean {
  const [d, m, a] = data.split('/').map(Number);
  const [hh, mm, ss = 0] = hora.split(':').map(Number);
  return noPeriodoData(p, new Date(a, m - 1, d, hh, mm, ss), agora);
}

/** Diz se o instante cai no período, tendo `agora` como referência. */
export function noPeriodoData(p: Periodo, quando: Date, agora: Date): boolean {
  if (!p.tipo) return true;
  const t = quando.getTime();
  const hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()).getTime();
  const dia = 86400000;
  switch (p.tipo) {
    case 'Última hora': return t >= agora.getTime() - 3600000 && t <= agora.getTime();
    case 'Hoje': return t >= hoje && t < hoje + dia;
    case 'Ontem': return t >= hoje - dia && t < hoje;
    case 'Últimos 7 dias': return t >= hoje - 6 * dia && t < hoje + dia;
    case 'Personalizado': {
      const ini = p.inicio ? new Date(p.inicio).getTime() : -Infinity;
      const fim = p.fim ? new Date(p.fim).getTime() : Infinity;
      return t >= ini && t <= fim;
    }
  }
}
