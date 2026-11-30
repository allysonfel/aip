// Configuração dos módulos Segurança e Estacionamento: tipos e padrões.
// Fica em JSON na tabela shopping_modulos (uma linha por empresa); o que não
// estiver salvo vem destes padrões. Sem nada de servidor aqui (a tela usa).

import { ENTRADAS, type Andar } from './planta';
import { ESBOCO } from './plantaEsboco';
import { TIPOS_ALERTA, TIPOS_IDS, type Canal, type TipoAlerta } from './tiposAlerta';

export type Pt = [number, number];

// ---------- cerca digital ----------

export type TipoAreaCerca = 'perimetro' | 'acesso' | 'emergencia' | 'doca' | 'estacionamento';
export const NOME_AREA_CERCA: Record<TipoAreaCerca, string> = { perimetro: 'Perímetro', acesso: 'Acesso', emergencia: 'Saída de emergência', doca: 'Doca', estacionamento: 'Estacionamento' };
export const COR_AREA_CERCA: Record<TipoAreaCerca, string> = { perimetro: '#dc2626', acesso: '#2563eb', emergencia: '#ea580c', doca: '#7c3aed', estacionamento: '#0891b2' };

/** Área da cerca, desenhada sobre a planta (espaço 1000 x 560 de cada piso). */
export type AreaCerca = { id: string; nome: string; tipo: TipoAreaCerca; andar: Andar; pontos: Pt[]; fecha: string; abre: string; ativa: boolean };
export type Equipe = 'limpeza' | 'seguranca' | 'manutencao';
export const NOME_EQUIPE: Record<Equipe, string> = { limpeza: 'Limpeza', seguranca: 'Segurança', manutencao: 'Manutenção' };
/** Exceção: equipe cadastrada que pode estar na cerca em certo horário. */
export type ExcecaoCerca = { id: string; nome: string; equipe: Equipe; areas: string[]; inicio: string; fim: string; dias: number[] };

// ---------- avisos ----------

export type Responsavel = { id: string; nome: string; cargo: string; telefone: string; whatsapp: string; email: string };
export type RegraAviso = { ativo: boolean; canais: Canal[]; destinatarios: string[]; escalonarMin: number };
export type Autoridade = { id: string; nome: string; telefone: string; whatsapp: string; email: string };

// ---------- limites dos alertas de segurança ----------

export type LimitesSeguranca = {
  rondaVoltas: number; // voltas ao mesmo ponto
  rondaJanelaMin: number; // dentro de quantos minutos
  permanenciaMin: Record<'servico' | 'emergencia' | 'estacionamento' | 'loja', number>;
  correriaPessoas: number; // pessoas correndo ao mesmo tempo
  aglomeracaoPessoasM2: number;
  furtoAtencaoMin: number; // câmeras das saídas em atenção depois de um aviso de furto
  furtoJanelaMin: number; // quantos minutos para trás a busca automática olha
  restricaoSemelhancaMin: number; // % mínima para gerar alerta
  restricaoValidadeMeses: number;
};

// ---------- estacionamento ----------

export type PisoEstac = 'externo' | 'e50';
export const NOME_PISO: Record<PisoEstac, string> = { externo: 'Térreo (externo)', e50: 'Edifício E-50' };
/** Setor de vagas, desenhado no mapa esquemático (1000 x 560). */
export type SetorEstac = { id: string; nome: string; piso: PisoEstac; vagas: number; x: number; y: number; w: number; h: number };
export type PapelCamera = 'entrada' | 'saida' | 'setor' | 'doca';
export const NOME_PAPEL: Record<PapelCamera, string> = { entrada: 'Entrada', saida: 'Saída', setor: 'Setor de vagas', doca: 'Doca' };
export type DesenhoCamera = { vagas: Pt[][]; setores: { setor: string; pontos: Pt[] }[]; linhas: { nome: string; a: Pt; b: Pt }[] };
export type CameraEstac = { id: string; nome: string; papel: PapelCamera; setor: string | null; cancela: string | null; desenho: DesenhoCamera };
export type VagaEspecial = { id: string; setor: string; tipo: 'pcd' | 'idoso'; numero: string };
export type LimitesEstac = {
  circulandoMin: number; // veículo rodando sem parar
  paradoEntreCarrosS: number; // pessoa parada entre carros
  carrosRondados: number; // pessoa passando por vários carros
  docaMaxMin: number; // permanência na doca
  retencaoDias: number; // imagens e placas abertas
};

export type ConfigModulos = {
  cerca: AreaCerca[];
  excecoes: ExcecaoCerca[];
  responsaveis: Responsavel[];
  regras: Record<TipoAlerta, RegraAviso>;
  autoridades: Autoridade[];
  limites: LimitesSeguranca;
  estac: {
    setores: SetorEstac[];
    cameras: CameraEstac[];
    vagasEspeciais: VagaEspecial[];
    limites: LimitesEstac;
    painelEntradaAtivo: boolean;
    ondepareiAtivo: boolean;
    docaAbre: string;
    docaFecha: string;
  };
};

// ---------- padrões ----------

const ret = (x: number, y: number, w: number, h: number): Pt[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

/** Polígono simplificado (no máximo ~n pontos) para a cerca padrão. */
function simplificar(anel: Pt[], n = 24): Pt[] {
  const passo = Math.max(1, Math.floor(anel.length / n));
  return anel.filter((_, i) => i % passo === 0).map(([x, y]) => [Math.round(x), Math.round(y)] as Pt);
}

function cercaPadrao(): AreaCerca[] {
  const areas: AreaCerca[] = [];
  const contT = ESBOCO.T.contorno[0]?.[0] as Pt[] | undefined;
  const contP = ESBOCO.P1.contorno[0]?.[0] as Pt[] | undefined;
  if (contT) areas.push({ id: 'per-t', nome: 'Perímetro do Térreo', tipo: 'perimetro', andar: 'T', pontos: simplificar(contT), fecha: '22:30', abre: '08:00', ativa: true });
  if (contP) areas.push({ id: 'per-p1', nome: 'Perímetro do Piso 1', tipo: 'perimetro', andar: 'P1', pontos: simplificar(contP), fecha: '22:30', abre: '08:00', ativa: true });
  for (const e of ENTRADAS) {
    const r = e.rect;
    areas.push({ id: `ac-${e.id}`, nome: e.nome, tipo: 'acesso', andar: e.andar, pontos: ret(Math.round(r.x), Math.round(r.y), Math.round(r.w), Math.round(r.h)), fecha: '22:15', abre: '09:30', ativa: true });
  }
  areas.push({ id: 'em-1', nome: 'Saída de emergência Norte', tipo: 'emergencia', andar: 'T', pontos: ret(420, 14, 26, 16), fecha: '00:00', abre: '00:00', ativa: true });
  areas.push({ id: 'em-2', nome: 'Saída de emergência Oeste', tipo: 'emergencia', andar: 'T', pontos: ret(205, 160, 18, 26), fecha: '00:00', abre: '00:00', ativa: true });
  areas.push({ id: 'doca-1', nome: 'Doca de carga e descarga', tipo: 'doca', andar: 'T', pontos: ret(690, 30, 90, 50), fecha: '22:00', abre: '06:00', ativa: true });
  const est = ESBOCO.P1.estacionamento[0]?.[0] as Pt[] | undefined;
  if (est) areas.push({ id: 'est-e50', nome: 'Estacionamento E-50', tipo: 'estacionamento', andar: 'P1', pontos: simplificar(est, 16), fecha: '23:00', abre: '09:00', ativa: true });
  return areas;
}

function regrasPadrao(): Record<TipoAlerta, RegraAviso> {
  const r = {} as Record<TipoAlerta, RegraAviso>;
  for (const t of TIPOS_IDS) {
    const p = TIPOS_ALERTA[t].prioridade;
    r[t] = { ativo: true, canais: p === 1 ? ['painel', 'celular', 'whatsapp'] : ['painel', 'celular'], destinatarios: ['central', 'supervisor', 'gerente'], escalonarMin: p === 1 ? 3 : p === 2 ? 5 : 10 };
  }
  return r;
}

export const SETORES_PADRAO: SetorEstac[] = [
  { id: 'A', nome: 'Setor A', piso: 'externo', vagas: 180, x: 40, y: 60, w: 280, h: 200 },
  { id: 'B', nome: 'Setor B', piso: 'externo', vagas: 160, x: 360, y: 60, w: 260, h: 200 },
  { id: 'C', nome: 'Setor C', piso: 'externo', vagas: 140, x: 40, y: 300, w: 280, h: 200 },
  { id: 'D', nome: 'Setor D', piso: 'externo', vagas: 120, x: 360, y: 300, w: 260, h: 200 },
  { id: 'E', nome: 'Setor E', piso: 'e50', vagas: 110, x: 680, y: 60, w: 280, h: 200 },
  { id: 'F', nome: 'Setor F', piso: 'e50', vagas: 90, x: 680, y: 300, w: 280, h: 200 },
];

const SEM_DESENHO: DesenhoCamera = { vagas: [], setores: [], linhas: [] };

export const CONFIG_PADRAO: ConfigModulos = {
  cerca: cercaPadrao(),
  excecoes: [
    { id: 'ex-limpeza', nome: 'Equipe de limpeza noturna', equipe: 'limpeza', areas: ['per-t', 'per-p1'], inicio: '22:30', fim: '02:00', dias: [0, 1, 2, 3, 4, 5, 6] },
    { id: 'ex-ronda', nome: 'Ronda da segurança', equipe: 'seguranca', areas: [], inicio: '00:00', fim: '23:59', dias: [0, 1, 2, 3, 4, 5, 6] },
    { id: 'ex-manut', nome: 'Manutenção programada', equipe: 'manutencao', areas: ['per-t', 'doca-1'], inicio: '23:00', fim: '05:00', dias: [1, 3] },
  ],
  responsaveis: [
    { id: 'central', nome: 'Central de Segurança', cargo: 'Operador da central', telefone: '', whatsapp: '', email: '' },
    { id: 'supervisor', nome: 'Supervisor de Segurança', cargo: 'Supervisor', telefone: '', whatsapp: '', email: '' },
    { id: 'gerente', nome: 'Gerente de Operações', cargo: 'Gerência', telefone: '', whatsapp: '', email: '' },
  ],
  regras: regrasPadrao(),
  autoridades: [
    { id: 'pm', nome: 'Polícia Militar', telefone: '190', whatsapp: '', email: '' },
    { id: 'gm', nome: 'Guarda Municipal', telefone: '153', whatsapp: '', email: '' },
    { id: 'parceira', nome: 'Segurança parceira', telefone: '', whatsapp: '', email: '' },
  ],
  limites: {
    rondaVoltas: 3,
    rondaJanelaMin: 10,
    permanenciaMin: { servico: 10, emergencia: 3, estacionamento: 15, loja: 8 },
    correriaPessoas: 4,
    aglomeracaoPessoasM2: 2.5,
    furtoAtencaoMin: 60,
    furtoJanelaMin: 15,
    restricaoSemelhancaMin: 80,
    restricaoValidadeMeses: 12,
  },
  estac: {
    setores: SETORES_PADRAO,
    cameras: [
      { id: 'est-entrada-1', nome: 'Entrada principal (cancela 1)', papel: 'entrada', setor: null, cancela: 'Cancela 1', desenho: { ...SEM_DESENHO, linhas: [{ nome: 'Linha da cancela', a: [0.15, 0.7], b: [0.85, 0.7] }] } },
      { id: 'est-saida-1', nome: 'Saída principal (cancela 2)', papel: 'saida', setor: null, cancela: 'Cancela 2', desenho: { ...SEM_DESENHO, linhas: [{ nome: 'Linha da cancela', a: [0.15, 0.7], b: [0.85, 0.7] }] } },
      { id: 'est-saida-e50', nome: 'Saída E-50 (cancela 3)', papel: 'saida', setor: null, cancela: 'Cancela 3', desenho: SEM_DESENHO },
      { id: 'est-patio-a', nome: 'Pátio setor A', papel: 'setor', setor: 'A', cancela: null, desenho: SEM_DESENHO },
      { id: 'est-patio-e', nome: 'E-50 setor E', papel: 'setor', setor: 'E', cancela: null, desenho: SEM_DESENHO },
      { id: 'est-doca-1', nome: 'Doca de carga e descarga', papel: 'doca', setor: null, cancela: null, desenho: SEM_DESENHO },
    ],
    vagasEspeciais: [
      { id: 'v1', setor: 'A', tipo: 'pcd', numero: 'A-001' },
      { id: 'v2', setor: 'A', tipo: 'pcd', numero: 'A-002' },
      { id: 'v3', setor: 'A', tipo: 'idoso', numero: 'A-010' },
      { id: 'v4', setor: 'A', tipo: 'idoso', numero: 'A-011' },
      { id: 'v5', setor: 'E', tipo: 'pcd', numero: 'E-001' },
      { id: 'v6', setor: 'E', tipo: 'idoso', numero: 'E-008' },
    ],
    limites: { circulandoMin: 12, paradoEntreCarrosS: 90, carrosRondados: 4, docaMaxMin: 60, retencaoDias: 30 },
    painelEntradaAtivo: true,
    ondepareiAtivo: true,
    docaAbre: '06:00',
    docaFecha: '22:00',
  },
};

/** Junta o que está salvo com os padrões (campos novos ganham o padrão). */
export function mesclarConfig(salvo: Partial<ConfigModulos> | null | undefined): ConfigModulos {
  const s = salvo ?? {};
  const p = CONFIG_PADRAO;
  return {
    cerca: s.cerca ?? p.cerca,
    excecoes: s.excecoes ?? p.excecoes,
    responsaveis: s.responsaveis ?? p.responsaveis,
    regras: { ...p.regras, ...(s.regras ?? {}) },
    autoridades: s.autoridades ?? p.autoridades,
    limites: { ...p.limites, ...(s.limites ?? {}), permanenciaMin: { ...p.limites.permanenciaMin, ...(s.limites?.permanenciaMin ?? {}) } },
    estac: { ...p.estac, ...(s.estac ?? {}), limites: { ...p.estac.limites, ...(s.estac?.limites ?? {}) } },
  };
}

export const totalVagas = (c: ConfigModulos) => c.estac.setores.reduce((s, x) => s + x.vagas, 0);
