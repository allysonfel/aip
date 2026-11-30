'use client';

import Link from 'next/link';
import { useMemo, useState, useTransition } from 'react';
import { useSimulacaoShopping } from '@/components/shopping/AlternarSimulacao';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { agoraDemo } from '@/lib/shopping/demo';
import { fmtMin } from '@/lib/shopping/simEstacionamento';
import { furtosSimulados, NOME_STATUS_FURTO, nomeCurto, type StatusFurto } from '@/lib/shopping/simSeguranca';
import { mudarStatusFurto } from '@/app/(sistema)/shopping-caruaru/(area-logada)/seguranca/acoes';
import { Foto } from './Alertas';

export type FurtoTela = { id: number | string; loja: string; oQue: string; quando: string; ocorrido: string; descricao: string; foto: string | null; status: StatusFurto; lojista: string | null; atencaoAte: string | null; linha: { quando: string; texto: string }[]; ultimoLocal?: string | null };
const ETAPAS: StatusFurto[] = ['recebido', 'em_busca', 'localizado', 'encerrado'];

export function ListaFurtos({ reais }: { reais: FurtoTela[] }) {
  const [simulacao] = useSimulacaoShopping();
  const lista = useMemo<FurtoTela[]>(() => {
    if (!simulacao) return reais;
    const a = agoraDemo();
    const ag = a.hora * 60 + a.minuto;
    return furtosSimulados(a.data, ag).map((f) => ({
      id: f.id, loja: f.loja, oQue: f.oQue, quando: fmtMin(f.minuto), ocorrido: fmtMin(f.minuto - 2), descricao: f.descricao.texto, foto: null, status: f.status, lojista: 'Lojista (simulação)',
      atencaoAte: f.status === 'em_busca' ? fmtMin(f.minuto + 60) : null, linha: f.linha.map((l) => ({ quando: fmtMin(l.minuto), texto: l.texto })),
      ultimoLocal: f.ultimoLocal ? `${nomeCurto(f.ultimoLocal.cameraNome)} às ${fmtMin(f.ultimoLocal.minuto)}${f.ultimoLocal.saida ? ` · passou pela ${f.ultimoLocal.saida}` : ' · não passou por nenhuma saída'}` : null,
    }));
  }, [simulacao, reais]);
  if (!lista.length) return <p className="rounded-md border border-dashed border-outline-variant p-8 text-center text-sm text-on-surface-variant">{simulacao ? 'Nenhum aviso simulado.' : 'Nenhum aviso de furto nos últimos 30 dias.'}</p>;
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {lista.map((f) => <Cartao key={f.id} f={f} simulacao={simulacao} />)}
    </div>
  );
}

function Cartao({ f, simulacao }: { f: FurtoTela; simulacao: boolean }) {
  const [status, setStatus] = useState(f.status);
  const [pendente, iniciar] = useTransition();
  const i = ETAPAS.indexOf(status);
  function mudar(s: StatusFurto) {
    if (simulacao || typeof f.id !== 'number') return setStatus(s);
    iniciar(async () => {
      const r = await mudarStatusFurto(f.id as number, s, '');
      if (r.ok) setStatus(s);
    });
  }
  return (
    <div className="rounded-md border border-outline-variant bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-on-surface-variant">{f.loja}</p>
          <h3 className="text-base font-bold text-on-surface">{f.oQue}</h3>
          <p className="text-xs text-on-surface-variant">
            Aviso às {f.quando} · ocorreu às {f.ocorrido}
            {f.lojista ? ` · ${f.lojista}` : ''}
          </p>
        </div>
        <Badge variant={status === 'encerrado' ? 'neutral' : status === 'localizado' ? 'success' : 'error'}>{NOME_STATUS_FURTO[status]}</Badge>
      </div>
      <div className="mt-3 flex gap-3">
        {f.foto && <div className="w-32 shrink-0"><Foto foto={f.foto} /></div>}
        <div className="min-w-0 text-sm text-on-surface">
          <p><span className="text-on-surface-variant">Pessoa:</span> {f.descricao || 'sem descrição'}</p>
          {f.ultimoLocal && <p className="mt-1"><span className="text-on-surface-variant">Vista por último:</span> {f.ultimoLocal}</p>}
          {f.atencaoAte && <p className="mt-1 text-xs font-semibold text-error">Câmeras das saídas em atenção até {f.atencaoAte}</p>}
        </div>
      </div>
      <ol className="mt-3 grid grid-cols-4 gap-1">
        {ETAPAS.map((e, k) => (
          <li key={e}>
            <button disabled={pendente} onClick={() => mudar(e)} className={cn('w-full rounded-sm py-1 text-[11px] font-semibold', k <= i ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high')}>
              {NOME_STATUS_FURTO[e]}
            </button>
          </li>
        ))}
      </ol>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href={`/shopping-caruaru/busca-pessoas?tipo=adulto&texto=${encodeURIComponent(f.descricao)}`} className="inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-semibold text-on-primary">
          Buscar esta pessoa nas câmeras
        </Link>
        {status !== 'encerrado' && <Button size="sm" variant="outline" disabled={pendente} onClick={() => mudar('encerrado')}>Encerrar</Button>}
      </div>
      {f.linha.length > 0 && (
        <ul className="mt-3 flex flex-col gap-0.5 border-t border-outline-variant pt-2 text-xs text-on-surface-variant">
          {f.linha.map((l, k) => <li key={k}><span className="font-mono text-on-surface">{l.quando}</span> · {l.texto}</li>)}
        </ul>
      )}
    </div>
  );
}
