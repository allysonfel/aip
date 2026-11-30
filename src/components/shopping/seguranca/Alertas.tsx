'use client';

import Link from 'next/link';
import { useMemo, useState, useTransition } from 'react';
import { Planta } from '@/components/shopping/Planta';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import type { Autoridade } from '@/lib/shopping/modulosTipos';
import type { Andar } from '@/lib/shopping/planta';
import { nomeCurto, type FotoSim } from '@/lib/shopping/simSeguranca';
import { NOME_GRUPO, NOME_PRIORIDADE, NOME_STATUS, TIPOS_ALERTA, type GrupoAlerta, type StatusAlerta, type TipoAlerta } from '@/lib/shopping/tiposAlerta';
import { mudarStatus, registrarAcionamento } from '@/app/(sistema)/shopping-caruaru/(area-logada)/seguranca/acoes';
import { CenaSimulada, cameraDemoMaisPerto } from './Cena';

/** Alerta pronto para a tela (vem do banco, do motor ou da simulação). */
export type ItemAlerta = {
  chave: string;
  idDb: number | null; // null = simulação (nada é gravado)
  tipo: TipoAlerta;
  titulo: string;
  descricao: string;
  quando: string; // "14:32" ou "28/11 14:32"
  ts: number;
  camera: string | null;
  cameraNome: string | null;
  andar: Andar | null;
  x: number | null;
  y: number | null;
  status: StatusAlerta;
  prioridade: number;
  foto: FotoSim | string | null; // desenho (simulação) ou URL/data URL da imagem
  placa?: string | null;
  comparar?: { esquerda: { rotulo: string; foto: FotoSim | string | null }; direita: { rotulo: string; foto: FotoSim | string | null }; semelhanca?: number } | null;
  historico: { quando: string; texto: string }[];
  origem: string;
};

const TOM_STATUS: Record<StatusAlerta, 'error' | 'warning' | 'success' | 'neutral'> = { novo: 'error', em_atendimento: 'warning', confirmado: 'success', descartado: 'neutral', encerrado: 'neutral' };

export function Foto({ foto, rotulo, hora, className = '' }: { foto: FotoSim | string | null; rotulo?: string; hora?: string; className?: string }) {
  if (!foto) return <div className={cn('flex aspect-[5/3] items-center justify-center rounded-sm bg-surface-container-low text-xs text-on-surface-variant', className)}>Sem imagem</div>;
  if (typeof foto === 'string') return <img src={foto} alt={rotulo ?? 'Imagem do alerta'} className={cn('aspect-[5/3] w-full rounded-sm bg-black object-contain', className)} />;
  return <CenaSimulada foto={foto} rotulo={rotulo} hora={hora} className={className} />;
}

export function SeloStatus({ status }: { status: StatusAlerta }) {
  return <Badge variant={TOM_STATUS[status]}>{NOME_STATUS[status]}</Badge>;
}

export function SeloPrioridade({ p }: { p: number }) {
  return <Badge variant={p === 1 ? 'error' : p === 2 ? 'warning' : 'neutral'}>{NOME_PRIORIDADE[(p as 1 | 2 | 3) ?? 3]}</Badge>;
}

/** Lista + detalhe. Usada na Central e nas abas que mostram só alguns tipos. */
export function PainelAlertas({ itens, autoridades, grupos, vazio = 'Nenhum alerta no período.' }: { itens: ItemAlerta[]; autoridades: Autoridade[]; grupos?: GrupoAlerta[]; vazio?: string }) {
  const [grupo, setGrupo] = useState<GrupoAlerta | ''>('');
  const [soAbertos, setSoAbertos] = useState(false);
  const [locais, setLocais] = useState<Record<string, { status: StatusAlerta; nota: string[] }>>({});
  const lista = useMemo(
    () =>
      itens
        .map((i) => (locais[i.chave] ? { ...i, status: locais[i.chave].status, historico: [...i.historico, ...locais[i.chave].nota.map((t) => ({ quando: 'agora', texto: t }))] } : i))
        .filter((i) => (!grupo || TIPOS_ALERTA[i.tipo].grupo === grupo) && (!soAbertos || i.status === 'novo' || i.status === 'em_atendimento'))
        .sort((a, b) => b.ts - a.ts),
    [itens, grupo, soAbertos, locais]
  );
  const [selChave, setSel] = useState<string | null>(null);
  const sel = lista.find((i) => i.chave === selChave) ?? lista[0] ?? null;
  const gruposPresentes = grupos ?? ([...new Set(itens.map((i) => TIPOS_ALERTA[i.tipo].grupo))] as GrupoAlerta[]);
  const abertos = itens.filter((i) => (locais[i.chave]?.status ?? i.status) === 'novo').length;

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
      <div className="xl:col-span-2">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {gruposPresentes.length > 1 && (
            <select value={grupo} onChange={(e) => setGrupo(e.target.value as GrupoAlerta | '')} className="h-9 rounded-md border border-outline-variant bg-surface px-2 text-sm text-on-surface">
              <option value="">Todos os tipos</option>
              {gruposPresentes.map((g) => (
                <option key={g} value={g}>
                  {NOME_GRUPO[g]}
                </option>
              ))}
            </select>
          )}
          <label className="flex items-center gap-1.5 text-sm text-on-surface">
            <input type="checkbox" checked={soAbertos} onChange={(e) => setSoAbertos(e.target.checked)} />
            Só abertos
          </label>
          <span className="ml-auto text-xs text-on-surface-variant">{abertos} sem confirmação</span>
        </div>
        <ul className="flex max-h-[70vh] flex-col gap-2 overflow-y-auto pr-1">
          {lista.map((i) => (
            <li key={i.chave}>
              <button onClick={() => setSel(i.chave)} className={cn('flex w-full gap-3 rounded-sm border p-2 text-left transition-colors', sel?.chave === i.chave ? 'border-primary bg-surface-container-low ring-2 ring-primary/25' : 'border-outline-variant hover:bg-surface-container-low')}>
                <div className="w-24 shrink-0">
                  <Foto foto={i.foto} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 text-sm font-semibold text-on-surface">{i.titulo}</p>
                  <p className="mt-0.5 text-xs text-on-surface-variant">
                    {i.quando}
                    {i.cameraNome ? ` · ${nomeCurto(i.cameraNome)}` : ''}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    <SeloStatus status={i.status} />
                    {i.prioridade === 1 && <SeloPrioridade p={1} />}
                  </div>
                </div>
              </button>
            </li>
          ))}
          {!lista.length && <li className="rounded-sm border border-dashed border-outline-variant p-6 text-center text-sm text-on-surface-variant">{vazio}</li>}
        </ul>
      </div>
      <div className="xl:col-span-3">{sel ? <DetalheAlerta key={sel.chave} a={sel} autoridades={autoridades} mudarLocal={(status, nota) => setLocais((l) => ({ ...l, [sel.chave]: { status, nota: [...(l[sel.chave]?.nota ?? []), nota] } }))} /> : null}</div>
    </div>
  );
}

export function DetalheAlerta({ a, autoridades, mudarLocal }: { a: ItemAlerta; autoridades: Autoridade[]; mudarLocal: (s: StatusAlerta, nota: string) => void }) {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [acionar, setAcionar] = useState(false);
  const info = TIPOS_ALERTA[a.tipo];
  const camDemo = a.camera?.startsWith('demo-') ? a.camera : a.andar && a.x != null && a.y != null ? cameraDemoMaisPerto(a.andar, a.x, a.y) : null;

  function mudar(status: StatusAlerta) {
    const nota = `${NOME_STATUS[status]} por você`;
    if (a.idDb == null) return mudarLocal(status, `${nota} (simulação, não gravado)`);
    iniciar(async () => {
      const r = await mudarStatus(a.idDb!, status);
      if (!r.ok) setErro(r.erro);
      else mudarLocal(status, nota);
    });
  }

  return (
    <div className="rounded-md border border-outline-variant bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-on-surface-variant">{info.nome}</p>
          <h3 className="text-lg font-bold leading-tight text-on-surface">{a.titulo}</h3>
          <p className="mt-1 text-xs text-on-surface-variant">
            {a.quando}
            {a.cameraNome ? ` · ${a.cameraNome}` : ''}
            {a.idDb == null && a.origem === 'simulacao' ? ' · simulação' : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          <SeloPrioridade p={a.prioridade} />
          <SeloStatus status={a.status} />
        </div>
      </div>

      {a.comparar ? (
        <div className="mx-auto grid max-w-lg grid-cols-2 gap-2">
          {[a.comparar.esquerda, a.comparar.direita].map((l, i) => (
            <div key={i}>
              <Foto foto={l.foto} rotulo={l.rotulo} />
              <p className="mt-1 text-center text-xs text-on-surface-variant">{l.rotulo}</p>
            </div>
          ))}
          {a.comparar.semelhanca != null && <p className="col-span-2 text-center text-sm font-semibold text-on-surface">Semelhança: {a.comparar.semelhanca}%</p>}
        </div>
      ) : (
        <div className="mx-auto max-w-md"><Foto foto={a.foto} rotulo={a.cameraNome ? nomeCurto(a.cameraNome) : undefined} hora={a.quando} /></div>
      )}
      <p className="mt-3 text-sm text-on-surface">{a.descricao}</p>

      <div className="mt-3 flex flex-wrap gap-2">
        {camDemo && (
          <Link href={`/shopping-caruaru/ao-vivo?camera=${encodeURIComponent(camDemo)}`} className="inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-semibold text-on-primary hover:opacity-90">
            Acompanhar ao vivo
          </Link>
        )}
        {(a.status === 'novo' || a.status === 'em_atendimento') && (
          <>
            {a.status === 'novo' && (
              <Button size="sm" variant="outline" disabled={pendente} onClick={() => mudar('em_atendimento')}>
                Estou atendendo
              </Button>
            )}
            <Button size="sm" variant="outline" disabled={pendente} onClick={() => mudar('confirmado')}>
              Confirmar
            </Button>
            <Button size="sm" variant="outline" disabled={pendente} onClick={() => mudar('descartado')}>
              Descartar
            </Button>
          </>
        )}
        {a.status !== 'encerrado' && (
          <Button size="sm" variant="outline" disabled={pendente} onClick={() => mudar('encerrado')}>
            Encerrar
          </Button>
        )}
        <Button size="sm" variant="danger" onClick={() => setAcionar(true)}>
          Acionar autoridade
        </Button>
      </div>
      {erro && <p className="mt-2 text-sm text-error">{erro}</p>}

      {a.andar && a.x != null && a.y != null && (
        <div className="mt-4">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Local na planta · {a.andar === 'T' ? 'Térreo' : 'Piso 1'}</p>
          <Planta andar={a.andar} marcadores={[{ x: a.x, y: a.y, rotulo: a.cameraNome ? nomeCurto(a.cameraNome) : 'Câmera', tom: 'alerta' }]} />
        </div>
      )}

      <div className="mt-4">
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Histórico</p>
        <ul className="flex flex-col gap-1 text-xs text-on-surface-variant">
          {a.historico.map((h, i) => (
            <li key={i}>
              <span className="font-mono text-on-surface">{h.quando}</span> · {h.texto}
            </li>
          ))}
        </ul>
      </div>
      {acionar && <AcionarAutoridade alerta={a} autoridades={autoridades} fechar={() => setAcionar(false)} />}
    </div>
  );
}

/** Resumo do alerta para mandar à autoridade ou à segurança parceira. */
export function resumoAlerta(a: Pick<ItemAlerta, 'tipo' | 'titulo' | 'descricao' | 'quando' | 'cameraNome' | 'placa'>, shopping = 'Caruaru Shopping'): string {
  return [
    `${shopping} · ${TIPOS_ALERTA[a.tipo].nome}`,
    a.titulo,
    `Horário: ${a.quando}`,
    a.cameraNome ? `Local: ${a.cameraNome}` : null,
    a.placa ? `Placa: ${a.placa}` : null,
    `Descrição: ${a.descricao}`,
    'Imagens guardadas no sistema AIP para a polícia.',
  ]
    .filter(Boolean)
    .join('\n');
}

export function AcionarAutoridade({ alerta, autoridades, fechar }: { alerta: ItemAlerta; autoridades: Autoridade[]; fechar: () => void }) {
  const [destino, setDestino] = useState(autoridades[0]?.id ?? '');
  const [resumo, setResumo] = useState(() => resumoAlerta(alerta));
  const [registrado, setRegistrado] = useState<string | null>(null);
  const aut = autoridades.find((x) => x.id === destino);
  const so = (v: string) => v.replace(/\D/g, '');

  function registrar(canal: 'telefone' | 'whatsapp' | 'email' | 'copia') {
    setRegistrado(canal);
    if (alerta.idDb != null) void registrarAcionamento(alerta.idDb, aut?.nome ?? 'autoridade', canal, resumo);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Acionar autoridade">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-md bg-surface p-5 shadow-xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h3 className="text-lg font-bold text-on-surface">Acionar autoridade</h3>
          <button onClick={fechar} className="text-sm text-on-surface-variant hover:text-on-surface" aria-label="Fechar">
            Fechar
          </button>
        </div>
        <a href="tel:190" onClick={() => registrar('telefone')} className="mb-4 flex items-center justify-between rounded-md bg-error px-4 py-3 text-on-error">
          <span className="text-sm font-semibold">Emergência: Polícia Militar</span>
          <span className="text-3xl font-bold tracking-wider">190</span>
        </a>
        <label className="mb-1 block text-xs font-medium text-on-surface-variant">Enviar o resumo para</label>
        <select value={destino} onChange={(e) => setDestino(e.target.value)} className="mb-3 h-10 w-full rounded-md border border-outline-variant bg-surface px-2 text-sm text-on-surface">
          {autoridades.map((a) => (
            <option key={a.id} value={a.id}>
              {a.nome}
              {a.telefone ? ` · ${a.telefone}` : ''}
            </option>
          ))}
        </select>
        <textarea value={resumo} onChange={(e) => setResumo(e.target.value)} rows={8} className="w-full rounded-md border border-outline-variant bg-surface p-2 font-mono text-xs text-on-surface" />
        <div className="mt-3 grid grid-cols-2 gap-2">
          {aut?.telefone && (
            <a href={`tel:${so(aut.telefone)}`} onClick={() => registrar('telefone')} className="inline-flex h-10 items-center justify-center rounded-md border border-outline-variant text-sm font-semibold text-on-surface hover:bg-surface-container-low">
              Ligar {aut.telefone}
            </a>
          )}
          <a
            href={`https://wa.me/${aut?.whatsapp ? so(aut.whatsapp) : ''}?text=${encodeURIComponent(resumo)}`}
            target="_blank"
            rel="noreferrer"
            onClick={() => registrar('whatsapp')}
            className="inline-flex h-10 items-center justify-center rounded-md border border-outline-variant text-sm font-semibold text-on-surface hover:bg-surface-container-low"
          >
            Abrir no WhatsApp
          </a>
          {aut?.email && (
            <a href={`mailto:${aut.email}?subject=${encodeURIComponent(`Alerta: ${alerta.titulo}`)}&body=${encodeURIComponent(resumo)}`} onClick={() => registrar('email')} className="inline-flex h-10 items-center justify-center rounded-md border border-outline-variant text-sm font-semibold text-on-surface hover:bg-surface-container-low">
              Enviar e-mail
            </a>
          )}
          <button
            onClick={() => {
              void navigator.clipboard?.writeText(resumo);
              registrar('copia');
            }}
            className="inline-flex h-10 items-center justify-center rounded-md border border-outline-variant text-sm font-semibold text-on-surface hover:bg-surface-container-low"
          >
            Copiar resumo
          </button>
        </div>
        {registrado && <p className="mt-3 text-xs text-on-surface-variant">{alerta.idDb == null ? 'Simulação: o acionamento não é gravado.' : 'Acionamento registrado no histórico do alerta.'}</p>}
        <p className="mt-2 text-[11px] text-on-surface-variant">Os contatos ficam em Segurança · Avisos e autoridades. A foto e o vídeo seguem guardados no sistema para entregar à polícia.</p>
      </div>
    </div>
  );
}
