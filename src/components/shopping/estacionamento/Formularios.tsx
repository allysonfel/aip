'use client';

import { useRef, useState, useTransition } from 'react';
import { Secao, Tabela } from '@/components/shopping/Comum';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { NOME_PAPEL, NOME_PISO, type CameraEstac, type DesenhoCamera, type LimitesEstac, type PapelCamera, type Pt, type SetorEstac, type VagaEspecial } from '@/lib/shopping/modulosTipos';
import { formatarPlaca } from '@/lib/shopping/placas';
import { cadastrarPlaca, importarTickets, removerPlaca, salvarEstacionamento } from '@/app/(sistema)/shopping-caruaru/(area-logada)/estacionamento/acoes';

const campo = 'h-9 w-full rounded-md border border-outline-variant bg-surface px-2 text-sm text-on-surface';
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const CATEGORIAS: Record<string, string> = { lojista: 'Lojista', funcionario: 'Funcionário', fornecedor: 'Fornecedor', vip: 'VIP', pcd: 'Credencial PCD', idoso: 'Credencial idoso', limpeza: 'Limpeza', seguranca: 'Segurança', manutencao: 'Manutenção' };

export type PlacaTela = { id: number; placa: string; categoria: string | null; nome: string | null; motivo: string | null; validade: string | null; horario: { inicio: string; fim: string; dias: number[] } | null; criadoPor: string | null; criadoEm: string };

export function ListaPlacas({ lista, placas }: { lista: 'alerta' | 'liberado'; placas: PlacaTela[] }) {
  const [novo, setNovo] = useState(false);
  const [f, setF] = useState({ placa: '', categoria: 'funcionario', nome: '', motivo: '', validade: '', inicio: '', fim: '', dias: [1, 2, 3, 4, 5, 6] as number[] });
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const [filtro, setFiltro] = useState('');
  const alerta = lista === 'alerta';
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input className={`${campo} max-w-56`} placeholder="Filtrar placa ou nome" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
        <Button size="sm" onClick={() => setNovo(!novo)}>{alerta ? 'Cadastrar placa na lista' : 'Cadastrar veículo liberado'}</Button>
      </div>
      {novo && (
        <div className="mb-4 grid grid-cols-2 gap-2 rounded-md border border-outline-variant p-3 md:grid-cols-4">
          <input className={campo} placeholder="Placa" value={f.placa} onChange={(e) => setF({ ...f, placa: e.target.value })} />
          {!alerta && (
            <select className={campo} value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })}>
              {Object.entries(CATEGORIAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          )}
          <input className={campo} placeholder={alerta ? 'Descrição do veículo (opcional)' : 'Nome / empresa'} value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />
          <input className={cn(campo, alerta && 'md:col-span-2')} placeholder={alerta ? 'Motivo (obrigatório)' : 'Observação'} value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })} />
          <label className="text-xs text-on-surface-variant">Validade<input type="date" className={campo} value={f.validade} onChange={(e) => setF({ ...f, validade: e.target.value })} /></label>
          {!alerta && (
            <>
              <label className="text-xs text-on-surface-variant">Entra a partir de<input type="time" className={campo} value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} /></label>
              <label className="text-xs text-on-surface-variant">Até<input type="time" className={campo} value={f.fim} onChange={(e) => setF({ ...f, fim: e.target.value })} /></label>
              <div className="flex items-end gap-0.5">
                {DIAS.map((d, i) => <button key={d} type="button" onClick={() => setF({ ...f, dias: f.dias.includes(i) ? f.dias.filter((x) => x !== i) : [...f.dias, i] })} className={cn('rounded-sm px-1.5 py-1 text-[11px]', f.dias.includes(i) ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface-variant')}>{d}</button>)}
              </div>
            </>
          )}
          {erro && <p className="col-span-full text-sm text-error">{erro}</p>}
          <div className="col-span-full flex gap-2">
            <Button size="sm" disabled={pendente} onClick={() => iniciar(async () => { const r = await cadastrarPlaca({ lista, ...f }); if (!r.ok) setErro(r.erro); else { setErro(null); setNovo(false); setF({ ...f, placa: '', nome: '', motivo: '' }); } })}>Salvar</Button>
            <Button size="sm" variant="ghost" onClick={() => setNovo(false)}>Cancelar</Button>
          </div>
        </div>
      )}
      <Tabela
        cabecalho={alerta ? ['Placa', 'Motivo', 'Validade', 'Cadastrado por', ''] : ['Placa', 'Categoria', 'Nome', 'Horário', 'Validade', '']}
        linhas={placas
          .filter((p) => !filtro || p.placa.includes(filtro.toUpperCase().replace(/[^A-Z0-9]/g, '')) || (p.nome ?? '').toLowerCase().includes(filtro.toLowerCase()))
          .map((p) => {
            const rem = <button key="r" className="text-xs text-error hover:underline" disabled={pendente} onClick={() => confirm('Remover esta placa da lista?') && iniciar(async () => void (await removerPlaca(p.id, lista)))}>Remover</button>;
            const val = p.validade ? p.validade.split('-').reverse().join('/') : 'sem validade';
            return alerta
              ? [<span key="p" className="font-mono font-semibold">{formatarPlaca(p.placa)}</span>, `${p.motivo ?? ''}${p.nome ? ` · ${p.nome}` : ''}`, val, `${p.criadoPor ?? '—'} · ${p.criadoEm}`, rem]
              : [<span key="p" className="font-mono font-semibold">{formatarPlaca(p.placa)}</span>, CATEGORIAS[p.categoria ?? ''] ?? '—', p.nome ?? '—', p.horario ? `${p.horario.inicio}–${p.horario.fim} · ${p.horario.dias.map((d) => DIAS[d]).join(' ')}` : 'qualquer horário', val, rem];
          })}
      />
      {!placas.length && <p className="mt-2 text-sm text-on-surface-variant">Nenhuma placa cadastrada.</p>}
    </div>
  );
}

export function ImportarTickets() {
  const [msg, setMsg] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const modelo = 'ticket;placa;entrada;saida;cabine;valor;pago\n000123;QRX1D23;30/11/2026 14:05;30/11/2026 16:40;Cabine 1;8,00;sim\n000124;PEX3F21;30/11/2026 14:12;30/11/2026 14:30;Totem autoatendimento;0,00;sim\n';
  return (
    <div className="flex flex-wrap items-center gap-3">
      <a href={`data:text/csv;charset=utf-8,${encodeURIComponent(modelo)}`} download="modelo-tickets-estacionamento.csv" className="inline-flex h-9 items-center rounded-md border border-outline-variant px-3 text-sm font-medium text-on-surface hover:bg-surface-container-low">
        Baixar modelo de planilha
      </a>
      <label className="inline-flex h-9 cursor-pointer items-center rounded-md bg-primary px-3 text-sm font-semibold text-on-primary">
        {pendente ? 'Importando…' : 'Importar CSV de tickets'}
        <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const a = e.target.files?.[0]; if (a) iniciar(async () => { const r = await importarTickets(await a.text()); setMsg(r.ok ? `${r.n} tickets importados.` : r.erro); }); }} />
      </label>
      {msg && <Badge variant={msg.endsWith('importados.') ? 'success' : 'error'}>{msg}</Badge>}
      <p className="w-full text-xs text-on-surface-variant">Colunas: ticket, placa, entrada, saida, cabine, valor, pago (separadas por ponto e vírgula). Integração direta com o sistema das cancelas por API: estrutura pronta, falta o fornecedor liberar o acesso.</p>
    </div>
  );
}

export function TogglesCliente({ painel, ondeparei }: { painel: boolean; ondeparei: boolean }) {
  const [p, setP] = useState(painel);
  const [o, setO] = useState(ondeparei);
  const [pendente, iniciar] = useTransition();
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {[
        { nome: 'Painel da entrada (monitor)', url: '/shopping-caruaru/painel-entrada', v: p, set: (v: boolean) => { setP(v); iniciar(async () => void (await salvarEstacionamento({ painelEntradaAtivo: v }))); }, dica: 'Tela cheia com vagas livres por piso e setor. Sem login, só leitura.' },
        { nome: 'Onde parei meu carro?', url: '/shopping-caruaru/onde-parei', v: o, set: (v: boolean) => { setO(v); iniciar(async () => void (await salvarEstacionamento({ ondepareiAtivo: v }))); }, dica: 'Para celular e totem. O cliente digita a placa completa e vê piso, setor e vaga aproximada. Sem foto do carro.' },
      ].map((x) => (
        <div key={x.url} className="rounded-md border border-outline-variant p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold text-on-surface">{x.nome}</p>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={x.v} disabled={pendente} onChange={(e) => x.set(e.target.checked)} /> {x.v ? 'Ligado' : 'Desligado'}</label>
          </div>
          <p className="mt-1 text-xs text-on-surface-variant">{x.dica}</p>
          <a href={x.url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-medium text-primary hover:underline">aipbrasil.com{x.url}</a>
        </div>
      ))}
    </div>
  );
}

export function VagasEspeciais({ vagas: ini, setores }: { vagas: VagaEspecial[]; setores: SetorEstac[] }) {
  const [vagas, setVagas] = useState(ini);
  const [msg, setMsg] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  return (
    <div>
      <div className="flex flex-col gap-2">
        {vagas.map((v) => {
          const m = (p: Partial<VagaEspecial>) => setVagas((l) => l.map((x) => (x.id === v.id ? { ...x, ...p } : x)));
          return (
            <div key={v.id} className="flex flex-wrap items-center gap-2">
              <input className={`${campo} w-28`} value={v.numero} onChange={(e) => m({ numero: e.target.value })} aria-label="Número da vaga" />
              <select className={`${campo} w-36`} value={v.setor} onChange={(e) => m({ setor: e.target.value })} aria-label="Setor">{setores.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select>
              <select className={`${campo} w-28`} value={v.tipo} onChange={(e) => m({ tipo: e.target.value as 'pcd' | 'idoso' })} aria-label="Tipo"><option value="pcd">PCD</option><option value="idoso">Idoso</option></select>
              <button className="text-xs text-error hover:underline" onClick={() => setVagas((l) => l.filter((x) => x.id !== v.id))}>Excluir</button>
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => setVagas((l) => [...l, { id: `v${Date.now().toString(36)}`, setor: setores[0]?.id ?? 'A', tipo: 'pcd', numero: '' }])}>Nova vaga especial</Button>
        <Button size="sm" disabled={pendente} onClick={() => iniciar(async () => { const r = await salvarEstacionamento({ vagasEspeciais: vagas }); setMsg(r.ok ? 'Vagas salvas.' : r.erro); })}>Salvar vagas</Button>
        {msg && <Badge variant="success">{msg}</Badge>}
      </div>
    </div>
  );
}

/** Configurações do módulo: setores, câmeras (papel e desenho), limites e retenção. */
export function ConfigEstac({ setores: s0, cameras: c0, limites: l0, docaAbre, docaFecha }: { setores: SetorEstac[]; cameras: CameraEstac[]; limites: LimitesEstac; docaAbre: string; docaFecha: string }) {
  const [setores, setSetores] = useState(s0);
  const [cameras, setCameras] = useState(c0);
  const [lim, setLim] = useState(l0);
  const [doca, setDoca] = useState({ abre: docaAbre, fecha: docaFecha });
  const [camSel, setCamSel] = useState<string | null>(c0[0]?.id ?? null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const cam = cameras.find((c) => c.id === camSel) ?? null;
  const mc = (p: Partial<CameraEstac>) => setCameras((l) => l.map((c) => (c.id === camSel ? { ...c, ...p } : c)));
  return (
    <div className="flex flex-col gap-6">
      <Secao titulo="Setores e vagas" acao={<Button size="sm" variant="outline" onClick={() => setSetores((l) => [...l, { id: String.fromCharCode(65 + l.length), nome: `Setor ${String.fromCharCode(65 + l.length)}`, piso: 'externo', vagas: 100, x: 40, y: 60, w: 260, h: 200 }])}>Novo setor</Button>}>
        <Tabela
          cabecalho={['Código', 'Nome', 'Piso', 'Vagas', '']}
          linhas={setores.map((s, i) => {
            const m = (p: Partial<SetorEstac>) => setSetores((l) => l.map((x, k) => (k === i ? { ...x, ...p } : x)));
            return [
              <input key="i" className={`${campo} w-16`} value={s.id} onChange={(e) => m({ id: e.target.value.toUpperCase() })} />,
              <input key="n" className={campo} value={s.nome} onChange={(e) => m({ nome: e.target.value })} />,
              <select key="p" className={campo} value={s.piso} onChange={(e) => m({ piso: e.target.value as SetorEstac['piso'] })}>{(['externo', 'e50'] as const).map((p) => <option key={p} value={p}>{NOME_PISO[p]}</option>)}</select>,
              <input key="v" type="number" className={`${campo} w-24`} value={s.vagas} onChange={(e) => m({ vagas: Number(e.target.value) })} />,
              <button key="x" className="text-xs text-error hover:underline" onClick={() => setSetores((l) => l.filter((_, k) => k !== i))}>Excluir</button>,
            ];
          })}
        />
        <p className="mt-2 text-xs text-on-surface-variant">Total: {setores.reduce((a, s) => a + (Number(s.vagas) || 0), 0)} vagas. Sem a planta oficial do estacionamento, o mapa é esquemático.</p>
      </Secao>

      <Secao titulo="Câmeras do estacionamento" descricao="Papel de cada câmera e o desenho sobre a imagem: vagas, setores e linhas de contagem (mesmo padrão das linhas e zonas do shopping).">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="flex flex-col gap-1">
            {cameras.map((c) => (
              <button key={c.id} onClick={() => setCamSel(c.id)} className={cn('rounded-sm px-2 py-1.5 text-left text-sm', c.id === camSel ? 'bg-primary/10 font-semibold text-on-surface' : 'text-on-surface hover:bg-surface-container-low')}>
                {c.nome} <span className="text-xs text-on-surface-variant">· {NOME_PAPEL[c.papel]}</span>
              </button>
            ))}
            <Button size="sm" variant="outline" className="mt-2" onClick={() => { const id = `est-cam-${Date.now().toString(36)}`; setCameras((l) => [...l, { id, nome: 'Nova câmera', papel: 'setor', setor: setores[0]?.id ?? null, cancela: null, desenho: { vagas: [], setores: [], linhas: [] } }]); setCamSel(id); }}>Nova câmera</Button>
          </div>
          {cam && (
            <div className="lg:col-span-2">
              <div className="mb-3 grid grid-cols-2 gap-2 md:grid-cols-4">
                <input className={`${campo} col-span-2`} value={cam.nome} onChange={(e) => mc({ nome: e.target.value })} aria-label="Nome da câmera" />
                <select className={campo} value={cam.papel} onChange={(e) => mc({ papel: e.target.value as PapelCamera })} aria-label="Papel">{(Object.keys(NOME_PAPEL) as PapelCamera[]).map((p) => <option key={p} value={p}>{NOME_PAPEL[p]}</option>)}</select>
                {cam.papel === 'setor' ? (
                  <select className={campo} value={cam.setor ?? ''} onChange={(e) => mc({ setor: e.target.value })} aria-label="Setor">{setores.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select>
                ) : (
                  <input className={campo} placeholder="Cancela / cabine" value={cam.cancela ?? ''} onChange={(e) => mc({ cancela: e.target.value })} aria-label="Cancela" />
                )}
              </div>
              <DesenhoSobreCamera desenho={cam.desenho} mudar={(d) => mc({ desenho: d })} />
              <button className="mt-2 text-xs text-error hover:underline" onClick={() => { setCameras((l) => l.filter((c) => c.id !== cam.id)); setCamSel(null); }}>Excluir câmera</button>
            </div>
          )}
        </div>
      </Secao>

      <Secao titulo="Limites dos alertas e retenção">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {([
            ['circulandoMin', 'Circulando sem estacionar (min)'],
            ['paradoEntreCarrosS', 'Pessoa parada entre carros (s)'],
            ['carrosRondados', 'Pessoa passando por N carros'],
            ['docaMaxMin', 'Permanência máxima na doca (min)'],
            ['retencaoDias', 'Retenção de imagens e placas abertas (dias)'],
          ] as [keyof LimitesEstac, string][]).map(([k, r]) => (
            <label key={k} className="text-xs text-on-surface-variant">{r}<input type="number" className={campo} value={lim[k]} onChange={(e) => setLim({ ...lim, [k]: Number(e.target.value) })} /></label>
          ))}
          <label className="text-xs text-on-surface-variant">Doca abre<input type="time" className={campo} value={doca.abre} onChange={(e) => setDoca({ ...doca, abre: e.target.value })} /></label>
          <label className="text-xs text-on-surface-variant">Doca fecha<input type="time" className={campo} value={doca.fecha} onChange={(e) => setDoca({ ...doca, fecha: e.target.value })} /></label>
        </div>
        <p className="mt-2 text-xs text-on-surface-variant">Depois da retenção, a placa aberta e a imagem são apagadas; ficam só as estatísticas com a placa codificada. O horário de fechamento do estacionamento fica na Cerca digital.</p>
      </Secao>

      <div className="flex items-center gap-3">
        <Button disabled={pendente} onClick={() => iniciar(async () => { const r = await salvarEstacionamento({ setores, cameras, limites: lim, docaAbre: doca.abre, docaFecha: doca.fecha }); setMsg(r.ok ? 'Configurações salvas.' : r.erro); })}>Salvar configurações do estacionamento</Button>
        {msg && <Badge variant={msg.endsWith('salvas.') ? 'success' : 'error'}>{msg}</Badge>}
      </div>
    </div>
  );
}

type Ferramenta = 'vaga' | 'setor' | 'linha';
function DesenhoSobreCamera({ desenho, mudar }: { desenho: DesenhoCamera; mudar: (d: DesenhoCamera) => void }) {
  const [ferr, setFerr] = useState<Ferramenta>('vaga');
  const [pts, setPts] = useState<Pt[]>([]);
  const svg = useRef<SVGSVGElement>(null);
  const p = (e: React.MouseEvent): Pt => {
    const r = svg.current!.getBoundingClientRect();
    return [Math.round(((e.clientX - r.left) / r.width) * 1000) / 1000, Math.round(((e.clientY - r.top) / r.height) * 1000) / 1000];
  };
  function clicar(e: React.MouseEvent) {
    const n = [...pts, p(e)];
    if (ferr === 'linha' && n.length === 2) {
      mudar({ ...desenho, linhas: [...desenho.linhas, { nome: `Linha ${desenho.linhas.length + 1}`, a: n[0], b: n[1] }] });
      return setPts([]);
    }
    if (ferr === 'vaga' && n.length === 4) {
      mudar({ ...desenho, vagas: [...desenho.vagas, n] });
      return setPts([]);
    }
    setPts(n);
  }
  const P = (q: Pt) => `${q[0] * 1000},${q[1] * 562}`;
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center gap-1 text-xs">
        {(['vaga', 'setor', 'linha'] as Ferramenta[]).map((f) => (
          <button key={f} onClick={() => { setFerr(f); setPts([]); }} className={cn('rounded-full border px-3 py-1 font-semibold', ferr === f ? 'border-primary bg-primary text-on-primary' : 'border-outline-variant text-on-surface')}>
            {f === 'vaga' ? 'Vaga (4 cliques)' : f === 'setor' ? 'Setor (vários cliques)' : 'Linha (2 cliques)'}
          </button>
        ))}
        {ferr === 'setor' && pts.length >= 3 && <Button size="sm" onClick={() => { mudar({ ...desenho, setores: [...desenho.setores, { setor: '', pontos: pts }] }); setPts([]); }}>Fechar setor</Button>}
        <button className="ml-auto text-error hover:underline" onClick={() => { mudar({ vagas: [], setores: [], linhas: [] }); setPts([]); }}>Limpar desenho</button>
      </div>
      <svg ref={svg} viewBox="0 0 1000 562" className="block w-full cursor-crosshair rounded-sm bg-[#1b2230]" onClick={clicar}>
        <text x="500" y="281" textAnchor="middle" fill="#ffffff55" fontSize="22">Imagem da câmera aparece quando ela estiver conectada</text>
        {desenho.setores.map((s, i) => <polygon key={`s${i}`} points={s.pontos.map(P).join(' ')} fill="#0891b2" fillOpacity={0.18} stroke="#0891b2" strokeWidth={3} />)}
        {desenho.vagas.map((v, i) => <polygon key={`v${i}`} points={v.map(P).join(' ')} fill="#22c55e" fillOpacity={0.25} stroke="#22c55e" strokeWidth={2} />)}
        {desenho.linhas.map((l, i) => <line key={`l${i}`} x1={l.a[0] * 1000} y1={l.a[1] * 562} x2={l.b[0] * 1000} y2={l.b[1] * 562} stroke="#f59e0b" strokeWidth={5} />)}
        {pts.map((q, i) => <circle key={i} cx={q[0] * 1000} cy={q[1] * 562} r={7} fill="#dc2626" />)}
      </svg>
      <p className="mt-1 text-xs text-on-surface-variant">{desenho.vagas.length} vagas · {desenho.setores.length} setores · {desenho.linhas.length} linhas desenhadas</p>
    </div>
  );
}
