'use client';

import { useEffect, useMemo, useState } from 'react';
import { LogoAIP } from '@/components/shopping/Logo';
import { agoraDemo } from '@/lib/shopping/demo';
import { NOME_PISO, type SetorEstac } from '@/lib/shopping/modulosTipos';
import { normalizarPlaca, placaValida } from '@/lib/shopping/placas';
import { fmtMin, ocupacaoEm, veiculosDoDia, type Veiculo } from '@/lib/shopping/simEstacionamento';
import { MapaEstac } from './Estac';
import { localizarPlaca } from '@/app/(sistema)/shopping-caruaru/onde-parei/acoes';

function useAgora() {
  const [a, setA] = useState(() => agoraDemo());
  useEffect(() => {
    const t = setInterval(() => setA(agoraDemo()), 30000);
    return () => clearInterval(t);
  }, []);
  return a;
}

/** Monitor da entrada: vagas livres por piso e setor (atualiza a cada 30 s). */
export function PainelEntrada({ setores, veiculosReais }: { setores: SetorEstac[]; veiculosReais: Veiculo[] }) {
  const a = useAgora();
  const demo = veiculosReais.length === 0;
  const min = a.hora * 60 + a.minuto;
  const ocup = useMemo(() => ocupacaoEm(demo ? veiculosDoDia(a.data, min, setores) : veiculosReais, min, setores), [demo, a, min, setores, veiculosReais]);
  const livres = (ss: SetorEstac[]) => ss.reduce((s, x) => s + x.vagas - (ocup[x.id] ?? 0), 0);
  const pisos = [...new Set(setores.map((s) => s.piso))];
  return (
    <main className="flex min-h-screen flex-col bg-[#0b1220] p-8 text-white">
      <div className="flex items-center justify-between">
        <p className="text-3xl font-bold">Estacionamento</p>
        <p className="font-mono text-3xl">{String(a.hora).padStart(2, '0')}:{String(a.minuto).padStart(2, '0')}</p>
      </div>
      <div className="mt-6 flex items-end gap-6">
        <p className="text-[9rem] font-black leading-none text-[#22c55e]">{livres(setores)}</p>
        <p className="pb-6 text-4xl font-semibold">vagas livres</p>
      </div>
      <div className="mt-8 grid flex-1 grid-cols-1 gap-6 lg:grid-cols-2">
        {pisos.map((p) => (
          <div key={p} className="rounded-2xl bg-white/5 p-6">
            <div className="mb-4 flex items-baseline justify-between">
              <p className="text-3xl font-bold">{NOME_PISO[p]}</p>
              <p className="text-4xl font-black text-[#22c55e]">{livres(setores.filter((s) => s.piso === p))}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {setores.filter((s) => s.piso === p).map((s) => {
                const l = s.vagas - (ocup[s.id] ?? 0);
                const cheio = l / s.vagas < 0.05;
                return (
                  <div key={s.id} className={`rounded-xl p-4 ${cheio ? 'bg-[#7f1d1d]' : 'bg-white/10'}`}>
                    <p className="text-xl">{s.nome}</p>
                    <p className={`text-5xl font-black ${cheio ? 'text-white' : 'text-[#22c55e]'}`}>{cheio ? 'LOTADO' : l}</p>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6 flex items-center justify-between text-sm text-white/50">
        <LogoAIP className="h-6 text-white/60" />
        <span>{demo ? 'Demonstração · ' : ''}Monitoramento para segurança e gestão do shopping, conforme a LGPD.</span>
      </div>
    </main>
  );
}

/** Onde parei meu carro? Placa completa → piso, setor e vaga aproximada. */
export function OndeParei({ setores, temReal }: { setores: SetorEstac[]; temReal: boolean }) {
  const a = useAgora();
  const demo = !temReal;
  const dentro = useMemo(() => (demo ? veiculosDoDia(a.data, a.hora * 60 + a.minuto, setores).filter((v) => v.saida == null) : []), [demo, a, setores]);
  const [placa, setPlaca] = useState('');
  const [res, setRes] = useState<{ setor: string; vaga: number; entrada: number } | null | 'nada'>(null);
  const exemplos = demo ? dentro.slice(-3).map((v) => v.placa) : [];
  function buscar(p = placa) {
    const n = normalizarPlaca(p);
    if (!placaValida(n)) return setRes('nada');
    if (!demo) return void localizarPlaca(n).then((r) => setRes(r ? { ...r, vaga: r.vaga || 1 } : 'nada'));
    setRes(dentro.find((v) => normalizarPlaca(v.placa) === n) ?? 'nada');
  }
  const s = res && res !== 'nada' ? setores.find((x) => x.id === res.setor) : null;
  return (
    <main className="tema-shopping min-h-screen bg-surface-dim p-4">
      <div className="mx-auto max-w-lg">
        <LogoAIP className="mb-3 h-7 text-on-surface" />
        <h1 className="text-2xl font-bold text-on-surface">Onde parei meu carro?</h1>
        <p className="mb-4 text-sm text-on-surface-variant">Digite a placa completa do seu veículo.</p>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); buscar(); }}>
          <input value={placa} onChange={(e) => setPlaca(e.target.value.toUpperCase())} maxLength={8} placeholder="ABC1D23" className="h-14 flex-1 rounded-md border border-outline-variant bg-surface px-4 text-center font-mono text-2xl tracking-widest text-on-surface" aria-label="Placa" />
          <button className="h-14 rounded-md bg-primary px-5 text-lg font-semibold text-on-primary">Buscar</button>
        </form>
        {demo && exemplos.length > 0 && (
          <p className="mt-2 text-xs text-on-surface-variant">
            Demonstração com placas fictícias. Experimente:{' '}
            {exemplos.map((x) => <button key={x} className="mr-2 font-mono text-primary hover:underline" onClick={() => { setPlaca(x); buscar(x); }}>{x}</button>)}
          </p>
        )}
        {res === 'nada' && <p className="mt-4 rounded-md bg-surface p-4 text-on-surface">Não encontramos essa placa no estacionamento agora. Confira a placa ou procure um atendente.</p>}
        {res && res !== 'nada' && s && (
          <div className="mt-4 rounded-md bg-surface p-4">
            <p className="text-sm text-on-surface-variant">Seu carro está em</p>
            <p className="text-3xl font-bold text-on-surface">{NOME_PISO[s.piso]} · {s.nome}</p>
            <p className="text-on-surface">Vaga aproximada {s.id}-{String(res.vaga).padStart(3, '0')} · entrou às {fmtMin(res.entrada)}</p>
            <div className="mt-3">
              <MapaEstac setores={setores.filter((x) => x.piso === s.piso)} ocupacao={{}} destaque={{ setor: s.id, vaga: res.vaga }} />
            </div>
            <p className="mt-2 text-xs text-on-surface-variant">Em laranja, a posição aproximada da vaga.</p>
          </div>
        )}
        <p className="mt-8 text-[11px] text-on-surface-variant">Monitoramento para segurança e gestão do shopping, conforme a LGPD. Não mostramos foto do veículo.</p>
      </div>
    </main>
  );
}
