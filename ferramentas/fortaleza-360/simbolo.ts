/*
 * Abertura simbólica do Fortaleza 360 (sem prédio, carro ou pessoa).
 * Estrela do logotipo em 3D no centro, círculo de 360° em anéis de precisão,
 * seis ícones de linha fina em volta. Ciclo de 12 s que fecha sem pulo:
 *   0–3 s   anéis se desenham e fecham; pulso de luz
 *   3–7 s   varredura; câmera, placa, pessoa e chama acendem (laranja na detecção)
 *           e um sinal vai de cada um até o centro
 *   7–10 s  o centro responde: luz até o celular e depois até o escudo
 *   10–12 s tudo aceso; cúpula quase transparente; volta ao estado inicial
 * Sem texto. Gera quadros com window.quadro(t, formato, w, h) (ver render.mjs).
 */
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

type Vista = { az: number; el: number; dist: number; fov?: number; alvoY?: number; dx?: number; dy?: number };
const W = window as unknown as { pronto: boolean; quadro: (t: number, formato: string, w: number, h: number) => string; vista?: Vista };
const T = 12;
const CIANO = new THREE.Color(0x5fd3ff);
const BRANCO = new THREE.Color(0xffffff);
const LARANJA = new THREE.Color(0xf5b544);
const TAU = Math.PI * 2;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const rampa = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const suave = (x: number) => x * x * (3 - 2 * x);
const saida = (x: number) => 1 - Math.pow(1 - x, 3);
// ponto no plano do círculo: ângulo cresce no sentido da varredura
const noAnel = (r: number, a: number, y = 0) => new THREE.Vector3(r * Math.cos(a), y, -r * Math.sin(a));

const canvas = document.getElementById("c") as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const cena = new THREE.Scene();
cena.background = new THREE.Color(0x000000);
cena.fog = new THREE.FogExp2(0x03060a, 0.045);
const pm = new THREE.PMREMGenerator(renderer);
cena.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
cena.environmentIntensity = 0.18;

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);

cena.add(new THREE.AmbientLight(0x6a8aa8, 0.25));
const luzTopo = new THREE.DirectionalLight(0xbfe9ff, 0.45);
luzTopo.position.set(-4, 8, 6);
cena.add(luzTopo);
const luzCentro = new THREE.PointLight(0x9fdcff, 1.2, 5, 2);
luzCentro.position.set(0.6, 1.6, 1.6);
cena.add(luzCentro);

/* ---------- materiais auxiliares ---------- */
const basico = (cor: THREE.Color, op = 1) => new THREE.MeshBasicMaterial({ color: cor.clone(), transparent: true, opacity: op, depthWrite: false, fog: true });
function tubo(pts: THREE.Vector3[], r: number, fechado = false, seg?: number) {
  const curva = new THREE.CatmullRomCurve3(pts, fechado, "catmullrom", 0);
  return new THREE.TubeGeometry(curva, seg ?? Math.max(8, pts.length * 4), r, 6, fechado);
}
function linhaReta(a: THREE.Vector3, b: THREE.Vector3, r: number) {
  return new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 24, r, 6, false);
}
function circulo(r: number, n = 256, y = 0) {
  const p: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) p.push(noAnel(r, (i / n) * TAU, y));
  return p;
}

/* ---------- chão: grade discreta que some no escuro ---------- */
const CHAO = -0.75;
const grade = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uBrilho: { value: 0 } },
    vertexShader: `varying vec3 vP; void main(){ vec4 w = modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vP; uniform float uBrilho;
      float linha(vec2 p, float passo){ vec2 g = abs(fract(p/passo-0.5)-0.5)/fwidth(p/passo); return 1.-min(min(g.x,g.y),1.); }
      void main(){
        float d = length(vP.xz);
        float g = linha(vP.xz, 0.6)*0.55 + linha(vP.xz, 3.0)*0.45;
        float fade = exp(-d*0.16);
        float halo = exp(-pow(d-3.0,2.)*0.6)*0.10 + exp(-d*d*0.25)*0.06;
        float a = g*0.11*fade + halo*(0.12+uBrilho*0.5);
        gl_FragColor = vec4(vec3(0.37,0.83,1.0), a);
      }`,
  }),
);
grade.position.y = CHAO;
cena.add(grade);

/* ---------- partículas finas ---------- */
const NP = 520;
const pBase = new Float32Array(NP * 3);
const pFase = new Float32Array(NP);
{
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < NP; i++) {
    const r = 1.5 + rnd() * 9;
    const a = rnd() * TAU;
    pBase[i * 3] = r * Math.cos(a);
    pBase[i * 3 + 1] = CHAO + rnd() * 5;
    pBase[i * 3 + 2] = r * Math.sin(a);
    pFase[i] = rnd() * TAU;
  }
}
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute("position", new THREE.BufferAttribute(pBase.slice(), 3));
const particulas = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0xbfeaff, size: 0.028, transparent: true, opacity: 0.45, depthWrite: false, sizeAttenuation: true }));
cena.add(particulas);

/* ---------- estrela do logotipo (desenho exato) ---------- */
const ESTRELA = [
  [24.65, 21.89], [27.99, 17.03], [32.0, 9.0], [36.01, 17.03], [39.35, 21.89], [45.0, 23.56], [53.87, 24.89], [47.48, 31.19], [43.89, 35.86], [44.05, 41.75],
  [45.52, 50.61], [37.55, 46.47], [32.0, 44.5], [26.45, 46.47], [18.48, 50.61], [19.95, 41.75], [20.11, 35.86], [16.52, 31.19], [10.13, 24.89], [19.0, 23.56],
];
const ESC = 0.04; // 44 unidades do logotipo ≈ 1,76 m
const ALT = 0.95; // altura do centro da estrela
const estrela = new THREE.Group();
estrela.position.y = ALT;
cena.add(estrela);
const forma = new THREE.Shape(ESTRELA.map(([x, y]) => new THREE.Vector2((x - 32) * ESC, -(y - 32) * ESC)));
const PROF = 0.16;
const corpoGeo = new THREE.ExtrudeGeometry(forma, { depth: PROF, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2 });
corpoGeo.translate(0, 0, -PROF / 2);
const corpo = new THREE.Mesh(corpoGeo, [
  new THREE.MeshPhysicalMaterial({ color: 0x0d1319, metalness: 0.92, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, transmission: 0.0, envMapIntensity: 0.9 }),
  // laterais e chanfro escuros (sem reflexo chapado)
  new THREE.MeshStandardMaterial({ color: 0x05080b, metalness: 0.6, roughness: 0.6, envMapIntensity: 0.2 }),
]);
estrela.add(corpo);
const contorno = (z: number) => ESTRELA.map(([x, y]) => new THREE.Vector3((x - 32) * ESC * 1.02, -(y - 32) * ESC * 1.02, z));
const bordaMat = basico(CIANO, 0.9);
const bordaFrente = new THREE.Mesh(tubo(contorno(PROF / 2 + 0.03), 0.011, true, 400), bordaMat);
const bordaTras = new THREE.Mesh(tubo(contorno(-PROF / 2 - 0.03), 0.008, true, 400), basico(CIANO, 0.35));
estrela.add(bordaFrente, bordaTras);
const ponto = new THREE.Mesh(new THREE.SphereGeometry(0.062, 24, 16), basico(CIANO, 1));
ponto.position.z = PROF / 2 + 0.04;
estrela.add(ponto);
// vidro fino na frente
const vidro = new THREE.Mesh(new THREE.ShapeGeometry(forma), new THREE.MeshPhysicalMaterial({ color: 0x9fdfff, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.035, depthWrite: false }));
vidro.position.z = PROF / 2 + 0.028;
estrela.add(vidro);

/* ---------- círculo de 360°: anéis de precisão ---------- */
type Anel = { obj: THREE.Object3D; mats: THREE.MeshBasicMaterial[]; geos: THREE.BufferGeometry[]; de: number; ate: number; oy: number; giro: number; total: number[] };
const aneis: Anel[] = [];
const grupoAneis = new THREE.Group();
cena.add(grupoAneis);

function anelContinuo(r: number, esp: number, op: number, de: number, ate: number, oy: number, giro: number) {
  const g = new THREE.Group();
  const geo = tubo(circulo(r, 360), esp, true, 720);
  const m = basico(CIANO, op);
  g.add(new THREE.Mesh(geo, m));
  // cópia apagada (o anel "já existe" bem fraco)
  g.add(new THREE.Mesh(geo, basico(CIANO, 0.06)));
  grupoAneis.add(g);
  aneis.push({ obj: g, mats: [m], geos: [geo], de, ate, oy, giro, total: [geo.index!.count] });
}
// marcações de graus: a cada 5°, maiores a cada 30°
function anelGraus(r: number, de: number, ate: number, oy: number, giro: number) {
  const g = new THREE.Group();
  const pos: number[] = [];
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    const L = i % 6 === 0 ? 0.2 : 0.08;
    const p1 = noAnel(r, a), p2 = noAnel(r + L, a);
    pos.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.LineBasicMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.7, depthWrite: false }) as unknown as THREE.MeshBasicMaterial;
  g.add(new THREE.LineSegments(geo, m));
  grupoAneis.add(g);
  aneis.push({ obj: g, mats: [m], geos: [geo], de, ate, oy, giro, total: [144] });
}
// segmentos com intervalos (12 arcos)
function anelSegmentos(r: number, n: number, frac: number, esp: number, de: number, ate: number, oy: number, giro: number) {
  const g = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const m = basico(CIANO, 0.55);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU;
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 24; k++) pts.push(noAnel(r, a0 + (k / 24) * (TAU / n) * frac));
    const geo = tubo(pts, esp, false, 48);
    geos.push(geo);
    g.add(new THREE.Mesh(geo, m));
  }
  grupoAneis.add(g);
  aneis.push({ obj: g, mats: [m], geos, de, ate, oy, giro, total: geos.map((x) => x.index!.count) });
}
// pontos de luz
const pontosLuz: THREE.Mesh[] = [];
function anelPontos(r: number, n: number, de: number, ate: number, oy: number, giro: number) {
  const g = new THREE.Group();
  const m = basico(BRANCO, 1);
  for (let i = 0; i < n; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), m);
    s.position.copy(noAnel(r, (i / n) * TAU));
    g.add(s);
    pontosLuz.push(s);
  }
  const geo = tubo(circulo(r, 360), 0.004, true, 720);
  const ml = basico(CIANO, 0.35);
  g.add(new THREE.Mesh(geo, ml));
  grupoAneis.add(g);
  aneis.push({ obj: g, mats: [m, ml], geos: [geo], de, ate, oy, giro, total: [geo.index!.count] });
}

const R = 2.7;
anelContinuo(R, 0.011, 0.8, 0.0, 2.4, -0.25, TAU / 72); // principal (gira 5° por ciclo)
anelGraus(R + 0.06, 0.25, 2.7, 0.18, -TAU / 12); // graus (gira 30° por ciclo, sentido oposto)
anelSegmentos(R + 0.42, 12, 0.72, 0.01, 0.4, 2.8, 0.3, TAU / 12);
anelPontos(R - 0.32, 8, 0.15, 2.6, -0.3, -TAU / 8);
anelContinuo(R + 0.62, 0.004, 0.4, 0.5, 2.95, 0.12, 0);
anelSegmentos(R - 0.55, 36, 0.35, 0.006, 0.6, 2.95, -0.15, TAU / 36);

// pulso de fechamento
const pulso = new THREE.Mesh(tubo(circulo(1, 180), 0.012, true, 360), basico(CIANO, 0));
cena.add(pulso);

/* ---------- varredura (radar) ---------- */
const LARG = THREE.MathUtils.degToRad(55);
const varredura = new THREE.Mesh(
  new THREE.CircleGeometry(R + 0.4, 64, -LARG, LARG).rotateX(-Math.PI / 2),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uOp: { value: 0 }, uLarg: { value: LARG } },
    vertexShader: `varying vec3 vL; void main(){ vL=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 vL; uniform float uOp; uniform float uLarg;
      void main(){ float a = atan(-vL.z, vL.x); float k = clamp(1.+a/uLarg,0.,1.); float r = length(vL.xz);
        float al = pow(k,3.)*0.38 + smoothstep(0.985,1.,k)*0.6; al *= smoothstep(0.3,1.2,r);
        gl_FragColor = vec4(0.37,0.83,1.0, al*uOp); }`,
  }),
);
varredura.position.y = 0.005;
cena.add(varredura);

/* ---------- ícones de linha fina ---------- */
type Traco = [number, number][];
const arco = (cx: number, cy: number, r: number, a0: number, a1: number, n = 24): Traco => Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos(a0 + ((a1 - a0) * i) / n), cy + r * Math.sin(a0 + ((a1 - a0) * i) / n)]);
function retArred(x0: number, y0: number, x1: number, y1: number, r: number): Traco {
  return [
    ...arco(x1 - r, y1 - r, r, 0, Math.PI / 2, 6),
    ...arco(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, 6),
    ...arco(x0 + r, y0 + r, r, Math.PI, 1.5 * Math.PI, 6),
    ...arco(x1 - r, y0 + r, r, 1.5 * Math.PI, 2 * Math.PI, 6),
  ];
}
const fecha = (t: Traco): Traco => [...t, t[0]];
const cantos = (x0: number, y0: number, x1: number, y1: number, l: number): Traco[] => [
  [[x0, y0 + l], [x0, y0], [x0 + l, y0]],
  [[x1 - l, y0], [x1, y0], [x1, y0 + l]],
  [[x1, y1 - l], [x1, y1], [x1 - l, y1]],
  [[x0 + l, y1], [x0, y1], [x0, y1 - l]],
];
const ICONES: Record<string, Traco[]> = {
  camera: [
    fecha([[-0.2, 0.08], [0.12, 0.08], [0.2, 0.02], [0.2, -0.06], [-0.2, -0.06]]),
    fecha([[0.2, 0.0], [0.27, 0.035], [0.27, -0.06], [0.2, -0.04]]),
    [[-0.12, -0.06], [-0.12, -0.16], [-0.24, -0.16]],
    [[-0.24, -0.22], [-0.24, -0.1]],
    fecha(arco(0.13, 0.01, 0.022, 0, TAU, 12)),
  ],
  placa: [fecha(retArred(-0.25, -0.13, 0.25, 0.13, 0.04)), [[-0.17, 0.0], [-0.07, 0.0]], [[-0.02, 0.0], [0.17, 0.0]], [[-0.17, -0.065], [0.17, -0.065]], [[-0.17, 0.065], [0.05, 0.065]]],
  pessoa: [fecha(arco(0, 0.1, 0.065, 0, TAU, 20)), arco(0, -0.15, 0.15, 0.15, Math.PI - 0.15, 20), ...cantos(-0.24, -0.24, 0.24, 0.24, 0.07)],
  chama: [
    [[0, -0.22], [-0.12, -0.17], [-0.17, -0.05], [-0.12, 0.08], [-0.05, 0.13], [-0.04, 0.24], [0.06, 0.15], [0.14, 0.04], [0.16, -0.08], [0.11, -0.18], [0, -0.22]],
    [[0, -0.2], [-0.06, -0.15], [-0.07, -0.07], [-0.02, 0.0], [0.03, 0.06], [0.06, -0.05], [0.05, -0.14], [0, -0.2]],
  ],
  celular: [fecha(retArred(-0.13, -0.24, 0.13, 0.24, 0.04)), [[-0.035, 0.19], [0.035, 0.19]], fecha(arco(0.13, 0.22, 0.05, 0, TAU, 16)), [[-0.07, 0.04], [0.07, 0.04]], [[-0.07, -0.02], [0.04, -0.02]], [[-0.07, -0.08], [0.06, -0.08]]],
  escudo: [
    [[0, 0.25], [0.2, 0.18], [0.2, 0.0], [0.15, -0.13], [0, -0.25], [-0.15, -0.13], [-0.2, 0.0], [-0.2, 0.18], [0, 0.25]],
    [[0, 0.17], [0.13, 0.125], [0.13, 0.0], [0.095, -0.085], [0, -0.165], [-0.095, -0.085], [-0.13, 0.0], [-0.13, 0.125], [0, 0.17]],
  ],
};

type Icone = { g: THREE.Group; face: THREE.Group; tracos: THREE.MeshBasicMaterial; aro: THREE.MeshBasicMaterial; placa: THREE.MeshPhysicalMaterial; haste: THREE.MeshBasicMaterial; pos: THREE.Vector3; ang: number };
const RI = R + 0.95;
const YI = 0.65;
const ORDEM = ["camera", "placa", "pessoa", "chama", "celular", "escudo"];
const ANG0 = THREE.MathUtils.degToRad(125);
const icones: Record<string, Icone> = {};
ORDEM.forEach((nome, i) => {
  const ang = ANG0 + (i * TAU) / 6;
  const pos = noAnel(RI, ang, YI);
  const g = new THREE.Group();
  g.position.copy(pos);
  const face = new THREE.Group();
  g.add(face);
  const tr = basico(BRANCO, 0.55);
  ICONES[nome].forEach((t) => {
    const pts = t.map(([x, y]) => new THREE.Vector3(x * 1.3, y * 1.3, 0.03));
    // traço reto entre pontos (desenho técnico, sem arredondar)
    const path = new THREE.CurvePath<THREE.Vector3>();
    for (let k = 0; k < pts.length - 1; k++) path.add(new THREE.LineCurve3(pts[k], pts[k + 1]));
    face.add(new THREE.Mesh(new THREE.TubeGeometry(path as unknown as THREE.Curve<THREE.Vector3>, Math.max(8, pts.length * 3), 0.0105, 5, false), tr));
  });
  const placaMat = new THREE.MeshBasicMaterial({ color: 0x070b10, transparent: true, opacity: 0.9, fog: true }) as unknown as THREE.MeshPhysicalMaterial;
  const disco = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.035, 64).rotateX(Math.PI / 2), placaMat);
  disco.position.z = -0.02;
  face.add(disco);
  const aro = basico(CIANO, 0.35);
  face.add(new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.008, 6, 96), aro));
  // haste até o plano do círculo
  const haste = basico(CIANO, 0.22);
  g.add(new THREE.Mesh(linhaReta(new THREE.Vector3(0, -0.5, 0), new THREE.Vector3(0, -YI, 0), 0.004), haste));
  const base = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.065, 32).rotateX(-Math.PI / 2), haste);
  base.position.y = -YI + 0.002;
  g.add(base);
  cena.add(g);
  icones[nome] = { g, face, tracos: tr, aro, placa: placaMat, haste, pos, ang };
});

/* ---------- sinais (linhas de luz até o centro e de volta) ---------- */
const CENTRO = new THREE.Vector3(0, ALT, 0);
type Sinal = { linha: THREE.MeshBasicMaterial; luz: THREE.Mesh; brilho: THREE.Sprite; de: THREE.Vector3; ate: THREE.Vector3 };
const texBrilho = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d")!;
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.25, "rgba(150,225,255,0.55)");
  gr.addColorStop(1, "rgba(95,211,255,0)");
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
function sinal(de: THREE.Vector3, ate: THREE.Vector3): Sinal {
  const linha = basico(CIANO, 0);
  cena.add(new THREE.Mesh(linhaReta(de, ate, 0.0055), linha));
  const luz = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), basico(BRANCO, 0));
  const brilho = new THREE.Sprite(new THREE.SpriteMaterial({ map: texBrilho, color: CIANO, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  brilho.scale.setScalar(0.45);
  cena.add(luz, brilho);
  return { linha, luz, brilho, de, ate };
}
const sinais: Record<string, Sinal> = {};
for (const n of ORDEM) {
  const p = icones[n].pos.clone().add(new THREE.Vector3(0, 0, 0));
  sinais[n] = n === "celular" || n === "escudo" ? sinal(CENTRO, p) : sinal(p, CENTRO);
}

/* ---------- cúpula ---------- */
const cupula = new THREE.Mesh(
  new THREE.SphereGeometry(RI + 0.55, 96, 48, 0, TAU, 0, Math.PI / 2),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uOp: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vL; void main(){ vL=position; vec4 mv=modelViewMatrix*vec4(position,1.); vV=-mv.xyz; vN=normalMatrix*normal; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vN; varying vec3 vV; varying vec3 vL; uniform float uOp;
      void main(){ float f = pow(1.-abs(dot(normalize(vN),normalize(vV))),2.5);
        float lat = asin(clamp(vL.y/length(vL),0.,1.)); float lon = atan(vL.z,vL.x);
        float gl = smoothstep(0.985,1.,abs(cos(lat*6.)))*0.3 + smoothstep(0.993,1.,abs(cos(lon*12.)))*0.22;
        float a = (f*0.55 + gl*0.5 + 0.02)*uOp;
        gl_FragColor = vec4(0.37,0.83,1.0,a); }`,
  }),
);
cupula.scale.y = 0.62;
cupula.position.y = CHAO + 0.02;
cena.add(cupula);

/* ---------- pós-processamento ---------- */
let composer: EffectComposer | null = null;
let bloom: UnrealBloomPass;
function prepara(w: number, h: number) {
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  composer = new EffectComposer(renderer);
  composer.setSize(w, h);
  composer.addPass(new RenderPass(cena, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.32, 0.4, 0.42);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
}

/* ---------- linha do tempo ---------- */
// varredura: começa um pouco antes da câmera e dá a volta inteira entre 3 s e 7 s
const V0 = 3.0, V1 = 7.0, VA = ANG0 - THREE.MathUtils.degToRad(22);
const angVarredura = (t: number) => VA + ((t - V0) / (V1 - V0)) * TAU;
const tDeteccao = (ang: number) => V0 + (((ang - VA + TAU) % TAU) / TAU) * (V1 - V0);
const FIM0 = 11.25; // a partir daqui tudo volta ao estado inicial
const apagaFim = (t: number) => 1 - suave(rampa(t, FIM0, 11.95));

function atualiza(t: number) {
  const ciclo = t / T;
  // câmera: gira devagar em volta, aproxima e muda o ângulo (volta ao início em 12 s)
  const az = THREE.MathUtils.degToRad(-10 + 18 * Math.sin(ciclo * TAU));
  const el = THREE.MathUtils.degToRad(35 + 5 * Math.sin(ciclo * TAU + 1.2));
  const dist = 18.6 - 1.0 * (0.5 - 0.5 * Math.cos(ciclo * TAU));
  const alvo = new THREE.Vector3(0, 0.35, 0);
  camera.position.set(alvo.x + dist * Math.cos(el) * Math.sin(az), alvo.y + dist * Math.sin(el), alvo.z + dist * Math.cos(el) * Math.cos(az));
  // vista fixa (imagens paradas da página inicial e do compartilhamento)
  const vi = W.vista;
  if (vi) {
    const az2 = THREE.MathUtils.degToRad(vi.az), el2 = THREE.MathUtils.degToRad(vi.el);
    alvo.set(0, vi.alvoY ?? 0.35, 0);
    camera.position.set(vi.dist * Math.cos(el2) * Math.sin(az2), alvo.y + vi.dist * Math.sin(el2), vi.dist * Math.cos(el2) * Math.cos(az2));
    camera.fov = vi.fov ?? 30;
    const w = renderer.domElement.width, h = renderer.domElement.height;
    camera.setViewOffset(w, h, -(vi.dx ?? 0) * w, (vi.dy ?? 0) * h, w, h);
  } else if (camera.view) {
    camera.clearViewOffset();
    camera.fov = 30;
  }
  camera.updateProjectionMatrix();
  camera.lookAt(alvo);
  camera.updateMatrixWorld();

  // estrela: leve balanço para mostrar a espessura, sempre de frente para a câmera
  estrela.rotation.y = (W.vista ? THREE.MathUtils.degToRad(W.vista.az) + 0.18 : az + 0.22 * Math.sin(ciclo * TAU * 2));
  estrela.position.y = ALT + 0.04 * Math.sin(ciclo * TAU);

  // partículas
  const pa = pGeo.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < NP; i++) {
    pa.setY(i, pBase[i * 3 + 1] + 0.18 * Math.sin(ciclo * TAU + pFase[i]));
    pa.setX(i, pBase[i * 3] + 0.1 * Math.cos(ciclo * TAU + pFase[i] * 1.3));
  }
  pa.needsUpdate = true;

  // anéis: desenham, encaixam e giram
  const fim = apagaFim(t);
  for (const a of aneis) {
    const p = saida(rampa(t, a.de, a.ate));
    a.geos.forEach((g, i) => {
      const tot = a.total[i];
      if (g.index) g.setDrawRange(0, Math.floor((tot * p) / 6) * 6);
      else g.setDrawRange(0, Math.floor((tot * p) / 2) * 2);
    });
    a.obj.position.y = (1 - p) * a.oy;
    a.obj.rotation.y = a.giro * ciclo + (1 - p) * 0.35;
    a.mats.forEach((m) => {
      const base = (m.userData.base ??= m.opacity) as number;
      m.opacity = base * (0.25 + 0.75 * Math.min(p, fim) + 0 * fim);
    });
  }
  // fim do ciclo: anéis recolhem (desenho volta a zero sem aparecer) -> apagando
  if (t > FIM0) for (const a of aneis) a.mats.forEach((m) => (m.opacity = (m.userData.base as number) * 0.25 * (1 - rampa(t, FIM0, 11.95)) + (m.userData.base as number) * 0.25 * rampa(t, FIM0, 11.95)));

  // pulso no fechamento (≈ 2,9 s)
  const pp = rampa(t, 2.85, 3.9);
  pulso.scale.setScalar(R + pp * 2.6);
  (pulso.material as THREE.MeshBasicMaterial).opacity = pp > 0 && pp < 1 ? 0.85 * (1 - pp) : 0;
  (grade.material as THREE.ShaderMaterial).uniforms.uBrilho.value = (pp > 0 && pp < 1 ? (1 - pp) * 1.5 : 0) + 0.6 * rampa(t, 7, 8) * fim;

  // varredura
  const vOp = suave(rampa(t, V0 - 0.15, V0 + 0.3)) * (1 - suave(rampa(t, V1 - 0.3, V1 + 0.15)));
  (varredura.material as THREE.ShaderMaterial).uniforms.uOp.value = vOp;
  varredura.rotation.y = angVarredura(clamp(t, V0 - 0.2, V1 + 0.2));

  // ícones
  for (const n of ORDEM) {
    const ic = icones[n];
    ic.face.quaternion.copy(camera.quaternion);
    let aceso = 0;
    let laranja = 0;
    if (n === "celular" || n === "escudo") {
      const chega = n === "celular" ? 8.15 : 9.45;
      aceso = rampa(t, chega, chega + 0.25);
    } else {
      const td = tDeteccao(ic.ang);
      aceso = rampa(t, td, td + 0.12);
      laranja = rampa(t, td, td + 0.08) * (1 - rampa(t, td + 0.45, td + 0.85));
    }
    aceso *= fim;
    const cor = BRANCO.clone().multiplyScalar(0.75).lerp(CIANO.clone().multiplyScalar(1.9), aceso).lerp(LARANJA.clone().multiplyScalar(2.2), laranja);
    ic.tracos.color.copy(cor);
    ic.tracos.opacity = 0.55 + 0.45 * aceso;
    ic.aro.color.copy(CIANO.clone().multiplyScalar(1 + 0.8 * aceso).lerp(LARANJA.clone().multiplyScalar(2), laranja));
    ic.aro.opacity = 0.3 + 0.65 * aceso;
    ic.haste.opacity = 0.18 + 0.4 * aceso;
    ic.g.scale.setScalar(1 + 0.08 * laranja + 0.05 * (n === "escudo" ? Math.sin(rampa(t, 9.45, 10.2) * Math.PI) : 0));
  }

  // sinais
  for (const n of ORDEM) {
    const s = sinais[n];
    let t0: number;
    if (n === "celular") t0 = 7.35;
    else if (n === "escudo") t0 = 8.65;
    else t0 = tDeteccao(icones[n].ang) + 0.2;
    const dur = 0.8;
    const k = rampa(t, t0, t0 + dur);
    const viaja = k > 0 && k < 1;
    s.luz.position.lerpVectors(s.de, s.ate, suave(k));
    s.brilho.position.copy(s.luz.position);
    (s.luz.material as THREE.MeshBasicMaterial).opacity = viaja ? 1 : 0;
    s.brilho.material.opacity = viaja ? 0.9 : 0;
    s.linha.opacity = (0.12 * rampa(t, t0, t0 + 0.2) + 0.45 * rampa(t, t0 + dur * 0.6, t0 + dur)) * fim;
  }

  // o centro responde
  const resp = rampa(t, 6.9, 7.35) * (1 - rampa(t, 7.6, 8.4)) + 0.35 * rampa(t, 7.6, 8.4);
  const recebe = ["camera", "placa", "pessoa", "chama"].reduce((s, n) => s + rampa(t, tDeteccao(icones[n].ang) + 0.9, tDeteccao(icones[n].ang) + 1.1) * 0.12, 0);
  const forca = (0.55 + recebe + resp * 0.9) * (0.55 + 0.45 * fim) + 0.45 * (1 - fim) * 0;
  bordaMat.opacity = clamp(0.6 + forca * 0.4, 0, 1);
  bordaMat.color.copy(CIANO).multiplyScalar(0.75 + forca * 0.45);
  (ponto.material as THREE.MeshBasicMaterial).color.copy(CIANO).multiplyScalar(0.9 + resp * 1.2);
  luzCentro.intensity = 0.8 + forca * 1.2;

  // cúpula 10–12 s
  const cu = suave(rampa(t, 9.9, 10.7)) * (1 - suave(rampa(t, 10.9, 11.8)));
  (cupula.material as THREE.ShaderMaterial).uniforms.uOp.value = cu * 0.22;
}


let tamanho = "";
W.quadro = (t, _formato, w, h) => {
  if (tamanho !== `${w}x${h}`) {
    prepara(w, h);
    tamanho = `${w}x${h}`;
  }
  atualiza(((t % T) + T) % T);
  composer!.render();
  return canvas.toDataURL("image/jpeg", 0.93);
};
W.pronto = true;
