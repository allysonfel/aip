'use client';

import { useMemo, useState, useTransition } from 'react';
import { useSimulacaoShopping } from '@/components/shopping/AlternarSimulacao';
import { Secao, Tabela } from '@/components/shopping/Comum';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { agoraDemo } from '@/lib/shopping/demo';
import { itemDoBanco, itensSimulados, type AlertaSerial } from '@/lib/shopping/itensAlerta';
import type { Autoridade } from '@/lib/shopping/modulosTipos';
import { restricaoSimulada } from '@/lib/shopping/simSeguranca';
import { cadastrarRestricao, decidirReconhecimento, removerRestricao } from '@/app/(sistema)/shopping-caruaru/(area-logada)/seguranca/acoes';
import { Foto, PainelAlertas } from './Alertas';

export type CadastroTela = { id: number | string; codigo: string; nome: string | null; bo: string; motivo: string; foto: string | null; data: string; validade: string; vencido: boolean; criadoPor: string; criadoEm: string; removido: string | null };
const campo = 'h-10 w-full rounded-md border border-outline-variant bg-surface px-3 text-sm text-on-surface';
const br = (d: string) => d.split('-').reverse().join('/');

export function Restricao({ cadastros, reconhecimentos, autoridades, validadePadrao, semelhancaMin }: { cadastros: CadastroTela[]; reconhecimentos: AlertaSerial[]; autoridades: Autoridade[]; validadePadrao: number; semelhancaMin: number }) {
  const [simulacao] = useSimulacaoShopping();
  const [novo, setNovo] = useState(false);
  const [verRemovidos, setVerRemovidos] = useState(false);
  const lista = useMemo<CadastroTela[]>(
    () =>
      simulacao
        ? restricaoSimulada(agoraDemo().data).map((r) => ({ id: r.id, codigo: r.codigo, nome: null, bo: r.bo, motivo: r.motivo, foto: null, data: r.data, validade: r.validade, vencido: false, criadoPor: r.criadoPor, criadoEm: br(r.data), removido: null }))
        : cadastros,
    [simulacao, cadastros]
  );
  const itens = useMemo(() => {
    if (!simulacao) return reconhecimentos.map(itemDoBanco);
    const a = agoraDemo();
    return itensSimulados(a.data, a.hora * 60 + a.minuto, ['restricao']);
  }, [simulacao, reconhecimentos]);
  const ativos = lista.filter((c) => !c.removido);

  return (
    <div className="flex flex-col gap-6">
      <Secao titulo="Reconhecimentos para decidir" descricao={`Alerta quando a semelhança passa de ${semelhancaMin}%. A Segurança confirma ou descarta; tudo fica registrado.`}>
        <PainelAlertas itens={itens} autoridades={autoridades} vazio="Nenhum reconhecimento nos últimos 30 dias." />
        {!simulacao && reconhecimentos.length > 0 && <Decidir alertas={reconhecimentos.filter((r) => r.status === 'novo' || r.status === 'em_atendimento')} />}
      </Secao>

      <Secao
        titulo={`Pessoas na lista (${ativos.length})`}
        descricao="Os dados de rosto ficam só para quem está aqui. Rostos dos demais visitantes não são guardados."
        acao={!simulacao && <Button size="sm" onClick={() => setNovo(true)}>Cadastrar pessoa</Button>}
      >
        {novo && <Formulario validadePadrao={validadePadrao} fechar={() => setNovo(false)} />}
        <Tabela
          cabecalho={['Foto', 'Cadastro', 'BO', 'Motivo', 'Validade', 'Cadastrado por', '']}
          linhas={lista
            .filter((c) => verRemovidos || !c.removido)
            .map((c) => [
              <div key="f" className="w-16">{c.foto ? <img src={c.foto} alt={`Foto do cadastro ${c.codigo}`} className="h-16 w-16 rounded-sm object-cover" /> : <Foto foto={{ cor1: 'cinza', cor2: 'preto' }} />}</div>,
              <span key="c" className="font-medium">{c.codigo}{c.nome ? ` · ${c.nome}` : ''}</span>,
              c.bo,
              c.motivo,
              <span key="v">{br(c.validade)} {c.removido ? <Badge variant="neutral">removido</Badge> : c.vencido ? <Badge variant="warning">vencido</Badge> : null}</span>,
              `${c.criadoPor} · ${c.criadoEm}`,
              c.removido ? <span key="r" className="text-xs text-on-surface-variant">{c.removido}</span> : <Remover key="r" id={c.id} simulacao={simulacao} />,
            ])}
        />
        {!lista.length && <p className="mt-2 text-sm text-on-surface-variant">Ninguém cadastrado.</p>}
        <label className="mt-3 flex items-center gap-2 text-xs text-on-surface-variant">
          <input type="checkbox" checked={verRemovidos} onChange={(e) => setVerRemovidos(e.target.checked)} /> Mostrar removidos (histórico)
        </label>
        {simulacao && <p className="mt-2 text-xs text-on-surface-variant">Simulação: cadastros de exemplo, fictícios, sem foto de pessoas reais.</p>}
      </Secao>
    </div>
  );
}

function Decidir({ alertas }: { alertas: AlertaSerial[] }) {
  const [pendente, iniciar] = useTransition();
  const [feito, setFeito] = useState<Record<number, string>>({});
  if (!alertas.length) return null;
  return (
    <div className="mt-4 flex flex-col gap-2 border-t border-outline-variant pt-3">
      {alertas.map((a) => (
        <div key={a.id} className="flex flex-wrap items-center gap-2 text-sm">
          <span className="flex-1 text-on-surface">{a.titulo}</span>
          {feito[a.id] ? (
            <Badge variant="neutral">{feito[a.id]}</Badge>
          ) : (
            <>
              <Button size="sm" disabled={pendente} onClick={() => iniciar(async () => { await decidirReconhecimento(a.id, true, ''); setFeito((f) => ({ ...f, [a.id]: 'Confirmado' })); })}>É a pessoa</Button>
              <Button size="sm" variant="outline" disabled={pendente} onClick={() => iniciar(async () => { await decidirReconhecimento(a.id, false, ''); setFeito((f) => ({ ...f, [a.id]: 'Descartado' })); })}>Não é</Button>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

function Remover({ id, simulacao }: { id: number | string; simulacao: boolean }) {
  const [pendente, iniciar] = useTransition();
  if (simulacao || typeof id !== 'number') return null;
  return (
    <button
      disabled={pendente}
      className="text-xs text-error hover:underline"
      onClick={() => {
        const motivo = window.prompt('Motivo da remoção (fica registrado):');
        if (motivo?.trim()) iniciar(async () => void (await removerRestricao(id, motivo)));
      }}
    >
      Remover
    </button>
  );
}

function Formulario({ validadePadrao, fechar }: { validadePadrao: number; fechar: () => void }) {
  const [f, setF] = useState({ nome: '', bo: '', motivo: '', data: '', validadeMeses: validadePadrao, foto: '' });
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  function lerFoto(a: File) {
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const esc = Math.min(1, 640 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * esc);
        c.height = Math.round(img.height * esc);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        setF((x) => ({ ...x, foto: c.toDataURL('image/jpeg', 0.8) }));
      };
      img.src = String(r.result);
    };
    r.readAsDataURL(a);
  }
  return (
    <div className="mb-4 grid grid-cols-1 gap-3 rounded-md border border-outline-variant p-4 md:grid-cols-3">
      <input className={campo} placeholder="Nome (opcional)" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />
      <input className={campo} placeholder="Número do BO (obrigatório)" value={f.bo} onChange={(e) => setF({ ...f, bo: e.target.value })} />
      <input className={campo} type="date" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} aria-label="Data da ocorrência" />
      <input className={`${campo} md:col-span-2`} placeholder="Motivo" value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })} />
      <select className={campo} value={f.validadeMeses} onChange={(e) => setF({ ...f, validadeMeses: Number(e.target.value) })} aria-label="Validade">
        {[3, 6, 12, 18, 24].map((m) => <option key={m} value={m}>Válido por {m} meses</option>)}
      </select>
      <label className="flex items-center gap-3 rounded-md border border-dashed border-outline-variant p-3 text-sm text-on-surface md:col-span-3">
        {f.foto ? <img src={f.foto} alt="Foto do cadastro" className="h-16 w-16 rounded-sm object-cover" /> : null}
        <span className="flex-1">{f.foto ? 'Foto carregada (clique para trocar)' : 'Foto do rosto (obrigatória)'}</span>
        <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && lerFoto(e.target.files[0])} />
      </label>
      {erro && <p className="text-sm text-error md:col-span-3">{erro}</p>}
      <div className="flex gap-2 md:col-span-3">
        <Button size="sm" disabled={pendente} onClick={() => iniciar(async () => { const r = await cadastrarRestricao(f); if (!r.ok) setErro(r.erro); else fechar(); })}>Salvar cadastro</Button>
        <Button size="sm" variant="ghost" onClick={fechar}>Cancelar</Button>
      </div>
    </div>
  );
}
