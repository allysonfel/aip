'use client';

import { useMemo, useState } from 'react';
import { useSimulacaoShopping } from '@/components/shopping/AlternarSimulacao';
import { Numero, Secao, Tabela } from '@/components/shopping/Comum';
import { GraficoBarras, GraficoLinhas } from '@/components/shopping/Graficos';
import { CenaSimulada } from '@/components/shopping/seguranca/Cena';
import { Badge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/cn';
import { agoraDemo, diaSemana, DIAS_SEMANA_CURTO, formatarNumero, somarDias } from '@/lib/shopping/demo';
import { NOME_PISO, type SetorEstac, type VagaEspecial } from '@/lib/shopping/modulosTipos';
import { mascararPlaca, placaBate } from '@/lib/shopping/placas';
import {
  CORES_VEICULO, FAIXAS_PERMANENCIA, HEX_VEICULO, NOME_TIPO_VEICULO, auditoriaDoDia, docaDoDia, fluxoPorHora, fmtMin, ocupacaoEm, recorrencia, veiculosDoDia,
  type CorVeiculo, type TipoVeiculo, type Veiculo,
} from '@/lib/shopping/simEstacionamento';

// Telas do Estacionamento. Modo Simulação: dia simulado. Modo Real: leituras
// gravadas pelo motor (est_passagens). Sem leituras, a tela diz isso.

export type DadosReais = { data: string; veiculos: Veiculo[]; leituras: number; ultima: string | null };

export function useEstac(real: DadosReais, setores: SetorEstac[]) {
  const [simulacao] = useSimulacaoShopping();
  return useMemo(() => {
    const a = agoraDemo();
    const agoraMin = a.hora * 60 + a.minuto;
    if (simulacao) return { simulacao, data: a.data, agoraMin, veiculos: veiculosDoDia(a.data, agoraMin, setores), semDados: false };
    return { simulacao, data: real.data, agoraMin, veiculos: real.veiculos, semDados: real.veiculos.length === 0 };
  }, [simulacao, real, setores]);
}

export function SemLeituras({ real, extra }: { real: DadosReais; extra?: string }) {
  return (
    <div className="rounded-md border border-dashed border-outline-variant bg-surface p-6 text-sm text-on-surface-variant">
      <p className="font-semibold text-on-surface">Modo Real: nenhuma leitura de placa hoje.</p>
      <p className="mt-1">
        Os números aparecem quando o motor processa as câmeras do estacionamento (ou os vídeos de demonstração).{' '}
        {real.leituras ? `Total gravado até agora: ${formatarNumero(real.leituras)} leituras, a última em ${real.ultima}.` : 'Ainda não há leituras gravadas.'} Ligue a simulação no canto superior para ver um dia completo de exemplo.
      </p>
      {extra && <p className="mt-1">{extra}</p>}
    </div>
  );
}

const Kpi = ({ rotulo, valor, detalhe, destaque }: { rotulo: string; valor: React.ReactNode; detalhe?: React.ReactNode; destaque?: boolean }) => (
  <Card className={cn(destaque && 'border-primary bg-primary-container/40')}>
    <Numero rotulo={rotulo} valor={valor} detalhe={detalhe} />
  </Card>
);

// ---------- mapa esquemático ----------

export function MapaEstac({ setores, ocupacao, especiais = [], destaque }: { setores: SetorEstac[]; ocupacao: Record<string, number>; especiais?: VagaEspecial[]; destaque?: { setor: string; vaga: number } | null }) {
  const pisos = [...new Set(setores.map((s) => s.piso))];
  return (
    <svg viewBox="0 0 1000 560" className="block h-auto w-full rounded-sm" role="img" aria-label="Mapa esquemático do estacionamento">
      <rect width="1000" height="560" fill="var(--viz-fundo)" rx="6" />
      {pisos.map((p) => {
        const ss = setores.filter((s) => s.piso === p);
        const x0 = Math.min(...ss.map((s) => s.x)) - 14;
        return (
          <text key={p} x={x0 + 14} y={40} fontSize="15" fontWeight="700" fill="var(--viz-eixo)">
            {NOME_PISO[p]}
          </text>
        );
      })}
      {setores.map((s) => {
        const ocup = Math.min(s.vagas, ocupacao[s.id] ?? 0);
        const cols = Math.max(6, Math.round(Math.sqrt((s.vagas * s.w) / s.h)));
        const linhas = Math.ceil(s.vagas / cols);
        const cw = (s.w - 16) / cols;
        const ch = (s.h - 44) / linhas;
        // Ordem de ocupação estável (os mesmos lugares enchem primeiro).
        const ordem = Array.from({ length: s.vagas }, (_, i) => i).sort((a, b) => ((a * 2654435761) % 1009) - ((b * 2654435761) % 1009));
        const ocupadas = new Set(ordem.slice(0, ocup));
        const esp = new Map(especiais.filter((v) => v.setor === s.id).map((v, i) => [i, v.tipo]));
        const pct = ocup / s.vagas;
        return (
          <g key={s.id}>
            <rect x={s.x} y={s.y} width={s.w} height={s.h} rx="8" fill="var(--viz-corredor)" stroke="var(--viz-linha)" />
            <text x={s.x + 10} y={s.y + 22} fontSize="15" fontWeight="700" fill="var(--viz-eixo)">
              {s.nome}
            </text>
            <text x={s.x + s.w - 10} y={s.y + 22} fontSize="13" textAnchor="end" fill={pct > 0.92 ? '#d03b3b' : 'var(--viz-eixo)'} fontWeight="600">
              {s.vagas - ocup} livres de {s.vagas}
            </text>
            {Array.from({ length: s.vagas }, (_, i) => {
              const cx = s.x + 8 + (i % cols) * cw;
              const cy = s.y + 34 + Math.floor(i / cols) * ch;
              const e = esp.get(i);
              const marcada = destaque?.setor === s.id && (destaque.vaga - 1) % s.vagas === i;
              return <rect key={i} x={cx + 0.6} y={cy + 0.6} width={Math.max(1, cw - 1.2)} height={Math.max(1, ch - 1.2)} rx="1.2" fill={marcada ? '#f59e0b' : ocupadas.has(i) ? (e ? '#7c3aed' : '#94a3b8') : e ? '#c4b5fd' : '#22c55e'} opacity={ocupadas.has(i) ? 0.85 : 0.75} />;
            })}
          </g>
        );
      })}
      <g transform="translate(20 540)" fontSize="12" fill="var(--viz-eixo)">
        <rect width="12" height="10" fill="#22c55e" /><text x="16" y="9">livre</text>
        <rect x="60" width="12" height="10" fill="#94a3b8" /><text x="76" y="9">ocupada</text>
        <rect x="140" width="12" height="10" fill="#c4b5fd" /><text x="156" y="9">PCD / idoso</text>
      </g>
    </svg>
  );
}

// ---------- 4.1 ocupação ----------

export function Ocupacao({ real, setores, especiais }: { real: DadosReais; setores: SetorEstac[]; especiais: VagaEspecial[] }) {
  const e = useEstac(real, setores);
  const [piso, setPiso] = useState<'' | SetorEstac['piso']>('');
  const ocup = useMemo(() => ocupacaoEm(e.veiculos, e.agoraMin, setores), [e, setores]);
  const serie = useMemo(() => Array.from({ length: Math.max(1, Math.floor(e.agoraMin / 30) - 17) }, (_, i) => 9 * 60 + i * 30).filter((m) => m <= e.agoraMin).map((m) => ({ hora: fmtMin(m), ocupadas: Object.values(ocupacaoEm(e.veiculos, m, setores)).reduce((a, b) => a + b, 0) })), [e, setores]);
  if (e.semDados) return <SemLeituras real={real} />;
  const total = setores.reduce((s, x) => s + x.vagas, 0);
  const ocupadas = Object.values(ocup).reduce((a, b) => a + b, 0);
  const vis = setores.filter((s) => !piso || s.piso === piso);
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi destaque rotulo="Vagas livres agora" valor={<span className="text-5xl">{formatarNumero(total - ocupadas)}</span>} detalhe={`de ${formatarNumero(total)} vagas · ${fmtMin(e.agoraMin)}`} />
        <Kpi rotulo="Ocupação" valor={`${Math.round((ocupadas / total) * 100)}%`} detalhe={`${formatarNumero(ocupadas)} veículos estacionados`} />
        {[...new Set(setores.map((s) => s.piso))].map((p) => {
          const ss = setores.filter((s) => s.piso === p);
          const vt = ss.reduce((a, s) => a + s.vagas, 0);
          const oc = ss.reduce((a, s) => a + (ocup[s.id] ?? 0), 0);
          return <Kpi key={p} rotulo={`Livres · ${NOME_PISO[p]}`} valor={formatarNumero(vt - oc)} detalhe={`de ${formatarNumero(vt)}`} />;
        })}
      </div>
      <Secao
        titulo="Mapa do estacionamento"
        descricao="Mapa esquemático por setor. Cada quadrado é uma vaga; os números vêm das câmeras de setor."
        acao={
          <div className="flex gap-1">
            {(['', 'externo', 'e50'] as const).map((p) => (
              <button key={p || 'todos'} onClick={() => setPiso(p)} className={cn('rounded-full border px-3 py-1 text-xs font-semibold', piso === p ? 'border-primary bg-primary text-on-primary' : 'border-outline-variant text-on-surface')}>
                {p ? NOME_PISO[p] : 'Todos'}
              </button>
            ))}
          </div>
        }
      >
        <MapaEstac setores={vis} ocupacao={ocup} especiais={especiais} />
        <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-6">
          {vis.map((s) => {
            const livres = s.vagas - (ocup[s.id] ?? 0);
            return (
              <div key={s.id} className="rounded-sm border border-outline-variant p-2 text-center">
                <p className="text-xs text-on-surface-variant">{s.nome}</p>
                <p className={cn('text-xl font-bold tabular-nums', livres / s.vagas < 0.08 ? 'text-error' : 'text-on-surface')}>{livres}</p>
                <p className="text-[11px] text-on-surface-variant">livres</p>
              </div>
            );
          })}
        </div>
      </Secao>
      <Secao titulo="Ocupação ao longo do dia" descricao="Veículos estacionados a cada 30 minutos.">
        <GraficoLinhas dados={serie} x="hora" formatoX="texto" series={[{ chave: 'ocupadas', nome: 'Vagas ocupadas' }]} />
      </Secao>
    </div>
  );
}

// ---------- 4.2 entradas e saídas ----------

export function Fluxo({ real, setores }: { real: DadosReais; setores: SetorEstac[] }) {
  const e = useEstac(real, setores);
  const [comparar, setComparar] = useState<'semana' | 'ontem'>('semana');
  const hoje = useMemo(() => fluxoPorHora(e.veiculos), [e]);
  const ref = useMemo(() => (e.simulacao ? fluxoPorHora(veiculosDoDia(somarDias(e.data, comparar === 'semana' ? -7 : -1))) : []), [e, comparar]);
  if (e.semDados) return <SemLeituras real={real} />;
  const ent = e.veiculos.length;
  const sai = e.veiculos.filter((v) => v.saida != null).length;
  const pico = [...hoje].sort((a, b) => b.entradas - a.entradas)[0];
  const ocupantes = e.veiculos.reduce((s, v) => s + v.ocupantes, 0);
  // Quem desce dos carros e entra pelas portas do estacionamento (mais alguns pedestres que cruzam o pátio).
  const pessoasEstac = e.simulacao ? Math.round(ocupantes * 1.07) : 0;
  const totalRef = ref.reduce((s, h) => s + h.entradas, 0);
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi rotulo="Entradas hoje" valor={formatarNumero(ent)} detalhe={totalRef ? `${comparar === 'semana' ? 'mesmo dia da semana passada' : 'ontem'}: ${formatarNumero(totalRef)}` : undefined} />
        <Kpi rotulo="Saídas hoje" valor={formatarNumero(sai)} />
        <Kpi rotulo="Pico de entradas" valor={pico ? `${pico.hora}h` : '—'} detalhe={pico ? `${pico.entradas} veículos nessa hora` : undefined} />
        <Kpi rotulo="Pessoas por veículo (estimado)" valor={ent ? (ocupantes / ent).toFixed(1).replace('.', ',') : '—'} detalhe="ocupantes vistos descendo do carro" />
      </div>
      <Secao
        titulo="Entradas e saídas por hora"
        acao={
          e.simulacao ? (
            <select value={comparar} onChange={(x) => setComparar(x.target.value as 'semana' | 'ontem')} className="h-8 rounded-md border border-outline-variant bg-surface px-2 text-xs text-on-surface">
              <option value="semana">Comparar com o mesmo dia da semana passada</option>
              <option value="ontem">Comparar com ontem</option>
            </select>
          ) : undefined
        }
      >
        <GraficoBarras dados={hoje.map((h) => ({ ...h, comparacao: ref.find((r) => r.hora === h.hora)?.entradas ?? null }))} x="hora" formatoX="hora" series={[{ chave: 'entradas', nome: 'Entradas', cor: 1 }, { chave: 'saidas', nome: 'Saídas', cor: 2 }, ...(ref.length ? [{ chave: 'comparacao', nome: comparar === 'semana' ? 'Entradas semana passada' : 'Entradas ontem', cor: 3 as const }] : [])]} />
      </Secao>
      {e.simulacao && (
        <Secao titulo="Pessoas x veículos" descricao="Pessoas que entraram no shopping pelas entradas do estacionamento (câmeras de corredor) comparadas aos veículos.">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Numero rotulo="Pessoas pelas entradas do estacionamento" valor={formatarNumero(pessoasEstac)} />
            <Numero rotulo="Veículos que entraram" valor={formatarNumero(ent)} />
            <Numero rotulo="Pessoas por veículo" valor={ent ? (pessoasEstac / ent).toFixed(1).replace('.', ',') : '—'} detalhe="pelas câmeras de corredor; o número acima vem das câmeras do estacionamento" />
          </div>
        </Secao>
      )}
    </div>
  );
}

// ---------- 4.3 permanência e recorrência ----------

export type RecorrenciaReal = { semana: ReturnType<typeof recorrencia>; mes: ReturnType<typeof recorrencia> };

export function Permanencia({ real, setores, recReal, chaveOk }: { real: DadosReais; setores: SetorEstac[]; recReal: RecorrenciaReal; chaveOk: boolean }) {
  const e = useEstac(real, setores);
  const dados = useMemo(() => {
    const perm = e.veiculos.filter((v) => v.saida != null).map((v) => v.saida! - v.entrada);
    const faixas = FAIXAS_PERMANENCIA.map((f, i) => ({ faixa: f.rotulo, veiculos: perm.filter((p) => p <= f.max && (i === 0 || p > FAIXAS_PERMANENCIA[i - 1].max)).length }));
    const porDia = e.simulacao
      ? Array.from({ length: 7 }, (_, k) => {
          const d = somarDias(e.data, -6 + k);
          const vs = veiculosDoDia(d).filter((v) => v.saida != null);
          return { dia: DIAS_SEMANA_CURTO[diaSemana(d)], minutos: Math.round(vs.reduce((s, v) => s + (v.saida! - v.entrada), 0) / Math.max(1, vs.length)) };
        })
      : [];
    return { media: perm.length ? perm.reduce((a, b) => a + b, 0) / perm.length : 0, faixas, porDia, semana: e.simulacao ? recorrencia(e.data, 7) : recReal.semana, mes: e.simulacao ? recorrencia(e.data, 30) : recReal.mes };
  }, [e, recReal]);
  if (e.semDados) return <SemLeituras real={real} />;
  const h = (m: number) => `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, '0')} min`;
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi rotulo="Permanência média hoje" valor={h(dados.media)} />
        <Kpi rotulo="Recorrentes na semana" valor={`${Math.round((dados.semana.recorrentes / Math.max(1, dados.semana.total)) * 100)}%`} detalhe={`${formatarNumero(dados.semana.recorrentes)} de ${formatarNumero(dados.semana.total)} veículos`} />
        <Kpi rotulo="Recorrentes no mês" valor={`${Math.round((dados.mes.recorrentes / Math.max(1, dados.mes.total)) * 100)}%`} detalhe={`${formatarNumero(dados.mes.recorrentes)} de ${formatarNumero(dados.mes.total)} veículos`} />
        <Kpi rotulo="Visitas por cliente recorrente" valor={dados.mes.visitasPorRecorrente.toFixed(1).replace('.', ',')} detalhe="no mês" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Secao titulo="Distribuição da permanência" descricao="Veículos que já saíram hoje.">
          <GraficoBarras dados={dados.faixas} x="faixa" series={[{ chave: 'veiculos', nome: 'Veículos' }]} />
        </Secao>
        {dados.porDia.length > 0 && (
          <Secao titulo="Permanência média por dia da semana" descricao="Últimos 7 dias, em minutos.">
            <GraficoBarras dados={dados.porDia} x="dia" series={[{ chave: 'minutos', nome: 'Minutos' }]} />
          </Secao>
        )}
        <Secao titulo="Frequência de retorno (mês)" descricao="Quantas vezes cada veículo veio nos últimos 30 dias.">
          <GraficoBarras dados={dados.mes.porFrequencia} x="rotulo" series={[{ chave: 'valor', nome: 'Veículos' }]} />
        </Secao>
        <Secao titulo="Novos x recorrentes">
          <Tabela
            cabecalho={['Período', 'Novos', 'Recorrentes', 'Total']}
            alinharDireita={[1, 2, 3]}
            linhas={[
              ['Semana', formatarNumero(dados.semana.novos), formatarNumero(dados.semana.recorrentes), formatarNumero(dados.semana.total)],
              ['Mês', formatarNumero(dados.mes.novos), formatarNumero(dados.mes.recorrentes), formatarNumero(dados.mes.total)],
            ]}
          />
        </Secao>
      </div>
      <p className="text-xs text-on-surface-variant">
        Estas estatísticas usam a placa codificada (HMAC com chave secreta), nunca a placa aberta. {chaveOk ? 'Chave configurada no servidor.' : 'Atenção: a chave AIP_CHAVE_PLACA ainda não está configurada no servidor; sem ela, o modo Real não grava estatísticas por placa.'}
      </p>
    </div>
  );
}

// ---------- 4.4 veículos ----------

export function Veiculos({ real, setores }: { real: DadosReais; setores: SetorEstac[] }) {
  const e = useEstac(real, setores);
  const d = useMemo(() => {
    const conta = <K extends string>(f: (v: Veiculo) => K) => {
      const m = new Map<K, number>();
      for (const v of e.veiculos) m.set(f(v), (m.get(f(v)) ?? 0) + 1);
      return [...m.entries()].sort((a, b) => b[1] - a[1]);
    };
    return { tipos: conta((v) => v.tipo), cores: conta((v) => v.cor), marcas: conta((v) => v.marca).slice(0, 10), modelos: conta((v) => `${v.marca} ${v.modelo}`).slice(0, 12) };
  }, [e]);
  if (e.semDados) return <SemLeituras real={real} />;
  const total = e.veiculos.length;
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {(['carro', 'moto', 'van', 'caminhao'] as TipoVeiculo[]).map((t) => {
          const n = d.tipos.find(([k]) => k === t)?.[1] ?? 0;
          return <Kpi key={t} rotulo={NOME_TIPO_VEICULO[t]} valor={formatarNumero(n)} detalhe={`${Math.round((n / Math.max(1, total)) * 100)}% dos veículos hoje`} />;
        })}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Secao titulo="Cores (estimadas)">
          <div className="flex flex-col gap-1.5">
            {d.cores.map(([c, n]) => (
              <div key={c} className="grid grid-cols-[80px_1fr_60px] items-center gap-2 text-sm">
                <span className="flex items-center gap-1.5 capitalize text-on-surface"><span className="inline-block h-3 w-3 rounded-full border border-black/20" style={{ background: HEX_VEICULO[c as CorVeiculo] }} />{c}</span>
                <span className="h-3 rounded-sm bg-surface-container"><span className="block h-3 rounded-sm bg-primary" style={{ width: `${(n / d.cores[0][1]) * 100}%` }} /></span>
                <span className="text-right tabular-nums text-on-surface-variant">{Math.round((n / total) * 100)}%</span>
              </div>
            ))}
          </div>
        </Secao>
        <Secao titulo="Marcas (estimadas)">
          <GraficoBarras horizontal dados={d.marcas.map(([marca, n]) => ({ marca, veiculos: n }))} x="marca" series={[{ chave: 'veiculos', nome: 'Veículos' }]} altura={320} />
        </Secao>
        <Secao titulo="Modelos mais vistos (estimados)" className="lg:col-span-2">
          <GraficoBarras dados={d.modelos.map(([modelo, n]) => ({ modelo, veiculos: n }))} x="modelo" series={[{ chave: 'veiculos', nome: 'Veículos' }]} altura={300} />
        </Secao>
      </div>
      <p className="text-xs text-on-surface-variant">Cor, marca e modelo são estimados pela câmera e podem errar em veículos parecidos.</p>
    </div>
  );
}

// ---------- 4.6 busca de veículo ----------

export function BuscaVeiculo({ real, setores }: { real: DadosReais; setores: SetorEstac[] }) {
  const e = useEstac(real, setores);
  const [f, setF] = useState({ placa: '', cor: '', tipo: '', modelo: '', de: '', ate: '', camera: '' });
  const [busca, setBusca] = useState<typeof f | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const res = useMemo(() => {
    if (!busca) return [];
    const m = (h: string) => (h ? Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5)) : null);
    const de = m(busca.de);
    const ate = m(busca.ate);
    return e.veiculos
      .filter((v) => placaBate(v.placa, busca.placa) && (!busca.cor || v.cor === busca.cor) && (!busca.tipo || v.tipo === busca.tipo) && (!busca.modelo || `${v.marca} ${v.modelo}`.toLowerCase().includes(busca.modelo.toLowerCase())) && (de == null || (v.saida ?? 9999) >= de) && (ate == null || v.entrada <= ate) && (!busca.camera || v.cancelaEntrada === busca.camera || v.cancelaSaida === busca.camera))
      .slice(-60)
      .reverse();
  }, [busca, e]);
  const v = res.find((x) => x.id === sel) ?? res[0];
  const campo = 'h-10 w-full rounded-md border border-outline-variant bg-surface px-2 text-sm text-on-surface';
  if (e.semDados) return <SemLeituras real={real} />;
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <Secao titulo="Procurar veículo" descricao='Placa completa ou parcial (use * para qualquer coisa: "Q*23"), cor, tipo, modelo, câmera e horário.' className="xl:col-span-2">
        <form className="grid grid-cols-2 gap-3 md:grid-cols-4" onSubmit={(x) => { x.preventDefault(); setBusca(f); setSel(null); }}>
          <input className={campo} placeholder="Placa (ex.: Q, QRX, Q*23)" value={f.placa} onChange={(x) => setF({ ...f, placa: x.target.value })} />
          <select className={campo} value={f.cor} onChange={(x) => setF({ ...f, cor: x.target.value })}>
            <option value="">Qualquer cor</option>
            {CORES_VEICULO.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className={campo} value={f.tipo} onChange={(x) => setF({ ...f, tipo: x.target.value })}>
            <option value="">Qualquer tipo</option>
            {(Object.keys(NOME_TIPO_VEICULO) as TipoVeiculo[]).map((t) => <option key={t} value={t}>{NOME_TIPO_VEICULO[t]}</option>)}
          </select>
          <input className={campo} placeholder="Modelo ou marca" value={f.modelo} onChange={(x) => setF({ ...f, modelo: x.target.value })} />
          <label className="text-xs text-on-surface-variant">De<input type="time" className={campo} value={f.de} onChange={(x) => setF({ ...f, de: x.target.value })} /></label>
          <label className="text-xs text-on-surface-variant">Até<input type="time" className={campo} value={f.ate} onChange={(x) => setF({ ...f, ate: x.target.value })} /></label>
          <label className="text-xs text-on-surface-variant">Câmera
            <select className={campo} value={f.camera} onChange={(x) => setF({ ...f, camera: x.target.value })}>
              <option value="">Todas</option>
              {[...new Set(e.veiculos.flatMap((x) => [x.cancelaEntrada, x.cancelaSaida]).filter(Boolean))].map((c) => <option key={c!} value={c!}>{c}</option>)}
            </select>
          </label>
          <button type="submit" className="mt-4 h-10 rounded-md bg-primary text-sm font-semibold text-on-primary">Buscar</button>
        </form>
        {busca && (
          <div className="mt-5 border-t border-outline-variant pt-4">
            <p className="mb-2 text-sm font-semibold text-on-surface">{res.length} veículo(s){res.length === 60 ? ' (os 60 mais recentes)' : ''}</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {res.map((x) => (
                <button key={x.id} onClick={() => setSel(x.id)} className={cn('rounded-sm border p-1.5 text-left', v?.id === x.id ? 'border-primary ring-2 ring-primary/30' : 'border-outline-variant hover:bg-surface-container-low')}>
                  <CenaSimulada foto={{ cor1: x.cor as never, cor2: 'preto', veiculo: true }} />
                  <p className="mt-1 font-mono text-xs font-semibold text-on-surface">{mascararPlaca(x.placa)}</p>
                  <p className="text-[11px] capitalize text-on-surface-variant">{x.cor} · {x.marca} {x.modelo}</p>
                  <p className="text-[11px] text-on-surface-variant">{fmtMin(x.entrada)} – {x.saida != null ? fmtMin(x.saida) : 'no estacionamento'}</p>
                </button>
              ))}
            </div>
            {!res.length && <p className="text-sm text-on-surface-variant">Nenhum veículo com esses dados.</p>}
          </div>
        )}
      </Secao>
      <Secao titulo="Veículo">
        {v ? (
          <div className="text-sm">
            <CenaSimulada foto={{ cor1: v.cor as never, cor2: 'preto', veiculo: true }} rotulo={v.cancelaEntrada} hora={fmtMin(v.entrada)} />
            <p className="mt-2 font-mono text-lg font-bold text-on-surface">{mascararPlaca(v.placa)}</p>
            <p className="capitalize text-on-surface-variant">{NOME_TIPO_VEICULO[v.tipo]} · {v.cor} · {v.marca} {v.modelo}</p>
            <ol className="mt-3 flex flex-col gap-1 text-xs text-on-surface-variant">
              <li><b className="text-on-surface">{fmtMin(v.entrada)}</b> · entrada pela {v.cancelaEntrada}</li>
              <li><b className="text-on-surface">{fmtMin(v.entrada + v.circulouMin)}</b> · estacionou no setor {v.setor} (câmera do setor)</li>
              {v.saida != null ? <li><b className="text-on-surface">{fmtMin(v.saida)}</b> · saída pela {v.cancelaSaida}</li> : <li>Ainda no estacionamento</li>}
            </ol>
            <p className="mt-3 text-[11px] text-on-surface-variant">Clipe curto de cada câmera: disponível no modo Real, com as câmeras ligadas. Placa mostrada parcialmente.</p>
          </div>
        ) : (
          <p className="text-sm text-on-surface-variant">Faça a busca e escolha um veículo.</p>
        )}
      </Secao>
    </div>
  );
}

// ---------- 4.7 auditoria (simulação) ----------

export function AuditoriaSim() {
  const [simulacao] = useSimulacaoShopping();
  const a = agoraDemo();
  const [dia, setDia] = useState(somarDias(a.data, -1));
  const d = useMemo(() => auditoriaDoDia(dia), [dia]);
  if (!simulacao) return null;
  const perda = d.divergencias.reduce((s, x) => s + x.valor, 0);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-2 text-sm text-on-surface">
        Dia
        <input type="date" value={dia} max={a.data} onChange={(e) => setDia(e.target.value)} className="h-9 rounded-md border border-outline-variant bg-surface px-2 text-sm" />
        <Badge variant="warning">Simulação</Badge>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi rotulo="Entradas vistas pelas câmeras" valor={formatarNumero(d.entradasCamera)} />
        <Kpi rotulo="Tickets registrados" valor={formatarNumero(d.tickets)} detalhe={`${formatarNumero(d.isentos)} isentos (credenciados)`} />
        <Kpi rotulo="Divergências" valor={formatarNumero(d.divergencias.length)} detalhe={`${formatarNumero(d.entradasCamera - d.tickets - d.isentos)} a mais nas câmeras`} />
        <Kpi rotulo="Receita em risco" valor={`R$ ${perda.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`} detalhe="pela tabela de preço configurada" />
      </div>
      <Secao titulo="Por cabine e cancela">
        <Tabela cabecalho={['Cabine', 'Saídas', 'Pagas', 'Sem pagamento']} alinharDireita={[1, 2, 3]} linhas={d.porCabine.map((c) => [c.cabine, formatarNumero(c.saidas), formatarNumero(c.pagos), c.semPagamento ? <span key="s" className="font-semibold text-error">{c.semPagamento}</span> : '0'])} />
      </Secao>
      <Secao titulo="Divergências do dia" descricao="Saída sem pagamento e ticket com tempo menor que o visto pela câmera.">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {d.divergencias.map((x) => (
            <div key={x.id} className="flex gap-3 rounded-sm border border-outline-variant p-2">
              <div className="w-28 shrink-0"><CenaSimulada foto={{ cor1: 'prata' as never, cor2: 'preto', veiculo: true }} /></div>
              <div className="text-xs text-on-surface-variant">
                <p className="text-sm font-semibold text-on-surface">{x.tipo === 'saida_sem_pagamento' ? 'Saída sem pagamento' : 'Valor divergente'} · R$ {x.valor.toFixed(2).replace('.', ',')}</p>
                <p>{fmtMin(x.minuto)} · {x.cabine} · <span className="font-mono">{mascararPlaca(x.placa)}</span></p>
                <p>{x.descricao}</p>
              </div>
            </div>
          ))}
        </div>
      </Secao>
    </div>
  );
}

// ---------- 4.9 doca (simulação + real sem leituras) ----------

export function Doca({ real, setores, docaMaxMin, fornecedores }: { real: DadosReais; setores: SetorEstac[]; docaMaxMin: number; fornecedores: { placa: string; nome: string | null }[] }) {
  const e = useEstac(real, setores);
  const ev = useMemo(() => (e.simulacao ? docaDoDia(e.data, e.agoraMin) : []), [e]);
  if (!e.simulacao) return <SemLeituras real={real} extra={`Fornecedores cadastrados: ${fornecedores.length}.`} />;
  const naDoca = ev.filter((x) => x.inicio != null && x.fim == null);
  const esperando = ev.filter((x) => x.inicio == null);
  const feitos = ev.filter((x) => x.fim != null);
  const media = feitos.length ? feitos.reduce((s, x) => s + (x.fim! - x.inicio!), 0) / feitos.length : 0;
  const porForn = new Map<string, { n: number; min: number }>();
  for (const x of feitos) {
    const k = x.fornecedor ?? 'Não cadastrado';
    const a = porForn.get(k) ?? { n: 0, min: 0 };
    porForn.set(k, { n: a.n + 1, min: a.min + (x.fim! - x.inicio!) });
  }
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi rotulo="Na doca agora" valor={naDoca.length} />
        <Kpi rotulo="Esperando" valor={esperando.length} />
        <Kpi rotulo="Tempo médio na doca" valor={`${Math.round(media)} min`} detalhe={`limite ${docaMaxMin} min`} />
        <Kpi rotulo="Não cadastrados hoje" valor={ev.filter((x) => !x.fornecedor).length} />
      </div>
      <Secao titulo="Veículos de hoje">
        <Tabela
          cabecalho={['Placa', 'Fornecedor', 'Chegou', 'Começou', 'Terminou', 'Tempo na doca', '']}
          linhas={[...ev].reverse().map((x) => {
            const t = x.inicio != null ? (x.fim ?? e.agoraMin) - x.inicio : null;
            return [
              <span key="p" className="font-mono">{mascararPlaca(x.placa)}</span>,
              x.fornecedor ?? <Badge key="f" variant="error">não cadastrado</Badge>,
              fmtMin(x.chegada),
              x.inicio != null ? fmtMin(x.inicio) : 'esperando',
              x.fim != null ? fmtMin(x.fim) : x.inicio != null ? 'na doca' : '—',
              t != null ? `${Math.round(t)} min` : `espera ${Math.round(e.agoraMin - x.chegada)} min`,
              t != null && t > docaMaxMin ? <Badge key="a" variant="warning">acima do limite</Badge> : null,
            ];
          })}
        />
      </Secao>
      <Secao titulo="Histórico por fornecedor (hoje)">
        <Tabela cabecalho={['Fornecedor', 'Entregas', 'Tempo médio']} alinharDireita={[1, 2]} linhas={[...porForn.entries()].sort((a, b) => b[1].n - a[1].n).map(([k, a]) => [k, String(a.n), `${Math.round(a.min / a.n)} min`])} />
      </Secao>
    </div>
  );
}
