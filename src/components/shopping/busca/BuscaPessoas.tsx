'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { Secao } from '@/components/shopping/Comum';
import { Planta, type Seta } from '@/components/shopping/Planta';
import { PlayerCaso, desenharPessoas } from '@/components/shopping/casos/PlayerCaso';
import { CenaSimulada, cameraDemoMaisPerto } from '@/components/shopping/seguranca/Cena';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { POSICAO_NA_PLANTA, carregarCaso, carregarIndice, fmtTempo, type Caso, type PessoaCaso } from '@/lib/shopping/casos';
import { agoraDemo } from '@/lib/shopping/demo';
import { ENTRADAS, type Andar } from '@/lib/shopping/planta';
import { fmtMin } from '@/lib/shopping/simEstacionamento';
import {
  CORES, FAIXAS_IDADE, HEX_COR, TIPOS_BAIXO, TIPOS_CIMA, ehCrianca, nomeCurto,
  type Atributos, type Avistamento, type Cor, type FaixaIdade, type TipoBaixo, type TipoCima,
} from '@/lib/shopping/simSeguranca';
import { CAMERAS } from '@/lib/shopping/planta';
import { abrirBusca, encerrarBusca } from '@/app/(sistema)/shopping-caruaru/(area-logada)/seguranca/acoes';
import { lerTexto, coresDaFoto } from './interpretar';

// Busca de pessoas (criança ou adulto) pela descrição ou por uma foto de
// referência. O sistema sugere candidatos ordenados por semelhança; quem
// confirma é a equipe de Segurança.

type SimNao = '' | 'sim' | 'nao';
export type Consulta = {
  cimaTipo: TipoCima | ''; cimaCor: Cor | ''; baixoTipo: TipoBaixo | ''; baixoCor: Cor | '';
  bone: SimNao; mochila: SimNao; faixa: FaixaIdade | ''; genero: '' | 'masculino' | 'feminino'; alturaCm: number | null;
};
const VAZIA: Consulta = { cimaTipo: '', cimaCor: '', baixoTipo: '', baixoCor: '', bone: '', mochila: '', faixa: '', genero: '', alturaCm: null };

type Candidato = {
  chave: string;
  nota: number; // 0-100
  atributos: Atributos;
  andar: Andar;
  x: number;
  y: number;
  cameraNome: string;
  minutoOuT: number; // simulação: minuto do dia; real: segundo do vídeo
  trajeto: Avistamento[];
  sim?: { id: number };
  real?: { caso: Caso; p: PessoaCaso };
};

const PESOS = { cimaCor: 3, baixoCor: 3, cimaTipo: 1, baixoTipo: 1, bone: 1.5, mochila: 1.5, faixa: 2.5, genero: 1.5, altura: 2 };
const VIZINHAS = (f: FaixaIdade) => {
  const i = FAIXAS_IDADE.indexOf(f);
  return [FAIXAS_IDADE[i - 1], FAIXAS_IDADE[i + 1]].filter(Boolean);
};

export function pontuar(a: Atributos, q: Consulta, segunda: { cima?: string; baixo?: string } = {}): number {
  let total = 0;
  let pontos = 0;
  const criterio = (peso: number, valor: unknown, alvo: unknown, parcial = false) => {
    if (alvo === '' || alvo == null) return;
    total += peso;
    if (valor == null) pontos += peso * 0.4; // a câmera não viu: não tira nem dá tudo
    else if (valor === alvo) pontos += peso;
    else if (parcial) pontos += peso * 0.5;
  };
  criterio(PESOS.cimaCor, a.cima.cor, q.cimaCor, segunda.cima === q.cimaCor);
  criterio(PESOS.baixoCor, a.baixo.cor, q.baixoCor, segunda.baixo === q.baixoCor);
  criterio(PESOS.cimaTipo, a.cima.tipo, q.cimaTipo);
  criterio(PESOS.baixoTipo, a.baixo.tipo, q.baixoTipo);
  if (q.bone) criterio(PESOS.bone, a.bone == null ? null : a.bone ? 'sim' : 'nao', q.bone);
  if (q.mochila) criterio(PESOS.mochila, a.mochila == null && a.bolsa == null ? null : a.mochila || a.bolsa ? 'sim' : 'nao', q.mochila);
  criterio(PESOS.faixa, a.faixa, q.faixa, !!(a.faixa && q.faixa && VIZINHAS(q.faixa).includes(a.faixa)));
  criterio(PESOS.genero, a.genero, q.genero);
  if (q.alturaCm) {
    total += PESOS.altura;
    if (a.alturaCm == null) pontos += PESOS.altura * 0.4;
    else {
      const d = Math.abs(a.alturaCm - q.alturaCm);
      pontos += d <= 10 ? PESOS.altura : d <= 20 ? PESOS.altura * 0.5 : 0;
    }
  }
  return total ? Math.round((pontos / total) * 100) : 0;
}

/** Pessoa real do motor (vídeos de demonstração) no formato de atributos. */
function atributosReais(p: PessoaCaso): Atributos {
  const x = (p as PessoaCaso & { atributos?: Partial<Atributos> }).atributos ?? {};
  const faixaAltura: FaixaIdade | null = p.altura_cm == null ? null : p.altura_cm < 115 ? '0-5' : p.altura_cm < 140 ? '6-12' : null;
  return {
    cima: { tipo: x.cima?.tipo ?? null, cor: (p.cima?.cor as Cor) ?? x.cima?.cor ?? null },
    baixo: { tipo: x.baixo?.tipo ?? null, cor: (p.baixo?.cor as Cor) ?? x.baixo?.cor ?? null },
    bone: x.bone ?? null,
    mochila: x.mochila ?? null,
    bolsa: x.bolsa ?? null,
    genero: x.genero ?? null,
    faixa: x.faixa ?? faixaAltura,
    alturaCm: p.altura_cm ?? null,
  };
}

// Descrições de pessoas que aparecem de verdade nos vídeos das câmeras.
const EXEMPLOS_REAIS = {
  crianca: ['menino de camiseta vermelha e calça preta', 'criança de blusa azul', 'criança de camiseta preta e calça cinza'],
  adulto: ['blusa preta e calça preta', 'camiseta branca e calça cinza', 'roupa vermelha'],
};

const JANELAS = [
  { min: 15, rotulo: 'Últimos 15 min' },
  { min: 30, rotulo: 'Últimos 30 min' },
  { min: 60, rotulo: 'Última hora' },
  { min: 0, rotulo: 'Dia todo' },
];

export function BuscaPessoas({ urlMotor, usuario, textoInicial = '', adultoInicial = false }: { urlMotor: string; usuario: string; textoInicial?: string; adultoInicial?: boolean }) {
  // Sempre as câmeras reais (vídeos analisados pelo motor). Nada simulado aqui.
  const simulacao = false;
  const [base, setBase] = useState<string | null>(null); // de onde vêm os recortes
  const [motorNoAr, setMotorNoAr] = useState(false);
  const [tipo, setTipo] = useState<'crianca' | 'adulto'>(adultoInicial ? 'adulto' : 'crianca');
  const [q, setQ] = useState<Consulta>(() => ({ ...VAZIA, faixa: adultoInicial ? '' : '6-12', ...lerTexto(textoInicial) }));
  const [texto, setTexto] = useState(textoInicial);
  const [foto, setFoto] = useState<string | null>(null);
  const [andar, setAndar] = useState<'' | Andar>('');
  const [janela, setJanela] = useState(60);
  const [buscada, setBuscada] = useState<{ q: Consulta; andar: string; janela: number; k: number } | null>(null);
  const [selChave, setSel] = useState<string | null>(null);
  const [casos, setCasos] = useState<Caso[] | null>(null);
  const [erroMotor, setErroMotor] = useState<string | null>(null);
  const [relogio, setRelogio] = useState(() => agoraDemo());
  const [auditoria, setAuditoria] = useState<string[]>([]);
  const resultadosRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (casos) return;
    // Motor ligado: dados e vídeo dele. Desligado: cópia dos dados servida pelo site (sem vídeo).
    const carregar = (b: string) => carregarIndice(b).then((ind) => Promise.all(ind.map((i) => carregarCaso(b, i.camera))));
    carregar(urlMotor)
      .then((c) => {
        setMotorNoAr(true);
        setBase(`${urlMotor}/casos`);
        setCasos(c);
      })
      .catch(() =>
        fetch('/shopping-casos/indice.json')
          .then((r) => (r.ok ? r.json() : Promise.reject(new Error('sem dados'))))
          .then((ind: { camera: string }[]) => Promise.all(ind.map((i) => fetch(`/shopping-casos/${i.camera}.json`).then((r) => r.json() as Promise<Caso>))))
          .then((c) => {
            setBase('/shopping-casos');
            setCasos(c);
          })
          .catch((e) => setErroMotor(String(e.message ?? e)))
      );
  }, [casos, urlMotor]);

  // Relógio da simulação (acompanhamento ao vivo atualiza os resultados).
  useEffect(() => {
    const t = setInterval(() => setRelogio(agoraDemo()), 15000);
    return () => clearInterval(t);
  }, []);
  const agoraMin = relogio.hora * 60 + relogio.minuto;

  const resultados = useMemo<Candidato[]>(() => {
    if (!buscada) return [];
    const { q: c, andar: an, janela: jan } = buscada;
    const crianca = tipo === 'crianca';
    let lista: Candidato[] = [];
    if (casos) {
      for (const caso of casos) {
        if (an && caso.andar !== an) continue;
        const pos = POSICAO_NA_PLANTA[caso.camera];
        for (const p of caso.pessoas) {
          if (!p.recorte) continue;
          const a = atributosReais(p);
          if (crianca && caso.estatura_confiavel && p.altura_cm != null && p.altura_cm > 150) continue;
          if (!crianca && p.altura_cm != null && p.altura_cm < 125) continue;
          lista.push({ chave: `${caso.camera}#${p.id}`, nota: pontuar(a, c, { cima: p.cima?.segunda, baixo: p.baixo?.segunda }), atributos: a, andar: caso.andar, x: pos?.x ?? 500, y: pos?.y ?? 280, cameraNome: caso.nome, minutoOuT: p.t_recorte ?? p.entrada, trajeto: [], real: { caso, p } });
        }
      }
    }
    lista = lista.filter((x) => x.nota >= 55).sort((a, b) => b.nota - a.nota || b.minutoOuT - a.minutoOuT);
    // Real: cada câmera é um vídeo separado; o "trajeto provável" junta os melhores candidatos de câmeras diferentes.
    if (!simulacao) {
      const porCam = new Map<string, Candidato>();
      for (const x of lista) if (!porCam.has(x.real!.caso.camera)) porCam.set(x.real!.caso.camera, x);
      const trajeto = [...porCam.values()].filter((x) => x.nota >= 75).map((x, i) => ({ camera: x.real!.caso.camera, andar: x.andar, x: x.x, y: x.y, ini: i, fim: i }));
      lista = lista.map((x) => ({ ...x, trajeto }));
    }
    return lista.slice(0, 30);
  }, [buscada, simulacao, casos, relogio.data, agoraMin, tipo]);

  const sel = resultados.find((r) => r.chave === selChave) ?? resultados[0] ?? null;

  function buscar() {
    setBuscada({ q, andar, janela, k: Date.now() });
    setSel(null);
    const desc = descrever(q);
    setAuditoria((a) => [`${fmtMin(agoraMin)} · ${usuario} buscou ${tipo === 'crianca' ? 'criança' : 'adulto'}: ${texto.trim() ? `“${texto.trim()}” ` : ''}(${desc})`, ...a]);
    requestAnimationFrame(() => resultadosRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  function mudarTipo(t: 'crianca' | 'adulto') {
    setTipo(t);
    setQ((x) => ({ ...x, faixa: t === 'crianca' ? '6-12' : '' }));
    setBuscada(null);
  }

  async function lerFoto(arquivo: File) {
    const url = await new Promise<string>((ok) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result));
      r.readAsDataURL(arquivo);
    });
    setFoto(url);
    const cores = await coresDaFoto(url);
    setQ((x) => ({ ...x, cimaCor: cores.cima ?? x.cimaCor, baixoCor: cores.baixo ?? x.baixoCor }));
  }

  const faixasDoTipo = FAIXAS_IDADE.filter((f) => (tipo === 'crianca' ? ehCrianca(f) || f === '13-17' : !ehCrianca(f)));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Tipo de busca">
        {(['crianca', 'adulto'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tipo === t} onClick={() => mudarTipo(t)} className={cn('rounded-full border px-5 py-2 text-sm font-semibold transition-colors', tipo === t ? (t === 'crianca' ? 'border-error bg-error text-on-error' : 'border-primary bg-primary text-on-primary') : 'border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low')}>
            {t === 'crianca' ? 'Criança' : 'Adulto'}
          </button>
        ))}
      </div>

      {tipo === 'crianca' && <ModoCrianca simulacao={false} texto={texto} q={q} ultimo={sel} agoraMin={agoraMin} />}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Secao titulo={tipo === 'crianca' ? 'Descreva a criança' : 'Descreva a pessoa'} descricao={casos ? `Procurando em ${casos.length} câmeras reais · ${casos.reduce((n, c) => n + c.pessoas.length, 0)} pessoas registradas pelo motor${motorNoAr ? '' : ' (motor desligado: recortes sem vídeo)'}` : erroMotor ? 'Não foi possível carregar os dados das câmeras.' : 'Carregando as câmeras…'} className="xl:col-span-2">
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              buscar();
            }}
          >
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-on-surface-variant">O que foi informado (o texto preenche os campos)</span>
              <input
                value={texto}
                onChange={(e) => {
                  setTexto(e.target.value);
                  setQ((x) => ({ ...x, ...lerTexto(e.target.value) }));
                }}
                className="h-11 w-full rounded-md border border-outline-variant bg-surface px-3 text-sm text-on-surface outline-none focus:border-primary"
                placeholder={tipo === 'crianca' ? 'Ex.: menina de 6 anos, vestido rosa, mochila' : 'Ex.: homem de boné preto, camiseta branca, bermuda jeans, mochila'}
              />
              <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-on-surface-variant">
                Pessoas reais dos vídeos:
                {(tipo === 'crianca' ? EXEMPLOS_REAIS.crianca : EXEMPLOS_REAIS.adulto).map((e) => (
                  <button key={e} type="button" className="text-primary hover:underline" onClick={() => { setTexto(e); setQ({ ...VAZIA, faixa: tipo === 'crianca' ? '6-12' : '', ...lerTexto(e) }); }}>
                    “{e}”
                  </button>
                ))}
              </span>
            </label>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <Roupa rotulo="Roupa de cima" tipos={TIPOS_CIMA} tipo={q.cimaTipo} cor={q.cimaCor} mudar={(t, c) => setQ({ ...q, cimaTipo: t as TipoCima | '', cimaCor: c })} />
              <Roupa rotulo="Roupa de baixo" tipos={TIPOS_BAIXO} tipo={q.baixoTipo} cor={q.baixoCor} mudar={(t, c) => setQ({ ...q, baixoTipo: t as TipoBaixo | '', baixoCor: c })} />
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Escolha rotulo="Boné ou chapéu" valor={q.bone} mudar={(v) => setQ({ ...q, bone: v as SimNao })} opcoes={[['', 'Não sei'], ['sim', 'Sim'], ['nao', 'Não']]} />
              <Escolha rotulo="Mochila ou bolsa" valor={q.mochila} mudar={(v) => setQ({ ...q, mochila: v as SimNao })} opcoes={[['', 'Não sei'], ['sim', 'Sim'], ['nao', 'Não']]} />
              <Escolha rotulo="Idade (estimada)" valor={q.faixa} mudar={(v) => setQ({ ...q, faixa: v as FaixaIdade | '' })} opcoes={[['', 'Não sei'], ...faixasDoTipo.map((f) => [f, `${f} anos`] as [string, string])]} />
              <Escolha rotulo="Gênero (estimado)" valor={q.genero} mudar={(v) => setQ({ ...q, genero: v as Consulta['genero'] })} opcoes={[['', 'Não sei'], ['feminino', 'Feminino'], ['masculino', 'Masculino']]} />
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-on-surface-variant">Altura aproximada (cm)</span>
                <input type="number" min={60} max={210} step={5} value={q.alturaCm ?? ''} onChange={(e) => setQ({ ...q, alturaCm: e.target.value ? Number(e.target.value) : null })} className="h-10 w-full rounded-md border border-outline-variant bg-surface px-3 text-sm text-on-surface" placeholder={tipo === 'crianca' ? 'ex.: 120' : 'ex.: 175'} />
              </label>
              <Escolha rotulo="Onde procurar" valor={andar} mudar={(v) => setAndar(v as '' | Andar)} opcoes={[['', 'Shopping todo'], ['T', 'Térreo'], ['P1', 'Piso 1']]} />
            </div>

            <div className="flex flex-wrap items-center gap-3 rounded-md border border-dashed border-outline-variant p-3">
              {foto ? <img src={foto} alt="Foto de referência" className="h-20 w-16 rounded-sm object-cover" /> : null}
              <div className="min-w-0 flex-1 text-xs text-on-surface-variant">
                <p className="font-medium text-on-surface">Foto de referência (opcional)</p>
                <p>Se o responsável tiver uma foto da pessoa. O sistema lê as cores da roupa e, com o motor ligado, compara a aparência. A foto não fica guardada.</p>
              </div>
              <label className="inline-flex h-9 cursor-pointer items-center rounded-md border border-outline-variant px-3 text-sm font-medium text-on-surface hover:bg-surface-container-low">
                {foto ? 'Trocar foto' : 'Enviar foto'}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && void lerFoto(e.target.files[0])} />
              </label>
              {foto && (
                <button type="button" className="text-xs text-primary hover:underline" onClick={() => setFoto(null)}>
                  Tirar foto
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" className="h-12 min-w-56 flex-1 text-base" disabled={!casos}>
                Buscar nas câmeras
              </Button>
              <button
                type="button"
                className="text-xs text-primary hover:underline"
                onClick={() => {
                  setTexto('');
                  setFoto(null);
                  setQ({ ...VAZIA, faixa: tipo === 'crianca' ? '6-12' : '' });
                  setBuscada(null);
                }}
              >
                Limpar
              </button>
            </div>
          </form>

          {buscada && (
            <div ref={resultadosRef} className="mt-6 scroll-mt-4 border-t border-outline-variant pt-4">
              <p className="text-sm font-semibold text-on-surface">{resultados.length} candidato(s), do mais parecido para o menos</p>
              <p className="mb-3 text-xs text-on-surface-variant">O sistema sugere; um agente da Segurança confirma. </p>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
                {resultados.map((r) => (
                  <button key={r.chave} onClick={() => setSel(r.chave)} className={cn('rounded-sm border p-1.5 text-left transition-colors', sel?.chave === r.chave ? 'border-primary bg-surface-container-low ring-2 ring-primary/30' : 'border-outline-variant hover:bg-surface-container-low')}>
                    <Miniatura c={r} base={base ?? urlMotor} />
                    <p className="mt-1.5 truncate text-xs font-semibold text-on-surface">{nomeCurto(r.cameraNome)}</p>
                    <p className="text-[11px] text-on-surface-variant">{r.sim ? fmtMin(r.minutoOuT) : `aos ${fmtTempo(r.minutoOuT)} do vídeo`}</p>
                    <p className={cn('text-[11px] font-semibold', r.nota >= 85 ? 'text-[var(--color-success)]' : 'text-on-surface')}>{r.nota}% de semelhança</p>
                  </button>
                ))}
              </div>
              {!resultados.length && <p className="text-sm text-on-surface-variant">Ninguém compatível. Tire um detalhe que a pessoa pode ter mudado (casaco, boné) ou aumente o período.</p>}
            </div>
          )}
        </Secao>

        <div className="flex flex-col gap-6">
          {sel ? <Detalhe c={sel} urlMotor={urlMotor} base={base ?? urlMotor} motorNoAr={motorNoAr} /> : (
            <Secao titulo="Candidato">
              <p className="text-sm text-on-surface-variant">Faça a busca e clique num candidato para ver a imagem, o horário e o trajeto no mapa.</p>
            </Secao>
          )}
          <Secao titulo="Como a busca funciona">
            <ul className="flex list-disc flex-col gap-1.5 pl-4 text-xs leading-relaxed text-on-surface-variant">
              <li>O motor guarda de cada pessoa só atributos: cores e tipo de roupa, boné, mochila ou bolsa, faixa de idade e gênero estimados, altura aproximada e um recorte. Sem rosto e sem nome.</li>
              <li>Cada critério informado vale pontos; o que a câmera não conseguiu ver conta pela metade. A semelhança é a soma.</li>
              <li>Idade, gênero e altura são estimativas e erram: por isso aparecem candidatos parecidos, não só iguais.</li>
              <li>Os recortes somem depois do prazo de retenção definido nas Configurações.</li>
            </ul>
          </Secao>
        </div>
      </div>

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Registro desta sessão</p>
        {auditoria.length ? <ul className="flex flex-col gap-1 text-xs text-on-surface-variant">{auditoria.map((a, i) => <li key={i}>{a}</li>)}</ul> : <p className="text-xs text-on-surface-variant">Nenhuma busca ainda.</p>}
      </div>
    </div>
  );
}

function descrever(q: Consulta): string {
  const p: string[] = [];
  if (q.cimaTipo || q.cimaCor) p.push(`${q.cimaTipo || 'roupa de cima'} ${q.cimaCor}`.trim());
  if (q.baixoTipo || q.baixoCor) p.push(`${q.baixoTipo || 'roupa de baixo'} ${q.baixoCor}`.trim());
  if (q.bone) p.push(q.bone === 'sim' ? 'com boné' : 'sem boné');
  if (q.mochila) p.push(q.mochila === 'sim' ? 'com mochila ou bolsa' : 'sem mochila');
  if (q.faixa) p.push(`${q.faixa} anos`);
  if (q.genero) p.push(q.genero);
  if (q.alturaCm) p.push(`~${q.alturaCm} cm`);
  return p.join(', ') || 'sem filtros';
}

function Miniatura({ c, base }: { c: Candidato; base: string }) {
  if (c.real) return <img src={`${base}/${c.real.p.recorte}`} alt={`Candidato na ${c.cameraNome}`} className="h-32 w-full rounded-sm bg-black object-contain" />;
  const a = c.atributos;
  return <CenaSimulada foto={{ cor1: a.cima.cor ?? 'cinza', cor2: a.baixo.cor ?? 'azul', bone: !!a.bone, mochila: !!(a.mochila || a.bolsa) }} />;
}

function Detalhe({ c, urlMotor, base, motorNoAr }: { c: Candidato; urlMotor: string; base: string; motorNoAr: boolean }) {
  const a = c.atributos;
  const [irPara, setIrPara] = useState<{ t: number; k: number } | null>(null);
  useEffect(() => {
    if (c.real) setIrPara({ t: Math.max(0, (c.real.p.t_recorte ?? c.real.p.entrada) - 1.5), k: Date.now() });
  }, [c.chave, c.real]);
  const trajeto = [...c.trajeto].sort((x, y) => x.ini - y.ini);
  const andares = [...new Set(trajeto.map((t) => t.andar))].length ? [...new Set(trajeto.map((t) => t.andar))] : [c.andar];
  const camVivo = c.real ? c.real.caso.camera : cameraDemoMaisPerto(c.andar, c.x, c.y);
  return (
    <Secao titulo={`${c.nota}% de semelhança`} descricao={`${c.cameraNome} · ${c.sim ? `vista por último às ${fmtMin(c.minutoOuT)}` : `aos ${fmtTempo(c.minutoOuT)} do vídeo`}`}>
      {c.real && !motorNoAr ? (
        <div>
          <img src={`${base}/${c.real.p.recorte}`} alt="Recorte do candidato" className="mx-auto h-64 rounded-sm bg-black object-contain" />
          <p className="mt-1 text-center text-[11px] text-on-surface-variant">Recorte guardado pelo motor. Ligue o motor nas Configurações para ver o vídeo.</p>
        </div>
      ) : c.real ? (
        <PlayerCaso
          key={c.real.caso.camera}
          urlMotor={urlMotor}
          caso={c.real.caso}
          irPara={irPara}
          trecho={{ inicio: c.real.p.entrada - 2, fim: c.real.p.saida + 2, rotulo: 'candidato' }}
          desenhar={(ctx, t, w, h) => desenharPessoas(ctx, c.real!.caso.pessoas, t, w, h, { destaque: new Set([c.real!.p.id]), esmaecer: true, rastroS: 6, rotular: (p) => (p.id === c.real!.p.id ? 'candidato' : null) })}
        />
      ) : (
        <CenaSimulada foto={{ cor1: a.cima.cor ?? 'cinza', cor2: a.baixo.cor ?? 'azul', bone: !!a.bone, mochila: !!(a.mochila || a.bolsa) }} rotulo={nomeCurto(c.cameraNome)} hora={fmtMin(c.minutoOuT)} />
      )}
      <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-on-surface-variant">
        <li>Cima: <b className="text-on-surface">{[a.cima.tipo, a.cima.cor].filter(Boolean).join(' ') || '?'}</b></li>
        <li>Baixo: <b className="text-on-surface">{[a.baixo.tipo, a.baixo.cor].filter(Boolean).join(' ') || '?'}</b></li>
        <li>Boné: <b className="text-on-surface">{a.bone == null ? '?' : a.bone ? 'sim' : 'não'}</b></li>
        <li>Mochila/bolsa: <b className="text-on-surface">{a.mochila == null && a.bolsa == null ? '?' : a.mochila || a.bolsa ? 'sim' : 'não'}</b></li>
        <li>Idade (est.): <b className="text-on-surface">{a.faixa ? `${a.faixa} anos` : '?'}</b></li>
        <li>Gênero (est.): <b className="text-on-surface">{a.genero ?? '?'}</b></li>
        <li>Altura (aprox.): <b className="text-on-surface">{a.alturaCm ? `${(a.alturaCm / 100).toFixed(2).replace('.', ',')} m` : '?'}</b></li>
      </ul>
      {camVivo && (
        <a href={`/shopping-caruaru/ao-vivo?camera=${encodeURIComponent(camVivo)}`} className="mt-3 inline-flex h-9 items-center rounded-md bg-primary px-3 text-sm font-semibold text-on-primary">
          Acompanhar ao vivo
        </a>
      )}
      <div className="mt-4">
        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-on-surface-variant">{c.sim ? 'Últimos lugares onde foi vista' : 'Trajeto provável (candidatos parecidos em outras câmeras)'}</p>
        {trajeto.length ? (
          <ol className="mb-2 flex flex-col gap-0.5 text-xs text-on-surface-variant">
            {trajeto.map((t, i) => (
              <li key={i}>
                <b className="text-on-surface">{i + 1}.</b> {nomeCurto(CAMERAS.find((x) => x.id === t.camera)?.nome ?? (POSICAO_NA_PLANTA[t.camera]?.rotulo ?? t.camera))}
                {c.sim ? ` · ${fmtMin(t.ini)}` : ''}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mb-2 text-xs text-on-surface-variant">Vista só nesta câmera.</p>
        )}
        {andares.map((an) => {
          const pts = trajeto.map((t, i) => ({ ...t, n: i + 1 })).filter((t) => t.andar === an);
          const setas: Seta[] = pts.slice(1).map((t, i) => ({ de: [pts[i].x, pts[i].y], para: [t.x, t.y], valor: 1, cor: '#d03b3b' }));
          return (
            <div key={an} className="mt-2">
              <p className="text-[11px] text-on-surface-variant">{an === 'T' ? 'Térreo' : 'Piso 1'}</p>
              <Planta andar={an} setas={setas} marcadores={(pts.length ? pts : [{ x: c.x, y: c.y, n: 1 }]).map((t) => ({ x: t.x, y: t.y, rotulo: String(t.n), tom: t.n === trajeto.length ? 'alerta' : 'info' }))} />
            </div>
          );
        })}
      </div>
    </Secao>
  );
}

function Roupa({ rotulo, tipos, tipo, cor, mudar }: { rotulo: string; tipos: readonly string[]; tipo: string; cor: Cor | ''; mudar: (tipo: string, cor: Cor | '') => void }) {
  return (
    <div className="rounded-md border border-outline-variant p-3">
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-on-surface-variant">{rotulo}</p>
      <div className="mb-2 flex flex-wrap gap-1">
        {['', ...tipos].map((t) => (
          <button key={t || 'qualquer'} type="button" onClick={() => mudar(t, cor)} className={cn('rounded-full border px-2.5 py-1 text-xs', tipo === t ? 'border-primary bg-primary/10 font-semibold text-on-surface' : 'border-outline-variant text-on-surface-variant hover:bg-surface-container-low')}>
            {t || 'Qualquer'}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {CORES.map((c) => (
          <button key={c} type="button" title={c} aria-label={c} aria-pressed={cor === c} onClick={() => mudar(tipo, cor === c ? '' : c)} className={cn('h-7 w-7 rounded-full border border-black/15', cor === c && 'ring-2 ring-primary ring-offset-2 ring-offset-surface')} style={{ background: HEX_COR[c] }} />
        ))}
      </div>
      <p className="mt-1 text-[11px] text-on-surface-variant">{[tipo, cor].filter(Boolean).join(' ') || 'qualquer peça e cor'}</p>
    </div>
  );
}

function Escolha({ rotulo, valor, mudar, opcoes }: { rotulo: string; valor: string; mudar: (v: string) => void; opcoes: [string, string][] }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-on-surface-variant">{rotulo}</span>
      <select value={valor} onChange={(e) => mudar(e.target.value)} className="h-10 w-full rounded-md border border-outline-variant bg-surface px-2 text-sm text-on-surface">
        {opcoes.map(([v, r]) => (
          <option key={v} value={v}>
            {r}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Modo criança: prioridade máxima, todas as equipes, saídas em atenção, acompanhamento. */
function ModoCrianca({ simulacao, texto, q, ultimo, agoraMin }: { simulacao: boolean; texto: string; q: Consulta; ultimo: Candidato | null; agoraMin: number }) {
  const [aberta, setAberta] = useState<{ id: number | null; inicio: number } | null>(null);
  const [encerrada, setEncerrada] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const saidas = ENTRADAS.map((e) => e.nome);

  function abrir() {
    if (simulacao) return setAberta({ id: null, inicio: agoraMin });
    iniciar(async () => {
      const r = await abrirBusca({ crianca: true, texto: texto || descrever(q), filtros: q as unknown as Record<string, unknown>, alertarTodos: true });
      if (!r.ok) setErro(r.erro);
      else setAberta({ id: r.id ?? null, inicio: agoraMin });
    });
  }
  function encerrar(encontrada: boolean) {
    const nota = encontrada ? 'Criança encontrada' : 'Busca encerrada';
    if (aberta?.id) iniciar(async () => void (await encerrarBusca(aberta.id!, encontrada, '')));
    setEncerrada(`${nota} às ${fmtMin(agoraMin)}.`);
    setAberta(null);
  }

  return (
    <div className="rounded-md border-2 border-error bg-error-container/40 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-wide text-error">Criança perdida · prioridade máxima</p>
          <p className="mt-0.5 text-sm text-on-surface">
            {aberta ? `Busca aberta às ${fmtMin(aberta.inicio)}. Todas as equipes avisadas. Câmeras das saídas em atenção até a criança ser encontrada.` : 'Descreva a criança abaixo e abra a busca: todas as equipes recebem o alerta e as câmeras das saídas ficam em atenção.'}
          </p>
          {simulacao && aberta && <p className="text-xs text-on-surface-variant">Simulação: nenhum alerta real é enviado.</p>}
        </div>
        {aberta ? (
          <div className="flex gap-2">
            <Button size="sm" onClick={() => encerrar(true)} disabled={pendente}>
              Criança encontrada
            </Button>
            <Button size="sm" variant="outline" onClick={() => encerrar(false)} disabled={pendente}>
              Encerrar busca
            </Button>
          </div>
        ) : (
          <Button variant="danger" onClick={abrir} disabled={pendente}>
            Abrir busca e alertar todas as equipes
          </Button>
        )}
      </div>
      {erro && <p className="mt-2 text-sm text-error">{erro}</p>}
      {encerrada && !aberta && <p className="mt-2 text-sm text-on-surface">{encerrada}</p>}
      {aberta && (
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-sm bg-surface p-3">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Saídas em atenção</p>
            <div className="flex flex-wrap gap-1">{saidas.map((s) => <Badge key={s} variant="warning">{s}</Badge>)}</div>
          </div>
          <div className="rounded-sm bg-surface p-3">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-on-surface-variant">Acompanhamento ao vivo</p>
            {ultimo ? (
              <p className="text-sm text-on-surface">
                Candidato mais parecido ({ultimo.nota}%) visto por último em <b>{nomeCurto(ultimo.cameraNome)}</b>
                {ultimo.sim ? ` às ${fmtMin(ultimo.minutoOuT)}` : ''}. Atualiza sozinho.
              </p>
            ) : (
              <p className="text-sm text-on-surface-variant">Clique em Buscar nas câmeras para começar o acompanhamento.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
