'use client';

import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useState, useTransition } from 'react';
import { LogoAIP } from '@/components/shopping/Logo';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { CORES, HEX_COR, TIPOS_BAIXO, TIPOS_CIMA } from '@/lib/shopping/simSeguranca';
import { fazerLogin, fazerLogout } from '../login/actions';
import { enviarFurto, type DescricaoFurto } from './acoes';

const ETAPAS = [
  { id: 'recebido', nome: 'Recebido' },
  { id: 'em_busca', nome: 'Em busca' },
  { id: 'localizado', nome: 'Localizado' },
  { id: 'encerrado', nome: 'Encerrado' },
] as const;
const campo = 'h-12 w-full rounded-md border border-outline-variant bg-surface px-3 text-base text-on-surface';

export function EntrarLojista() {
  const [state, acao, pendente] = useActionState(fazerLogin, { erro: null });
  return (
    <main className="tema-shopping flex min-h-screen items-center justify-center bg-surface-dim p-4">
      <form action={acao} className="w-full max-w-sm rounded-md bg-surface p-6 shadow">
        <LogoAIP className="mb-4 h-7 text-on-surface" />
        <h1 className="text-xl font-bold text-on-surface">Botão do lojista</h1>
        <p className="mb-4 text-sm text-on-surface-variant">Entre com o usuário da sua loja para avisar a Segurança do shopping.</p>
        <input name="username" autoComplete="username" placeholder="Usuário" className={`${campo} mb-3`} />
        <input name="senha" type="password" autoComplete="current-password" placeholder="Senha" className={`${campo} mb-3`} />
        {state.erro && <p className="mb-3 text-sm text-error">{state.erro}</p>}
        <Button type="submit" disabled={pendente} className="h-12 w-full text-base">
          {pendente ? 'Entrando…' : 'Entrar'}
        </Button>
      </form>
    </main>
  );
}

type Aviso = { id: number; loja: string; oQue: string; quando: string; status: string; atualizado: string };

export function AppLojista({ nome, ehLojista, lojas, avisos }: { nome: string; ehLojista: boolean; lojas: { id: number; nome: string }[]; avisos: Aviso[] }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [enviado, setEnviado] = useState(false);
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 15000);
    return () => clearInterval(t);
  }, [router]);

  return (
    <main className="tema-shopping min-h-screen bg-surface-dim">
      <header className="flex items-center justify-between border-b border-outline-variant bg-surface px-4 py-3">
        <div>
          <LogoAIP className="h-6 text-on-surface" />
          <p className="mt-1 text-xs text-on-surface-variant">
            {nome}
            {lojas.length === 1 ? ` · ${lojas[0].nome}` : ''}
          </p>
        </div>
        <form action={fazerLogout}>
          <button className="text-sm text-on-surface-variant">Sair</button>
        </form>
      </header>
      <div className="mx-auto max-w-md p-4">
        {!ehLojista && <p className="mb-3 rounded-sm bg-warning-container px-3 py-2 text-xs text-on-warning-container">Você está vendo a página do lojista como Segurança. Avisos enviados daqui são reais.</p>}
        {!lojas.length ? (
          <p className="rounded-md bg-surface p-4 text-sm text-on-surface">Sua loja ainda não está cadastrada. Fale com a administração do shopping.</p>
        ) : aberto ? (
          <FormFurto lojas={lojas} fechar={(ok) => { setAberto(false); setEnviado(ok); router.refresh(); }} />
        ) : (
          <button onClick={() => { setAberto(true); setEnviado(false); }} className="flex h-48 w-full flex-col items-center justify-center rounded-2xl bg-error text-on-error shadow-lg active:scale-[0.99]">
            <span className="text-3xl font-bold">Avisar furto</span>
            <span className="mt-1 text-sm opacity-90">A Segurança recebe na hora</span>
          </button>
        )}
        {enviado && <p className="mt-3 rounded-sm bg-success-container px-3 py-2 text-sm text-on-success-container">Aviso enviado. A Segurança recebeu e a busca nas câmeras começou.</p>}

        <h2 className="mb-2 mt-6 text-sm font-semibold uppercase tracking-wide text-on-surface-variant">Seus avisos (7 dias)</h2>
        <ul className="flex flex-col gap-3">
          {avisos.map((a) => {
            const i = ETAPAS.findIndex((e) => e.id === a.status);
            return (
              <li key={a.id} className="rounded-md bg-surface p-3">
                <p className="text-sm font-semibold text-on-surface">{a.oQue}</p>
                <p className="text-xs text-on-surface-variant">
                  {a.loja} · {a.quando} · atualizado {a.atualizado}
                </p>
                <ol className="mt-2 grid grid-cols-4 gap-1">
                  {ETAPAS.map((e, k) => (
                    <li key={e.id} className={cn('rounded-sm py-1 text-center text-[11px] font-semibold', k <= i ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface-variant')}>
                      {e.nome}
                    </li>
                  ))}
                </ol>
              </li>
            );
          })}
          {!avisos.length && <li className="text-sm text-on-surface-variant">Nenhum aviso nos últimos 7 dias.</li>}
        </ul>
        <p className="mt-6 text-[11px] text-on-surface-variant">Monitoramento para segurança e gestão do shopping, conforme a LGPD.</p>
      </div>
    </main>
  );
}

function FormFurto({ lojas, fechar }: { lojas: { id: number; nome: string }[]; fechar: (ok: boolean) => void }) {
  const agora = new Date(Date.now() - 3 * 3600000).toISOString().slice(11, 16);
  const [lojaId, setLojaId] = useState(lojas[0].id);
  const [oQue, setOQue] = useState('');
  const [horario, setHorario] = useState(agora);
  const [d, setD] = useState<DescricaoFurto>({ cimaTipo: '', cimaCor: '', baixoTipo: '', baixoCor: '', bone: '', mochila: '', genero: '', idade: '', texto: '' });
  const [foto, setFoto] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  function lerFoto(a: File) {
    const r = new FileReader();
    r.onload = () => {
      // Reduz a foto para caber no aviso (lado maior 900 px, JPEG).
      const img = new Image();
      img.onload = () => {
        const esc = Math.min(1, 900 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * esc);
        c.height = Math.round(img.height * esc);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        setFoto(c.toDataURL('image/jpeg', 0.75));
      };
      img.src = String(r.result);
    };
    r.readAsDataURL(a);
  }

  return (
    <form
      className="flex flex-col gap-3 rounded-md bg-surface p-4"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          const r = await enviarFurto({ lojaId, oQue, horario, descricao: d, foto });
          if (!r.ok) setErro(r.erro);
          else fechar(true);
        });
      }}
    >
      <h2 className="text-lg font-bold text-on-surface">Avisar furto</h2>
      {lojas.length > 1 && (
        <select className={campo} value={lojaId} onChange={(e) => setLojaId(Number(e.target.value))}>
          {lojas.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}
        </select>
      )}
      <textarea required value={oQue} onChange={(e) => setOQue(e.target.value)} rows={2} placeholder="O que aconteceu? Ex.: levou 2 tênis sem pagar" className="w-full rounded-md border border-outline-variant bg-surface p-3 text-base text-on-surface" />
      <label className="text-sm text-on-surface-variant">
        Horário
        <input type="time" value={horario} onChange={(e) => setHorario(e.target.value)} className={campo} />
      </label>
      <p className="mt-1 text-sm font-semibold text-on-surface">Como era a pessoa</p>
      <div className="grid grid-cols-2 gap-2">
        <Sel v={d.genero} on={(v) => setD({ ...d, genero: v })} ops={[['', 'Gênero'], ['masculino', 'Homem'], ['feminino', 'Mulher']]} />
        <Sel v={d.idade} on={(v) => setD({ ...d, idade: v })} ops={[['', 'Idade aprox.'], ['13-17', '13 a 17'], ['18-29', '18 a 29'], ['30-44', '30 a 44'], ['45-59', '45 a 59'], ['60+', '60 ou mais']]} />
        <Sel v={d.cimaTipo} on={(v) => setD({ ...d, cimaTipo: v })} ops={[['', 'Roupa de cima'], ...TIPOS_CIMA.map((t) => [t, t] as [string, string])]} />
        <Sel v={d.baixoTipo} on={(v) => setD({ ...d, baixoTipo: v })} ops={[['', 'Roupa de baixo'], ...TIPOS_BAIXO.map((t) => [t, t] as [string, string])]} />
      </div>
      <Cores rotulo="Cor da roupa de cima" v={d.cimaCor} on={(v) => setD({ ...d, cimaCor: v })} />
      <Cores rotulo="Cor da roupa de baixo" v={d.baixoCor} on={(v) => setD({ ...d, baixoCor: v })} />
      <div className="grid grid-cols-2 gap-2">
        <Sel v={d.bone} on={(v) => setD({ ...d, bone: v })} ops={[['', 'Boné?'], ['sim', 'Com boné'], ['nao', 'Sem boné']]} />
        <Sel v={d.mochila} on={(v) => setD({ ...d, mochila: v })} ops={[['', 'Mochila?'], ['sim', 'Com mochila/bolsa'], ['nao', 'Sem mochila']]} />
      </div>
      <input value={d.texto} onChange={(e) => setD({ ...d, texto: e.target.value })} placeholder="Outros detalhes (opcional)" className={campo} />
      <label className="flex items-center gap-3 rounded-md border border-dashed border-outline-variant p-3 text-sm text-on-surface">
        {foto ? <img src={foto} alt="Foto anexada" className="h-14 w-14 rounded-sm object-cover" /> : null}
        <span className="flex-1">{foto ? 'Foto anexada (toque para trocar)' : 'Anexar foto (opcional), por exemplo da câmera da loja'}</span>
        <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && lerFoto(e.target.files[0])} />
      </label>
      {erro && <p className="text-sm text-error">{erro}</p>}
      <Button type="submit" variant="danger" disabled={pendente} className="h-14 text-lg">
        {pendente ? 'Enviando…' : 'Enviar aviso'}
      </Button>
      <button type="button" onClick={() => fechar(false)} className="text-sm text-on-surface-variant">
        Cancelar
      </button>
    </form>
  );
}

function Sel({ v, on, ops }: { v: string; on: (v: string) => void; ops: [string, string][] }) {
  return (
    <select value={v} onChange={(e) => on(e.target.value)} className={campo}>
      {ops.map(([k, r]) => <option key={k} value={k}>{r}</option>)}
    </select>
  );
}

function Cores({ rotulo, v, on }: { rotulo: string; v: string; on: (v: string) => void }) {
  return (
    <div>
      <p className="mb-1 text-xs text-on-surface-variant">{rotulo}{v ? `: ${v}` : ''}</p>
      <div className="flex flex-wrap gap-2">
        {CORES.map((c) => (
          <button key={c} type="button" aria-label={c} aria-pressed={v === c} onClick={() => on(v === c ? '' : c)} className={cn('h-9 w-9 rounded-full border border-black/15', v === c && 'ring-2 ring-primary ring-offset-2')} style={{ background: HEX_COR[c] }} />
        ))}
      </div>
    </div>
  );
}
