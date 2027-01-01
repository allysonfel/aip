'use client';

// Mapa tático da central (MapLibre GL): desenho próprio da feira (public/fundac/dados/feira.geojson),
// câmeras do plano "como vai ficar" com cones de visão, camadas opcionais e janelas de vídeo
// flutuantes (vazias nesta etapa). Três visões: Tático 3D, Tático 2D e Satélite (Esri World Imagery).
import 'maplibre-gl/dist/maplibre-gl.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GeoJSONSource, Map as MLMap, Marker } from 'maplibre-gl';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { Status } from './ui';
import { IcBussola, IcCamadas, IcCentralizar, IcFechar, IcFixar, IcGirarDir, IcGirarEsq, IcMais, IcMenos, IcSeta, IcTelaCheia } from './Icones';
import { DENUNCIAS, HISTORICO_ALERTAS, OCORRENCIAS, RECOMENDACOES } from '@/lib/fundac/dados';

export type Visao = 'Tático 3D' | 'Tático 2D' | 'Satélite';
type Tema = 'escuro' | 'claro';
export type Estado = 'online' | 'offline' | 'alto' | 'critico' | 'plano';
export type Camera = {
  codigo: string; local: string; origem: string; lat: number; lng: number;
  direcoes: number[]; abertura: number; alcance: number; grupo: string; lpr: boolean;
  tipo?: string; posicao?: 'projeto' | 'gps';
};
type Placa = { codigo: string; grande: boolean; local: string; lat: number; lng: number };
type Janela = { codigo: string; fixada: boolean; pos?: { x: number; y: number } };

const DADOS = '/fundac/dados';
const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const MAX_JANELAS = 4;
const PITCH_3D = 55;
const BEARING_3D = -18;
const JW = 320; // largura da janela de vídeo
const JH = 34 + Math.round((JW * 9) / 16); // cabeçalho + vídeo 16:9

const CAMADAS = [
  { id: 'cameras', nome: 'Câmeras' },
  { id: 'cones', nome: 'Cones de visão' },
  { id: 'calor', nome: 'Pontos quentes' },
  { id: 'rondas', nome: 'Rondas sugeridas' },
  { id: 'denuncias', nome: 'Denúncias do app' },
  { id: 'placas', nome: 'Placas "Feira Monitorada 24H"' },
  { id: 'lpr', nome: 'Leitura de placa pela IA' },
  { id: 'rotulos', nome: 'Rótulos' },
] as const;
type CamadaId = (typeof CAMADAS)[number]['id'];
const CAMADAS_PADRAO: Record<CamadaId, boolean> = { cameras: true, cones: true, calor: false, rondas: false, denuncias: false, placas: false, lpr: false, rotulos: true };
const LAYERS: Record<CamadaId, string[]> = {
  cameras: ['cam-pulso', 'cam', 'cam-sel'], cones: ['cones', 'cones-borda'], calor: ['calor'], rondas: ['rondas'],
  denuncias: ['denuncias'], placas: ['placas'], lpr: ['lpr'], rotulos: [],
};

/** "Rua 20 × Transversal 6 (ao lado das praças) · Quadra C" → "Rua 20 × Transv. 6 · Quadra C" */
export const localCurto = (local: string) => local.replace(/\s*\([^)]*\)/g, '').replace(/Transversal/g, 'Transv.').replace(/\s+/g, ' ').trim();

// ------------------------------------------------------------------ geometria
const RAD = Math.PI / 180;
function arco(c: Camera, de: number, ate: number, passo = 6): [number, number][] {
  const mLat = 111320, mLng = 111320 * Math.cos(c.lat * RAD);
  const pts: [number, number][] = [];
  for (let b = de; b <= ate + 0.01; b += Math.min(passo, ate - de || passo)) pts.push([c.lng + (Math.sin(b * RAD) * c.alcance) / mLng, c.lat + (Math.cos(b * RAD) * c.alcance) / mLat]);
  return pts;
}
function cones(cams: Camera[]): FeatureCollection {
  const f: Feature[] = [];
  for (const c of cams) {
    if (c.abertura >= 360) {
      const anel = arco(c, 0, 360, 12);
      f.push({ type: 'Feature', properties: { codigo: c.codigo }, geometry: { type: 'Polygon', coordinates: [[...anel, anel[0]]] } });
      continue;
    }
    for (const d of c.direcoes) {
      const a = arco(c, d - c.abertura / 2, d + c.abertura / 2);
      f.push({ type: 'Feature', properties: { codigo: c.codigo }, geometry: { type: 'Polygon', coordinates: [[[c.lng, c.lat], ...a, [c.lng, c.lat]]] } });
    }
  }
  return { type: 'FeatureCollection', features: f };
}
const pontoFC = <T extends { lng: number; lat: number }>(itens: T[], props: (i: T) => Record<string, unknown>): FeatureCollection => ({
  type: 'FeatureCollection',
  features: itens.map((i) => ({ type: 'Feature', properties: props(i), geometry: { type: 'Point', coordinates: [i.lng, i.lat] } })),
});

// ------------------------------------------------------------------ cores por tema / visão
function paleta(tema: Tema, visao: Visao) {
  const sat = visao === 'Satélite';
  const claro = tema === 'claro' && !sat;
  return {
    sat, claro,
    fundo: claro ? '#eef1f4' : '#0b0d10',
    boxes: claro ? '#d3d9df' : '#1b2026', boxesOp: sat ? 0 : 1,
    boxesBorda: claro ? '#b8c0c8' : '#2a3139', bordaOp: sat ? 0 : 0.9,
    predio: claro ? '#c2c9d1' : '#232a31',
    praca: claro ? '#e3e7eb' : '#10151a', estac: claro ? '#e6e9ed' : '#0e1216', areaOp: sat ? 0 : 1,
    rua: claro ? '#b1b9c1' : '#29313a', ruaOp: sat ? 0 : 1,
    transv: claro ? '#a7b0b9' : '#303943', corredor: claro ? '#8f99a3' : '#3b4550', avenida: claro ? '#8f99a3' : '#3b4550',
    quadra: claro ? '#8f99a3' : '#46515c', quadraOp: sat ? 0 : 0.8,
    perimetro: claro ? '#1aa3d6' : '#5fd3ff',
    portao: sat ? '#ffffff' : claro ? '#3a434c' : '#c9d1d9',
    online: claro ? '#0a8fc2' : '#5fd3ff', offline: claro ? '#8a939c' : '#6e767e', alto: '#f0883e', critico: '#e5484d', plano: claro ? '#c3c9cf' : '#3d454d',
    camBorda: claro ? '#ffffff' : '#0b0d10',
    cone: claro ? '#0a8fc2' : '#5fd3ff', coneOp: sat ? 0.1 : claro ? 0.06 : 0.07, coneBordaOp: sat ? 0.38 : claro ? 0.24 : 0.26,
    ronda: claro ? '#a88400' : '#e2c044',
  };
}

// ícones desenhados em canvas (placa vermelha e denúncia)
function iconePlaca(): ImageData {
  const c = document.createElement('canvas'); c.width = 24; c.height = 32;
  const x = c.getContext('2d')!;
  x.fillStyle = '#E30613'; x.strokeStyle = '#ffffff'; x.lineWidth = 2.5;
  x.fillRect(2, 2, 20, 28); x.strokeRect(2, 2, 20, 28);
  x.fillStyle = '#ffffff'; x.fillRect(6, 13, 8, 6); x.beginPath(); x.moveTo(14, 14); x.lineTo(18.5, 12); x.lineTo(18.5, 20); x.lineTo(14, 18); x.fill();
  return x.getImageData(0, 0, 24, 32);
}
function iconeDenuncia(): ImageData {
  const c = document.createElement('canvas'); c.width = 22; c.height = 22;
  const x = c.getContext('2d')!;
  x.translate(11, 11); x.rotate(Math.PI / 4);
  x.fillStyle = '#e2c044'; x.strokeStyle = '#0b0d10'; x.lineWidth = 2;
  x.fillRect(-6, -6, 12, 12); x.strokeRect(-6, -6, 12, 12);
  return x.getImageData(0, 0, 22, 22);
}

type Props = {
  visao: Visao;
  tema: Tema;
  /** gravidade do alerta aberto por código de câmera */
  alertas: Record<string, 'critico' | 'alto'>;
  offline: string[];
  /** pedido da fila de alertas: voar até a câmera e abrir a janela (n muda a cada clique) */
  foco: { codigo: string; n: number } | null;
  /** modo Real/Teste: estado de cada câmera do plano (as sem câmera ligada ficam "Planejada") */
  estadoBase?: (codigo: string) => Estado | undefined;
  /** modo Real/Teste: endereço do vídeo ao vivo (com a marcação da IA) da câmera ligada a este código */
  videoDe?: (codigo: string) => string | null;
};

export default function MapaTatico({ visao, tema, alertas, offline, foco, estadoBase, videoDe }: Props) {
  const caixa = useRef<HTMLDivElement>(null);
  const mapaEl = useRef<HTMLDivElement>(null);
  const mapa = useRef<MLMap | null>(null);
  const limites = useRef<[[number, number], [number, number]] | null>(null);
  const rotulos = useRef<Marker[]>([]);
  const [pronto, setPronto] = useState(false);
  const [cams, setCams] = useState<Camera[]>([]);
  const [camadas, setCamadas] = useState(CAMADAS_PADRAO);
  const [painel, setPainel] = useState(false);
  const [janelas, setJanelas] = useState<Janela[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [dica, setDica] = useState<{ x: number; y: number; texto: string } | null>(null);
  const [rumo, setRumo] = useState(0);
  const [perto, setPerto] = useState(false);
  const [erro, setErro] = useState('');
  const visaoRef = useRef(visao);
  visaoRef.current = visao;
  const camadasRef = useRef(camadas);
  camadasRef.current = camadas;
  const camsRef = useRef(cams);
  camsRef.current = cams;
  /** o operador já mexeu no mapa (deixa de reenquadrar sozinho ao redimensionar) */
  const mexeu = useRef(false);
  const arrumarRef = useRef<() => void>(() => {});

  const camPorCodigo = useMemo(() => new Map(cams.map((c) => [c.codigo, c])), [cams]);
  const estadoDe = useCallback((codigo: string): Estado => alertas[codigo] ?? estadoBase?.(codigo) ?? (offline.includes(codigo) ? 'offline' : 'online'), [alertas, offline, estadoBase]);

  // ---------------------------------------------------------------- janelas de vídeo
  const abrirJanela = useCallback((codigo: string) => {
    setJanelas((js) => {
      if (js.some((j) => j.codigo === codigo)) return js;
      // a janela solta é substituída; as fixadas ficam e a nova abre ao lado
      let ficam = js.filter((j) => j.fixada);
      if (ficam.length >= MAX_JANELAS) ficam = ficam.slice(ficam.length - MAX_JANELAS + 1);
      return [...ficam, { codigo, fixada: false }];
    });
  }, []);
  const fecharJanela = (codigo: string) => setJanelas((js) => js.filter((j) => j.codigo !== codigo));
  const fixarJanela = (codigo: string) => setJanelas((js) => js.map((j) => (j.codigo === codigo ? { ...j, fixada: !j.fixada } : j)));
  const moverJanela = (codigo: string, pos: { x: number; y: number }) => setJanelas((js) => js.map((j) => (j.codigo === codigo ? { ...j, pos } : j)));
  const abrirRef = useRef(abrirJanela);
  abrirRef.current = abrirJanela;

  // ---------------------------------------------------------------- enquadramento
  // Posição padrão: 2D e Satélite com o mesmo ângulo (pitch 0, bearing 0) e o mesmo enquadramento;
  // 3D inclinado 55° e girado -18°. A inclinação só é liberada no 3D (20° a 70°).
  const enquadrar = useCallback((v: Visao, duracao = 900) => {
    const m = mapa.current, b = limites.current;
    if (!m || !b) return;
    const tres = v === 'Tático 3D';
    const bearing = tres ? BEARING_3D : 0;
    const cam = m.cameraForBounds(b, { padding: 44, bearing });
    if (!cam?.center || cam.zoom === undefined) return;
    m.stop();
    // libera a faixa toda durante a transição e trava no fim
    m.setMinPitch(0);
    m.setMaxPitch(70);
    const travar = () => {
      if (visaoRef.current !== v) return;
      if (tres) m.setMinPitch(20);
      else { m.setPitch(0); m.setMaxPitch(0); }
    };
    // em 3D a inclinação deixa folga no alto: aproxima um pouco para a feira ocupar o quadro
    m.easeTo({ center: cam.center, zoom: cam.zoom + (tres ? 0.22 : 0), pitch: tres ? PITCH_3D : 0, bearing, duration: duracao });
    if (duracao === 0) travar(); else m.once('moveend', travar);
  }, []);

  // ---------------------------------------------------------------- criar o mapa (uma vez)
  useEffect(() => {
    let vivo = true;
    let m: MLMap | null = null;
    let quadro = 0;
    let desligarOrbita = () => {};
    (async () => {
      try {
        const ml = await import('maplibre-gl');
        ml.setWorkerUrl('/fundac/vendor/maplibre-gl-worker.mjs');
        const [feira, listaCams, placas, rondas] = await Promise.all([
          fetch(`${DADOS}/feira.geojson`).then((r) => r.json() as Promise<FeatureCollection>),
          fetch(`${DADOS}/cameras.json`).then((r) => r.json() as Promise<Camera[]>),
          fetch(`${DADOS}/placas.json`).then((r) => r.json() as Promise<Placa[]>),
          fetch(`${DADOS}/rondas.geojson`).then((r) => r.json() as Promise<FeatureCollection>),
        ]);
        if (!vivo || !mapaEl.current) return;
        // limites da feira (perímetro)
        const per = feira.features.find((f) => f.properties?.tipo === 'perimetro')!.geometry as Extract<Geometry, { type: 'Polygon' }>;
        const xs = per.coordinates[0].map((c) => c[0]), ys = per.coordinates[0].map((c) => c[1]);
        limites.current = [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];

        m = new ml.Map({
          container: mapaEl.current,
          style: { version: 8, sources: {}, layers: [{ id: 'fundo', type: 'background', paint: { 'background-color': '#0b0d10' } }] },
          bounds: limites.current, fitBoundsOptions: { padding: 44 },
          minZoom: 15, maxZoom: 20.5, maxPitch: 70,
          dragRotate: false, pitchWithRotate: false, touchPitch: false, boxZoom: false,
          attributionControl: false,
          canvasContextAttributes: { antialias: true },
        });
        mapa.current = m;
        // só em desenvolvimento: acesso ao mapa para as capturas de tela automáticas
        if (process.env.NODE_ENV === 'development') (window as unknown as { __fxMapa?: MLMap }).__fxMapa = m;
        m.addControl(new ml.AttributionControl({ compact: false }), 'bottom-right');

        m.on('load', () => {
          if (!m || !vivo) return;
          // satélite (Esri World Imagery), escondido até a visão Satélite
          m.addSource('sat', { type: 'raster', tiles: [ESRI], tileSize: 256, maxzoom: 17, attribution: 'Esri, Maxar, Earthstar Geographics' });
          m.addLayer({ id: 'sat', type: 'raster', source: 'sat', layout: { visibility: 'none' }, paint: { 'raster-opacity': 1 } });
          m.addSource('feira', { type: 'geojson', data: feira });
          const tipo = (t: string) => ['==', ['get', 'tipo'], t] as ['==', ['get', string], string];
          m.addLayer({ id: 'estac', type: 'fill', source: 'feira', filter: tipo('estacionamento'), paint: { 'fill-color': '#0e1216' } });
          m.addLayer({ id: 'estac-borda', type: 'line', source: 'feira', filter: tipo('estacionamento'), paint: { 'line-color': '#303943', 'line-width': 0.8, 'line-dasharray': [3, 2] } });
          m.addLayer({ id: 'pracas', type: 'fill', source: 'feira', filter: tipo('praca'), paint: { 'fill-color': '#10151a' } });
          m.addLayer({ id: 'ruas', type: 'line', source: 'feira', filter: tipo('rua'), paint: { 'line-color': '#29313a', 'line-width': ['case', ['get', 'larga'], 1.3, 0.6] } });
          m.addLayer({ id: 'transv', type: 'line', source: 'feira', filter: tipo('transversal'), paint: { 'line-color': '#303943', 'line-width': 0.8 } });
          m.addLayer({ id: 'corredores', type: 'line', source: 'feira', filter: tipo('corredor'), paint: { 'line-color': '#3b4550', 'line-width': 1.2 } });
          m.addLayer({ id: 'avenida', type: 'line', source: 'feira', filter: tipo('avenida'), paint: { 'line-color': '#3b4550', 'line-width': ['interpolate', ['linear'], ['zoom'], 16, 2, 19, 7] } });
          m.addLayer({ id: 'boxes', type: 'fill-extrusion', source: 'feira', filter: tipo('boxes'), paint: { 'fill-extrusion-color': '#1b2026', 'fill-extrusion-height': ['get', 'altura'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 1, 'fill-extrusion-vertical-gradient': false } });
          m.addLayer({ id: 'boxes-borda', type: 'line', source: 'feira', filter: tipo('boxes'), paint: { 'line-color': '#2a3139', 'line-width': 0.5, 'line-opacity': 0.9 } });
          m.addLayer({ id: 'predios', type: 'fill-extrusion', source: 'feira', filter: tipo('predio'), paint: { 'fill-extrusion-color': '#232a31', 'fill-extrusion-height': ['get', 'altura'], 'fill-extrusion-opacity': 1, 'fill-extrusion-vertical-gradient': false } });
          m.addLayer({ id: 'quadras', type: 'line', source: 'feira', filter: tipo('quadra'), paint: { 'line-color': '#46515c', 'line-width': 0.8, 'line-dasharray': [4, 3], 'line-opacity': 0.8 } });
          m.addLayer({ id: 'perimetro', type: 'line', source: 'feira', filter: tipo('perimetro'), paint: { 'line-color': '#5fd3ff', 'line-width': 1.1, 'line-opacity': 0.9 } });
          m.addLayer({ id: 'portoes', type: 'circle', source: 'feira', filter: tipo('portao'), paint: { 'circle-radius': 3, 'circle-color': '#c9d1d9', 'circle-stroke-width': 1, 'circle-stroke-color': '#0b0d10' } });

          // pontos quentes: alertas e ocorrências de exemplo, pesados pela gravidade
          const pesoG = { critico: 1, alto: 0.7, atencao: 0.4 } as const;
          const pc = new Map(listaCams.map((c) => [c.codigo, c]));
          const quentes = [
            ...HISTORICO_ALERTAS.map((a) => ({ c: pc.get(a.camera), p: pesoG[a.gravidade] })),
            ...OCORRENCIAS.map((o) => ({ c: pc.get(o.camera), p: 0.8 })),
          ].filter((q): q is { c: Camera; p: number } => !!q.c);
          m.addSource('calor', { type: 'geojson', data: pontoFC(quentes.map((q) => ({ ...q, lng: q.c.lng, lat: q.c.lat })), (q) => ({ peso: q.p })) });
          m.addLayer({
            id: 'calor', type: 'heatmap', source: 'calor', layout: { visibility: 'none' },
            paint: {
              'heatmap-weight': ['get', 'peso'], 'heatmap-intensity': 0.9, 'heatmap-opacity': 0.6,
              'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 16, 22, 19, 70],
              'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(0,0,0,0)', 0.25, 'rgba(226,192,68,0.18)', 0.55, 'rgba(240,136,62,0.32)', 1, 'rgba(229,72,77,0.5)'],
            },
          });
          // rondas sugeridas (Boletim › Recomendações)
          const infoRonda = new Map(RECOMENDACOES.rondas.map((r) => [r.id, r]));
          rondas.features.forEach((f) => { const r = infoRonda.get(String(f.properties?.id)); if (r) Object.assign(f.properties!, { trecho: r.trecho, quando: r.quando }); });
          m.addSource('rondas', { type: 'geojson', data: rondas });
          m.addLayer({ id: 'rondas', type: 'line', source: 'rondas', layout: { visibility: 'none', 'line-join': 'round' }, paint: { 'line-color': '#e2c044', 'line-width': 1.6, 'line-dasharray': [3, 2], 'line-opacity': 0.9 } });
          // cones de visão
          m.addSource('cones', { type: 'geojson', data: cones(listaCams) });
          m.addLayer({ id: 'cones', type: 'fill', source: 'cones', paint: { 'fill-color': '#5fd3ff', 'fill-opacity': 0.075 } });
          m.addLayer({ id: 'cones-borda', type: 'line', source: 'cones', paint: { 'line-color': '#5fd3ff', 'line-width': 0.5, 'line-opacity': 0.28 } });
          // placas e denúncias
          m.addImage('placa', iconePlaca(), { pixelRatio: 2 });
          m.addImage('denuncia', iconeDenuncia(), { pixelRatio: 2 });
          m.addSource('placas', { type: 'geojson', data: pontoFC(placas, (p) => ({ codigo: p.codigo, grande: p.grande, local: p.local })) });
          m.addLayer({ id: 'placas', type: 'symbol', source: 'placas', layout: { visibility: 'none', 'icon-image': 'placa', 'icon-size': ['case', ['get', 'grande'], 1, 0.72], 'icon-allow-overlap': true, 'icon-offset': [7, -9] } });
          m.addSource('denuncias', { type: 'geojson', data: pontoFC(DENUNCIAS, (d) => ({ id: d.id, titulo: d.titulo, local: d.local, hora: d.hora })) });
          m.addLayer({ id: 'denuncias', type: 'symbol', source: 'denuncias', layout: { visibility: 'none', 'icon-image': 'denuncia', 'icon-allow-overlap': true } });
          // câmeras
          m.addSource('cams', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
          const raio = ['interpolate', ['linear'], ['zoom'], 15.5, 2.4, 17, 3.4, 19, 5.5] as unknown as number;
          m.addLayer({ id: 'lpr', type: 'circle', source: 'cams', filter: ['==', ['get', 'lpr'], true], layout: { visibility: 'none' }, paint: { 'circle-radius': 9, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-width': 1.2, 'circle-stroke-color': '#e7e9eb' } });
          m.addLayer({ id: 'cam-pulso', type: 'circle', source: 'cams', filter: ['==', ['get', 'estado'], 'critico'], paint: { 'circle-radius': 6, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-width': 1.5, 'circle-stroke-color': '#e5484d', 'circle-stroke-opacity': 0.5 } });
          m.addLayer({ id: 'cam', type: 'circle', source: 'cams', paint: { 'circle-radius': raio, 'circle-color': '#5fd3ff', 'circle-stroke-width': 1, 'circle-stroke-color': '#0b0d10' } });
          m.addLayer({ id: 'cam-sel', type: 'circle', source: 'cams', filter: ['==', ['get', 'codigo'], ''], paint: { 'circle-radius': 10, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-width': 1.5, 'circle-stroke-color': '#ffffff' } });

          // rótulos em HTML (fonte do painel; sem servidor de fontes do mapa)
          const novo = (lnglat: [number, number], texto: string, classe: string) => {
            const el = document.createElement('div');
            el.className = `fx-mapa-rotulo ${classe}`;
            el.textContent = texto;
            return new ml.Marker({ element: el, anchor: 'center' }).setLngLat(lnglat).addTo(m!);
          };
          for (const f of feira.features) {
            const p = f.properties || {};
            const g = f.geometry;
            if (p.tipo === 'rotulo' && g.type === 'Point') rotulos.current.push(novo(g.coordinates as [number, number], p.nome, p.nivel === 2 ? 'n2' : 'n1'));
            if (p.tipo === 'portao' && g.type === 'Point') rotulos.current.push(novo(g.coordinates as [number, number], `P${p.n}`, 'portao'));
            if ((p.tipo === 'rua' || p.tipo === 'transversal') && g.type === 'LineString') {
              const [a, b] = g.coordinates as [number, number][];
              // número da rua acima do começo norte; transversal antes da ponta oeste
              const pos: [number, number] = p.tipo === 'rua' ? [a[0], a[1] + (a[1] - b[1]) * 0.025] : [a[0] - (b[0] - a[0]) * 0.02, a[1]];
              rotulos.current.push(novo(pos, p.rotulo, 'detalhe'));
            }
          }

          const prio = (mk: Marker) => { const c = mk.getElement().classList; return c.contains('portao') ? 0 : c.contains('n1') ? 1 : c.contains('n2') ? 2 : 3; };
          rotulos.current.sort((a, b) => prio(a) - prio(b));
          setCams(listaCams);
          setPronto(true);
          enquadrar(visaoRef.current, 0);
        });

        // interação: dica ao passar o mouse e clique nas câmeras
        const INTERATIVAS = ['cam', 'rondas', 'denuncias', 'placas'];
        m.on('mousemove', (e) => {
          if (!m) return;
          const f = m.queryRenderedFeatures(e.point, { layers: INTERATIVAS.filter((l) => m!.getLayer(l) && m!.getLayoutProperty(l, 'visibility') !== 'none') })[0];
          m.getCanvas().style.cursor = f && f.layer.id === 'cam' ? 'pointer' : '';
          if (!f) return setDica(null);
          const p = f.properties as Record<string, string>;
          const texto = f.layer.id === 'cam' ? `${p.codigo} · ${localCurto(p.local)}`
            : f.layer.id === 'rondas' ? `Ronda ${p.id} · ${p.trecho} · ${p.quando}`
            : f.layer.id === 'denuncias' ? `Denúncia ${p.id} · ${p.titulo} · ${p.local} · ${p.hora}`
            : `Placa ${p.codigo} · ${p.local}`;
          setDica({ x: e.point.x, y: e.point.y, texto });
        });
        m.on('mouseout', () => setDica(null));
        m.on('click', 'cam', (e) => {
          const c = e.features?.[0]?.properties?.codigo as string | undefined;
          if (c) { setSel(c); abrirRef.current(c); }
        });
        m.on('rotate', () => setRumo(m!.getBearing()));
        // enquanto o operador não mexer no mapa, ele se reenquadra quando o painel muda de tamanho (menu recolhido)
        const marcar = (e: { originalEvent?: unknown }) => { if (e.originalEvent) mexeu.current = true; };
        m.on('dragstart', marcar); m.on('zoomstart', marcar);
        m.on('resize', () => { if (!mexeu.current) enquadrar(visaoRef.current, 0); });
        desligarOrbita = orbita(m, () => visaoRef.current === 'Tático 3D', () => { mexeu.current = true; });
        // rótulos: desvia de câmeras e de outros rótulos a cada quadro em que o mapa se mexe
        let pedido = 0;
        const agendar = () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; arrumarRef.current(); }); };
        m.on('move', agendar); m.on('resize', agendar); m.on('idle', agendar);
        m.on('zoom', () => setPerto(m!.getZoom() >= 17.9));

        // pulso suave das câmeras com alerta crítico (~30 quadros/s)
        let ultimo = 0;
        const animar = (t: number) => {
          quadro = requestAnimationFrame(animar);
          if (!m || !m.getLayer('cam-pulso') || t - ultimo < 33) return;
          ultimo = t;
          const f = (t % 1600) / 1600;
          m.setPaintProperty('cam-pulso', 'circle-radius', 5 + 11 * f);
          m.setPaintProperty('cam-pulso', 'circle-stroke-opacity', 0.55 * (1 - f));
        };
        quadro = requestAnimationFrame(animar);
      } catch (e) {
        console.error(e);
        if (vivo) setErro('Não foi possível carregar o mapa tático.');
      }
    })();
    return () => {
      vivo = false;
      cancelAnimationFrame(quadro);
      desligarOrbita();
      rotulos.current.forEach((r) => r.remove());
      rotulos.current = [];
      m?.remove();
      mapa.current = null;
    };
  }, [enquadrar]);

  // ---------------------------------------------------------------- estado das câmeras (online, offline, alertas)
  useEffect(() => {
    const m = mapa.current;
    if (!pronto || !m) return;
    const fc = pontoFC(cams, (c) => ({ codigo: c.codigo, local: c.local, lpr: c.lpr, estado: estadoDe(c.codigo) }));
    (m.getSource('cams') as GeoJSONSource).setData(fc);
  }, [pronto, cams, estadoDe]);

  // ---------------------------------------------------------------- visual por tema e visão
  useEffect(() => {
    const m = mapa.current;
    if (!pronto || !m) return;
    const c = paleta(tema, visao);
    const pp = (l: string, k: string, v: unknown) => m.getLayer(l) && m.setPaintProperty(l, k as never, v as never);
    pp('fundo', 'background-color', c.fundo);
    m.setLayoutProperty('sat', 'visibility', c.sat ? 'visible' : 'none');
    pp('estac', 'fill-color', c.estac); pp('estac', 'fill-opacity', c.areaOp);
    pp('estac-borda', 'line-color', c.transv); pp('estac-borda', 'line-opacity', c.sat ? 0.7 : 1);
    pp('pracas', 'fill-color', c.praca); pp('pracas', 'fill-opacity', c.areaOp);
    pp('ruas', 'line-color', c.rua); pp('ruas', 'line-opacity', c.ruaOp);
    pp('transv', 'line-color', c.transv); pp('transv', 'line-opacity', c.ruaOp);
    pp('corredores', 'line-color', c.corredor); pp('corredores', 'line-opacity', c.sat ? 0 : 1);
    pp('avenida', 'line-color', c.avenida); pp('avenida', 'line-opacity', c.sat ? 0 : 1);
    pp('boxes', 'fill-extrusion-color', c.boxes); pp('boxes', 'fill-extrusion-opacity', c.boxesOp);
    pp('boxes-borda', 'line-color', c.boxesBorda); pp('boxes-borda', 'line-opacity', c.bordaOp);
    pp('predios', 'fill-extrusion-color', c.predio); pp('predios', 'fill-extrusion-opacity', c.boxesOp);
    pp('quadras', 'line-color', c.quadra); pp('quadras', 'line-opacity', c.quadraOp);
    pp('perimetro', 'line-color', c.perimetro);
    pp('portoes', 'circle-color', c.portao); pp('portoes', 'circle-stroke-color', c.camBorda);
    pp('cones', 'fill-color', c.cone); pp('cones', 'fill-opacity', c.coneOp);
    pp('cones-borda', 'line-color', c.cone); pp('cones-borda', 'line-opacity', c.coneBordaOp);
    pp('rondas', 'line-color', c.sat ? '#f5d76e' : c.ronda);
    pp('cam', 'circle-color', ['match', ['get', 'estado'], 'critico', c.critico, 'alto', c.alto, 'offline', c.offline, 'plano', c.plano, c.online]);
    pp('cam', 'circle-stroke-color', c.camBorda);
    pp('cam-sel', 'circle-stroke-color', c.claro ? '#15181b' : '#ffffff');
    pp('lpr', 'circle-stroke-color', c.claro ? '#15181b' : '#e7e9eb');
  }, [pronto, tema, visao]);

  // 2D e Satélite: arrastar move o mapa, sem girar nem inclinar (nem por teclado ou toque)
  useEffect(() => {
    const m = mapa.current;
    if (!pronto || !m) return;
    const tres = visao === 'Tático 3D';
    if (tres) { m.dragPan.disable(); m.keyboard.enableRotation(); m.touchZoomRotate.enableRotation(); }
    else { m.dragPan.enable({ linearity: 0.3, maxSpeed: 1400, deceleration: 2500 }); m.keyboard.disableRotation(); m.touchZoomRotate.disableRotation(); }
  }, [pronto, visao]);

  // troca de visão: transição suave de inclinação e giro
  const primeira = useRef(true);
  useEffect(() => {
    if (!pronto) return;
    if (primeira.current) { primeira.current = false; return; }
    enquadrar(visao);
  }, [pronto, visao, enquadrar]);

  // ---------------------------------------------------------------- camadas liga/desliga
  useEffect(() => {
    const m = mapa.current;
    if (!pronto || !m) return;
    for (const c of CAMADAS) for (const l of LAYERS[c.id]) if (m.getLayer(l)) m.setLayoutProperty(l, 'visibility', camadas[c.id] ? 'visible' : 'none');
  }, [pronto, camadas]);

  // ---------------------------------------------------------------- rótulos sem sobreposição
  // Cada rótulo procura, em ordem, uma posição livre de câmeras e de rótulos já colocados;
  // rótulos de detalhe que não acham lugar somem até haver espaço.
  arrumarRef.current = () => {
    const m = mapa.current;
    if (!m || !rotulos.current.length) return;
    const pts = camadasRef.current.cameras ? camsRef.current.map((c) => m.project([c.lng, c.lat])) : [];
    const ocupados: { x: number; y: number; w: number; h: number }[] = [];
    const R = 5; // raio da câmera + folga
    const bate = (a: { x: number; y: number; w: number; h: number }) => {
      let n = 0;
      for (const p of pts) if (p.x > a.x - R && p.x < a.x + a.w + R && p.y > a.y - R && p.y < a.y + a.h + R) n++;
      for (const o of ocupados) if (a.x < o.x + o.w && a.x + a.w > o.x && a.y < o.y + o.h && a.y + a.h > o.y) n += 3;
      return n;
    };
    for (const mk of rotulos.current) {
      const el = mk.getElement();
      if (el.offsetParent === null) continue; // escondido (rótulos desligados ou detalhe longe)
      const w = el.offsetWidth, h = el.offsetHeight;
      const p = m.project(mk.getLngLat());
      const portao = el.classList.contains('portao');
      const lado = w / 2 + 9;
      const cands: [number, number][] = portao
        ? [[0, -11], [0, 11], [lado, 0], [-lado, 0]]
        : [[0, 0], [0, -12], [0, 12], [0, -22], [0, 22], [lado, 0], [-lado, 0]];
      let melhor = cands[0], menor = Infinity;
      for (const c of cands) {
        const n = bate({ x: p.x + c[0] - w / 2, y: p.y + c[1] - h / 2, w, h });
        if (n < menor) { menor = n; melhor = c; }
        if (n === 0) break;
      }
      const some = menor > 0 && (el.classList.contains('detalhe') || el.classList.contains('n2'));
      el.style.visibility = some ? 'hidden' : '';
      const atual = mk.getOffset();
      if (atual.x !== melhor[0] || atual.y !== melhor[1]) mk.setOffset(melhor);
      if (!some) ocupados.push({ x: p.x + melhor[0] - w / 2, y: p.y + melhor[1] - h / 2, w, h });
    }
  };
  useEffect(() => { if (pronto) arrumarRef.current(); }, [pronto, cams, camadas, perto]);

  // câmera selecionada
  useEffect(() => {
    const m = mapa.current;
    if (!pronto || !m) return;
    m.setFilter('cam-sel', ['==', ['get', 'codigo'], sel ?? '']);
  }, [pronto, sel]);

  // ---------------------------------------------------------------- clique na fila de alertas
  useEffect(() => {
    const m = mapa.current;
    if (!pronto || !m || !foco) return;
    const c = camPorCodigo.get(foco.codigo);
    if (!c) return;
    setSel(c.codigo);
    abrirJanela(c.codigo);
    m.flyTo({ center: [c.lng, c.lat], zoom: Math.max(m.getZoom(), 18.6), pitch: m.getPitch(), bearing: m.getBearing(), duration: 1500, essential: true });
  }, [pronto, foco, camPorCodigo, abrirJanela]);

  // ---------------------------------------------------------------- render
  const tres = visao === 'Tático 3D';
  return (
    <div ref={caixa} className={`fx-mapa-tatico${camadas.rotulos ? '' : ' sem-rotulos'}${perto ? ' perto' : ''}${visao === 'Satélite' ? ' satelite' : ''}`}>
      <div ref={mapaEl} className="fx-mapa-gl" aria-label="Mapa tático da feira" role="region" />
      {erro && <div className="msg">{erro}</div>}

      {/* camadas */}
      <div className="fx-mapa-camadas">
        <button type="button" className="cab" onClick={() => setPainel((v) => !v)} aria-expanded={painel}>
          <IcCamadas tamanho={15} /> Camadas
          <IcSeta tamanho={13} style={{ marginLeft: 'auto', transform: painel ? 'rotate(180deg)' : 'none' }} />
        </button>
        {painel && (
          <ul>
            {CAMADAS.map((c) => (
              <li key={c.id}>
                <label>
                  <input type="checkbox" checked={camadas[c.id]} onChange={() => setCamadas((s) => ({ ...s, [c.id]: !s[c.id] }))} />
                  <span>{c.nome}</span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* controles */}
      <div className="fx-mapa-ctrl" role="group" aria-label="Controles do mapa">
        <button type="button" onClick={() => mapa.current?.zoomIn()} aria-label="Aproximar" data-dica="Aproximar"><IcMais tamanho={15} /></button>
        <button type="button" onClick={() => mapa.current?.zoomOut()} aria-label="Afastar" data-dica="Afastar"><IcMenos tamanho={15} /></button>
        <button type="button" onClick={() => { mexeu.current = false; enquadrar(visao); }} aria-label="Voltar à posição padrão" data-dica="Voltar à posição padrão"><IcCentralizar tamanho={15} /></button>
        {tres && (
          <>
            <button type="button" className="sep" onClick={() => mapa.current?.easeTo({ bearing: rumo - 30, duration: 500 })} aria-label="Girar para a esquerda" data-dica="Girar para a esquerda"><IcGirarEsq tamanho={15} /></button>
            <button type="button" onClick={() => mapa.current?.easeTo({ bearing: rumo + 30, duration: 500 })} aria-label="Girar para a direita" data-dica="Girar para a direita"><IcGirarDir tamanho={15} /></button>
            <button type="button" onClick={() => mapa.current?.easeTo({ bearing: 0, duration: 500 })} aria-label="Apontar para o norte" data-dica="Apontar para o norte">
              <IcBussola tamanho={15} style={{ transform: `rotate(${-rumo}deg)` }} />
            </button>
          </>
        )}
      </div>

      {/* janelas de vídeo */}
      {janelas.map((j, i) => {
        const c = camPorCodigo.get(j.codigo);
        if (!c) return null;
        const col = i % 2, lin = Math.floor(i / 2);
        const pos = j.pos ? { left: j.pos.x, top: j.pos.y } : { right: 14 + col * (JW + 10), bottom: 34 + lin * (JH + 10) };
        return (
          <JanelaVideo
            key={j.codigo}
            cam={c}
            estado={estadoDe(c.codigo)}
            video={videoDe?.(c.codigo) ?? null}
            fixada={j.fixada}
            estilo={pos}
            caixa={caixa}
            aoFixar={() => fixarJanela(j.codigo)}
            aoFechar={() => fecharJanela(j.codigo)}
            aoMover={(p) => moverJanela(j.codigo, p)}
            aoFocar={() => setSel(j.codigo)}
          />
        );
      })}

      {dica && <div className="fx-mapa-dica" style={{ left: dica.x + 12, top: dica.y + 12 }}>{dica.texto}</div>}
    </div>
  );
}

// ------------------------------------------------------------------ janela de vídeo flutuante
const NOME_ESTADO: Record<Estado, string> = { online: 'Online', offline: 'Offline', alto: 'Alerta alto', critico: 'Alerta crítico', plano: 'Planejada' };
const TOM_ESTADO: Record<Estado, 'ok' | 'off' | 'alto' | 'critico'> = { online: 'ok', offline: 'off', alto: 'alto', critico: 'critico', plano: 'off' };

function JanelaVideo({ cam, estado, fixada, estilo, caixa, aoFixar, aoFechar, aoMover, aoFocar, video }: {
  cam: Camera; estado: Estado; video?: string | null; fixada: boolean; estilo: React.CSSProperties; caixa: React.RefObject<HTMLDivElement | null>;
  aoFixar: () => void; aoFechar: () => void; aoMover: (p: { x: number; y: number }) => void; aoFocar: () => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const arrasto = useRef<{ dx: number; dy: number } | null>(null);
  const iniciar = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button') || !el.current) return;
    const r = el.current.getBoundingClientRect();
    arrasto.current = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const mover = (e: React.PointerEvent) => {
    if (!arrasto.current || !caixa.current || !el.current) return;
    const c = caixa.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(c.width - el.current.offsetWidth, e.clientX - c.left - arrasto.current.dx));
    const y = Math.max(0, Math.min(c.height - el.current.offsetHeight, e.clientY - c.top - arrasto.current.dy));
    aoMover({ x, y });
  };
  const soltar = () => { arrasto.current = null; };
  const telaCheia = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else el.current?.requestFullscreen?.();
  };
  return (
    <div ref={el} className={`fx-janela${fixada ? ' fixada' : ''}`} style={{ width: JW, ...estilo }} onPointerDown={aoFocar} role="dialog" aria-label={`Câmera ${cam.codigo}`}>
      <div className="cab" onPointerDown={iniciar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}>
        <div className="id">
          <span className="cod">{cam.codigo}</span>
          <span className="local">{localCurto(cam.local)}</span>
        </div>
        <Status tom={TOM_ESTADO[estado]}>{NOME_ESTADO[estado]}</Status>
        <div className="botoes">
          <button type="button" className={fixada ? 'ativo' : ''} onClick={aoFixar} aria-pressed={fixada} aria-label={fixada ? 'Soltar janela' : 'Fixar janela'} title={fixada ? 'Soltar' : 'Fixar'}><IcFixar tamanho={14} /></button>
          <button type="button" onClick={telaCheia} aria-label="Tela cheia" title="Tela cheia"><IcTelaCheia tamanho={14} /></button>
          <button type="button" onClick={aoFechar} aria-label="Fechar" title="Fechar"><IcFechar tamanho={14} /></button>
        </div>
      </div>
      {video ? (
        // eslint-disable-next-line @next/next/no-img-element -- vídeo MJPEG com a marcação da IA
        <img className="video" src={video} alt={`Vídeo ao vivo da câmera ${cam.codigo} com a marcação da IA`} style={{ objectFit: 'cover', width: '100%' }} />
      ) : (
        <div className="video">{estado === 'plano' ? (cam.posicao === 'gps' ? 'Planejada · posição aproximada (GPS da vistoria)' : 'Planejada · ainda sem câmera ligada') : 'Aguardando integração'}</div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ órbita do Tático 3D
// Botão esquerdo: gira (horizontal) e inclina (vertical) em volta do centro, como um objeto 3D.
// Botão direito ou Shift + esquerdo: move o mapa. Ao soltar, o movimento continua com leve inércia.
function orbita(m: MLMap, ativo: () => boolean, aoMexer: () => void) {
  const el = m.getCanvasContainer();
  type Arrasto = { modo: 'orbita' | 'mover'; id: number; x: number; y: number; t: number; vx: number; vy: number };
  let a: Arrasto | null = null;
  let inercia = 0;
  const GIRO = 0.25, INCL = 0.2; // graus por pixel
  const aplicar = (modo: Arrasto['modo'], dx: number, dy: number) => {
    if (modo === 'orbita') {
      const pitch = Math.max(20, Math.min(70, m.getPitch() - dy * INCL));
      m.jumpTo({ bearing: m.getBearing() + dx * GIRO, pitch });
    } else {
      m.panBy([-dx, -dy], { duration: 0 });
    }
  };
  const parar = () => { if (inercia) cancelAnimationFrame(inercia); inercia = 0; };
  const baixo = (e: PointerEvent) => {
    if (!ativo() || a) return;
    const modo = e.button === 2 || (e.button === 0 && e.shiftKey) ? 'mover' : e.button === 0 ? 'orbita' : null;
    if (!modo) return;
    parar();
    m.stop();
    a = { modo, id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), vx: 0, vy: 0 };
  };
  const mover = (e: PointerEvent) => {
    if (!a || e.pointerId !== a.id) return;
    const dx = e.clientX - a.x, dy = e.clientY - a.y;
    if (!dx && !dy) return;
    if (!el.hasPointerCapture(e.pointerId) && Math.hypot(e.clientX - a.x, e.clientY - a.y) > 0) el.setPointerCapture(e.pointerId);
    const t = performance.now(), dt = Math.max(1, t - a.t);
    // velocidade suavizada (px/ms) para a inércia, sem tremor
    a.vx = a.vx * 0.6 + (dx / dt) * 0.4;
    a.vy = a.vy * 0.6 + (dy / dt) * 0.4;
    a.x = e.clientX; a.y = e.clientY; a.t = t;
    aoMexer();
    aplicar(a.modo, dx, dy);
  };
  const soltar = (e: PointerEvent) => {
    if (!a || e.pointerId !== a.id) return;
    const { modo } = a;
    let vx = a.vx, vy = a.vy;
    const parado = performance.now() - a.t > 80;
    a = null;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    if (parado || Math.hypot(vx, vy) < 0.05) return;
    let ultimo = performance.now();
    const passo = (t: number) => {
      const dt = Math.min(32, t - ultimo); ultimo = t;
      const f = Math.pow(0.9, dt / 16); // desacelera ~10% a cada 16 ms
      vx *= f; vy *= f;
      if (Math.hypot(vx, vy) < 0.01) { inercia = 0; return; }
      aplicar(modo, vx * dt, vy * dt);
      inercia = requestAnimationFrame(passo);
    };
    inercia = requestAnimationFrame(passo);
  };
  const menu = (e: MouseEvent) => { if (ativo()) e.preventDefault(); };
  const roda = () => parar();
  el.addEventListener('pointerdown', baixo);
  el.addEventListener('pointermove', mover);
  el.addEventListener('pointerup', soltar);
  el.addEventListener('pointercancel', soltar);
  el.addEventListener('contextmenu', menu);
  el.addEventListener('wheel', roda, { passive: true });
  return () => {
    parar();
    el.removeEventListener('pointerdown', baixo);
    el.removeEventListener('pointermove', mover);
    el.removeEventListener('pointerup', soltar);
    el.removeEventListener('pointercancel', soltar);
    el.removeEventListener('contextmenu', menu);
    el.removeEventListener('wheel', roda);
  };
}
