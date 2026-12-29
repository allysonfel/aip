import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { criaHumano, type Humano } from "./humano";

/*
 * Vídeo de abertura de /fortaleza-360 (gerado aqui e gravado em MP4; a página
 * só toca o vídeo). Mesmo local das imagens paradas (cena.ts), mais claro e
 * com mais detalhes, e uma história de 13 s em volta: o anel se fecha, a placa
 * de um carro é lida no portão, uma pessoa cruza a cerca digital, sai fumaça do
 * galpão, uma pessoa cai na entrada do prédio e os quatro avisos chegam ao
 * celular. A câmera voa o tempo todo, como um drone, e o fim encaixa no começo.
 * Tudo é função só do tempo: qualquer quadro pode ser desenhado isolado.
 */

export const DURACAO = 13;
export type Formato = "celular" | "computador";

/** Janelas das etiquetas (texto da página sobre o vídeo), em segundos. */
export const ETIQUETAS = [
  { id: "protegido", de: 0.35, ate: 2.35 },
  { id: "placa", de: 2.6, ate: 4.3 },
  { id: "cerca", de: 4.55, ate: 6.3 },
  { id: "fumaca", de: 6.55, ate: 8.3 },
  { id: "queda", de: 9.05, ate: 10.55 },
  { id: "avisos", de: 10.7, ate: 12.55 },
] as const;

const CIANO = new THREE.Color("#5fd3ff");
const ALERTA = new THREE.Color("#ffb03a");
const QUENTE = new THREE.Color("#ffc58a");

// Lote: 60 x 42 m, centro na origem, portão voltado para +z.
const LX = 28;
const LZ = 22;
const R = 38.5; // raio do anel
const MURO = 2.4;


// ---------------------------------------------------------------- utilidades

const lim = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (a: number, b: number, t: number) => {
  const x = lim((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
function aleatorio(semente: number) {
  let s = semente >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function texturaCanvas(w: number, h: number, desenha: (c: CanvasRenderingContext2D) => void, srgb = true) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  desenha(cv.getContext("2d")!);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function manchaRadial(cor: string) {
  return texturaCanvas(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, cor);
    g.addColorStop(0.35, cor.replace(/[\d.]+\)$/, "0.45)"));
    g.addColorStop(1, cor.replace(/[\d.]+\)$/, "0)"));
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  });
}

/** Fachada: concreto com janelas; parte delas acesa (emissiva). */
function fachada(semente: number, colunas: number, andares: number, acesas: number, tom = 0.2) {
  const rnd = aleatorio(semente);
  const W = 64 * colunas;
  const H = 96 * andares;
  const acesasMapa: boolean[] = [];
  for (let i = 0; i < colunas * andares; i++) acesasMapa.push(rnd() < acesas);
  const base = Math.round(40 + tom * 60);
  const map = texturaCanvas(W, H, (c) => {
    c.fillStyle = `rgb(${base},${base + 2},${base + 6})`;
    c.fillRect(0, 0, W, H);
    // ruído leve do concreto
    for (let i = 0; i < W * H * 0.02; i++) {
      const v = base + (rnd() - 0.5) * 18;
      c.fillStyle = `rgb(${v},${v},${v + 3})`;
      c.fillRect(rnd() * W, rnd() * H, 2, 2);
    }
    for (let a = 0; a < andares; a++) {
      // laje
      c.fillStyle = `rgb(${base + 22},${base + 24},${base + 28})`;
      c.fillRect(0, a * 96 + 90, W, 6);
      for (let k = 0; k < colunas; k++) {
        const x = k * 64 + 8;
        const y = a * 96 + 22;
        c.fillStyle = "#0b1016";
        c.fillRect(x, y, 48, 56);
        c.fillStyle = "rgba(120,150,180,0.08)";
        c.fillRect(x, y, 48, 18);
        c.fillStyle = "#1b1f24";
        c.fillRect(x + 23, y, 2, 56);
      }
    }
  });
  const emissivo = texturaCanvas(W, H, (c) => {
    c.fillStyle = "#000";
    c.fillRect(0, 0, W, H);
    for (let a = 0; a < andares; a++)
      for (let k = 0; k < colunas; k++) {
        if (!acesasMapa[a * colunas + k]) continue;
        const x = k * 64 + 8;
        const y = a * 96 + 22;
        const v = 0.65 + rnd() * 0.35;
        const g = c.createLinearGradient(0, y, 0, y + 56);
        g.addColorStop(0, `rgba(255,${Math.round(196 * v)},${Math.round(130 * v)},${v})`);
        g.addColorStop(1, `rgba(255,${Math.round(170 * v)},${Math.round(100 * v)},${v * 0.8})`);
        c.fillStyle = g;
        c.fillRect(x, y, 48, 56);
        c.fillStyle = "rgba(0,0,0,0.55)";
        c.fillRect(x + 23, y, 2, 56);
        // cortina em parte da janela
        if (rnd() < 0.4) c.fillRect(x + (rnd() < 0.5 ? 0 : 25), y, 23, 56);
      }
  });
  const rug = texturaCanvas(
    W,
    H,
    (c) => {
      c.fillStyle = "#e6e6e6";
      c.fillRect(0, 0, W, H);
      for (let a = 0; a < andares; a++)
        for (let k = 0; k < colunas; k++) {
          c.fillStyle = "#303030";
          c.fillRect(k * 64 + 8, a * 96 + 22, 48, 56);
        }
    },
    false,
  );
  return new THREE.MeshStandardMaterial({ map, emissiveMap: emissivo, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 2.2, roughnessMap: rug, roughness: 1, metalness: 0.15 });
}

// ------------------------------------------------------------ materiais

function materiais() {
  const asfalto = texturaCanvas(512, 512, (c) => {
    c.fillStyle = "#15181c";
    c.fillRect(0, 0, 512, 512);
    const rnd = aleatorio(7);
    for (let i = 0; i < 9000; i++) {
      const v = 18 + rnd() * 22;
      c.fillStyle = `rgba(${v},${v + 1},${v + 4},0.9)`;
      c.fillRect(rnd() * 512, rnd() * 512, 1.5, 1.5);
    }
  });
  asfalto.wrapS = asfalto.wrapT = THREE.RepeatWrapping;
  asfalto.repeat.set(40, 40);
  const grama = texturaCanvas(256, 256, (c) => {
    c.fillStyle = "#16241a";
    c.fillRect(0, 0, 256, 256);
    const rnd = aleatorio(11);
    for (let i = 0; i < 5000; i++) {
      const v = rnd();
      c.fillStyle = `rgba(${20 + v * 20},${38 + v * 30},${24 + v * 14},0.8)`;
      c.fillRect(rnd() * 256, rnd() * 256, 1.5, 2.5);
    }
  });
  grama.wrapS = grama.wrapT = THREE.RepeatWrapping;
  grama.repeat.set(8, 8);
  return {
    asfalto: new THREE.MeshStandardMaterial({ map: asfalto, roughness: 0.92, metalness: 0 }),
    patio: new THREE.MeshStandardMaterial({ color: "#2a2e33", roughness: 0.85 }),
    calcada: new THREE.MeshStandardMaterial({ color: "#3b3f44", roughness: 0.9 }),
    grama: new THREE.MeshStandardMaterial({ map: grama, roughness: 1 }),
    muro: new THREE.MeshStandardMaterial({ color: "#8d939b", roughness: 0.82 }),
    muroTopo: new THREE.MeshStandardMaterial({ color: "#b5bac0", roughness: 0.7 }),
    metal: new THREE.MeshStandardMaterial({ color: "#2b2f35", roughness: 0.45, metalness: 0.75 }),
    metalClaro: new THREE.MeshStandardMaterial({ color: "#c9ced4", roughness: 0.35, metalness: 0.6 }),
    faixa: new THREE.MeshStandardMaterial({ color: "#d8dadc", roughness: 0.7, emissive: "#2a2a2a" }),
    faixaAmarela: new THREE.MeshStandardMaterial({ color: "#c99a2e", roughness: 0.7, emissive: "#1a1204" }),
    tronco: new THREE.MeshStandardMaterial({ color: "#2d241c", roughness: 1 }),
    copa: new THREE.MeshStandardMaterial({ color: "#1d3324", roughness: 0.95 }),
    copa2: new THREE.MeshStandardMaterial({ color: "#243d2a", roughness: 0.95 }),
    vidroCarro: new THREE.MeshStandardMaterial({ color: "#0a0e13", roughness: 0.08, metalness: 0.9 }),
    pneu: new THREE.MeshStandardMaterial({ color: "#0c0c0d", roughness: 0.8 }),
    luzPoste: new THREE.MeshStandardMaterial({ color: "#fff2dc", emissive: QUENTE, emissiveIntensity: 9 }),
    telhado: new THREE.MeshStandardMaterial({ color: "#3a4048", roughness: 0.5, metalness: 0.6 }),
    laje: new THREE.MeshStandardMaterial({ color: "#5d636b", roughness: 0.9 }),
    camera: new THREE.MeshStandardMaterial({ color: "#e9ecef", roughness: 0.35, metalness: 0.2 }),
    cameraEscura: new THREE.MeshStandardMaterial({ color: "#1a1d21", roughness: 0.3, metalness: 0.5 }),
    pessoa: new THREE.MeshStandardMaterial({ color: "#8b9098", roughness: 0.75 }),
    pele: new THREE.MeshStandardMaterial({ color: "#6d5a4c", roughness: 0.9 }),
  };
}
type Mats = ReturnType<typeof materiais>;

// ---------------------------------------------------------------- shaders

const VERT_LOCAL = /* glsl */ `
  varying vec3 vPos;
  varying vec2 vUv;
  void main() {
    vPos = position;
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// Ângulo normalizado (0..1) a partir do ponto de partida do anel.
const FRAG_ANGULO = /* glsl */ `
  uniform float uProgresso, uAlerta, uAnguloAlerta, uOpacidade, uInicio;
  uniform vec3 uCor, uCorAlerta;
  varying vec3 vPos;
  varying vec2 vUv;
  float angulo() {
    float a = atan(vPos.z, vPos.x) / 6.2831853;
    return fract(a - uInicio);
  }
  float distCirc(float a, float b) { float d = abs(a - b); return min(d, 1.0 - d); }
  vec3 corEm(float a) {
    float m = uAlerta * smoothstep(0.075, 0.025, distCirc(a, uAnguloAlerta));
    return mix(uCor, uCorAlerta, m);
  }
`;

function matAnel() {
  return new THREE.ShaderMaterial({
    uniforms: comuns(),
    vertexShader: VERT_LOCAL,
    fragmentShader:
      FRAG_ANGULO +
      /* glsl */ `
      void main() {
        float a = angulo();
        if (a > uProgresso) discard;
        float ponta = smoothstep(uProgresso - 0.04, uProgresso, a) * step(uProgresso, 0.999);
        vec3 c = corEm(a) * (1.7 + ponta * 3.0);
        gl_FragColor = vec4(c, uOpacidade);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

function matCampo(altura: number) {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...comuns(), uAltura: { value: altura } },
    vertexShader: VERT_LOCAL,
    fragmentShader:
      FRAG_ANGULO +
      /* glsl */ `
      uniform float uAltura;
      void main() {
        float a = angulo();
        if (a > uProgresso) discard;
        float h = clamp((vPos.y + uAltura * 0.5) / uAltura, 0.0, 1.0);
        float f = pow(1.0 - h, 2.2) * 0.32 + 0.02;
        // linhas horizontais muito sutis
        f += smoothstep(0.96, 1.0, fract(h * 9.0)) * 0.05 * (1.0 - h);
        gl_FragColor = vec4(corEm(a) * f * uOpacidade, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  return m;
}

function matHalo(rIn: number, rOut: number) {
  return new THREE.ShaderMaterial({
    uniforms: { ...comuns(), uRin: { value: rIn }, uRout: { value: rOut } },
    vertexShader: VERT_LOCAL,
    fragmentShader:
      FRAG_ANGULO +
      /* glsl */ `
      uniform float uRin, uRout;
      void main() {
        float a = angulo();
        if (a > uProgresso) discard;
        float r = length(vPos.xz);
        float meio = (uRin + uRout) * 0.5;
        float d = abs(r - meio) / ((uRout - uRin) * 0.5);
        float f = pow(1.0 - clamp(d, 0.0, 1.0), 3.0) * 0.55;
        gl_FragColor = vec4(corEm(a) * f * uOpacidade, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

function comuns() {
  return {
    uProgresso: { value: 0 },
    uAlerta: { value: 0 },
    uAnguloAlerta: { value: 0 },
    uOpacidade: { value: 1 },
    uInicio: { value: 0 },
    uCor: { value: CIANO.clone() },
    uCorAlerta: { value: ALERTA.clone() },
  };
}

/** Mancha no chão da área vista pela câmera (setor com degradê). */
function matSetor() {
  return new THREE.ShaderMaterial({
    uniforms: { uCor: { value: CIANO.clone() }, uOpacidade: { value: 0 }, uR: { value: 1 }, uA: { value: 0.5 } },
    vertexShader: VERT_LOCAL,
    fragmentShader: /* glsl */ `
      uniform vec3 uCor;
      uniform float uOpacidade, uR, uA;
      varying vec3 vPos;
      void main() {
        float r = length(vPos.xy) / uR;
        float th = abs(atan(vPos.y, vPos.x));
        float borda = smoothstep(uA - 0.05, uA - 0.005, th);
        float fade = smoothstep(1.0, 0.35, r) * smoothstep(0.0, 0.06, r);
        float f = fade * (0.26 + borda * 0.85);
        gl_FragColor = vec4(uCor * f * uOpacidade, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

// ------------------------------------------------------------- construção

function caixa(w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, sombra = true) {
  const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  g.position.set(x, y, z);
  g.castShadow = sombra;
  g.receiveShadow = true;
  return g;
}

function predio(semente: number, w: number, h: number, d: number, andares: number, acesas: number, M: Mats, tom = 0.2) {
  const g = new THREE.Group();
  const colW = Math.max(2, Math.round(w / 3.2));
  const colD = Math.max(2, Math.round(d / 3.2));
  const frente = fachada(semente, colW, andares, acesas, tom);
  const lado = fachada(semente + 1, colD, andares, acesas * 0.8, tom);
  const topo = M.laje;
  const corpo = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [lado, lado, topo, topo, frente, frente]);
  corpo.position.y = h / 2;
  corpo.castShadow = true;
  corpo.receiveShadow = true;
  g.add(corpo);
  // platibanda
  g.add(caixa(w + 0.3, 0.6, d + 0.3, M.laje, 0, h + 0.3, 0));
  return g;
}

function carro(cor: string, M: Mats, rnd: () => number) {
  const g = new THREE.Group();
  const tinta = new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.32, metalness: 0.65, clearcoat: 1, clearcoatRoughness: 0.12 });
  const corpo = new THREE.Mesh(new RoundedBoxGeometry(1.86, 0.72, 4.4, 3, 0.22), tinta);
  corpo.position.y = 0.62;
  const suv = rnd() < 0.35;
  const cabine = new THREE.Mesh(new RoundedBoxGeometry(1.62, suv ? 0.72 : 0.6, suv ? 2.7 : 2.2, 3, 0.2), M.vidroCarro);
  cabine.position.set(0, suv ? 1.28 : 1.2, suv ? -0.25 : -0.15);
  const teto = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.08, suv ? 2.4 : 1.8, 2, 0.04), tinta);
  teto.position.set(0, suv ? 1.66 : 1.51, suv ? -0.25 : -0.2);
  g.add(corpo, cabine, teto);
  const roda = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 18);
  roda.rotateZ(Math.PI / 2);
  for (const [x, z] of [[-0.86, 1.35], [0.86, 1.35], [-0.86, -1.35], [0.86, -1.35]]) {
    const r = new THREE.Mesh(roda, M.pneu);
    r.position.set(x, 0.34, z);
    g.add(r);
  }
  g.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

function arvore(M: Mats, rnd: () => number, escala = 1) {
  const g = new THREE.Group();
  const h = (2.2 + rnd() * 1.2) * escala;
  const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * escala, 0.18 * escala, h, 8), M.tronco);
  tronco.position.y = h / 2;
  tronco.castShadow = true;
  g.add(tronco);
  const n = 3 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const r = (1.1 + rnd() * 0.9) * escala;
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), rnd() < 0.5 ? M.copa : M.copa2);
    s.position.set((rnd() - 0.5) * 1.6 * escala, h + (rnd() * 1.2 - 0.1) * escala, (rnd() - 0.5) * 1.6 * escala);
    s.scale.y = 0.85;
    s.castShadow = true;
    s.receiveShadow = true;
    g.add(s);
  }
  return g;
}

type Poste = { pos: THREE.Vector3; cabeca: THREE.Vector3 };

function poste(M: Mats, x: number, z: number, ang: number, poca: THREE.Texture, altura = 7.5): { g: THREE.Group; p: Poste } {
  const g = new THREE.Group();
  const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, altura, 10), M.metal);
  haste.position.y = altura / 2;
  haste.castShadow = true;
  const braco = caixa(1.6, 0.08, 0.1, M.metal, 0.75, altura - 0.05, 0);
  const cabeca = caixa(0.7, 0.14, 0.3, M.metal, 1.45, altura - 0.12, 0);
  const lente = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.22), M.luzPoste);
  lente.rotation.x = Math.PI / 2;
  lente.position.set(1.45, altura - 0.2, 0);
  g.add(haste, braco, cabeca, lente);
  // poça de luz no chão
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshBasicMaterial({ map: poca, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55, color: QUENTE }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(1.45, 0.04, 0);
  m.renderOrder = 1;
  g.add(m);
  g.position.set(x, 0, z);
  g.rotation.y = ang;
  const cab = new THREE.Vector3(1.45, altura - 0.3, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), ang).add(new THREE.Vector3(x, 0, z));
  return { g, p: { pos: new THREE.Vector3(x, 0, z), cabeca: cab } };
}

type Cam = {
  grupo: THREE.Group;
  cabeca: THREE.Group;
  dir: number;
  setor: THREE.Mesh;
  setorMat: THREE.ShaderMaterial;
  led: THREE.MeshStandardMaterial;
  pos: THREE.Vector3;
  alvo: THREE.Vector3;
  alcance: number;
};

function cameraSeg(M: Mats, pos: THREE.Vector3, alvo: THREE.Vector3, alcance: number, abertura: number): Cam {
  const grupo = new THREE.Group();
  grupo.position.copy(pos);
  // poste curto de fixação
  const suporte = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8), M.metal);
  suporte.position.y = -0.9;
  suporte.scale.setScalar(2);
  grupo.add(suporte);
  const cabeca = new THREE.Group();
  const corpo = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.3, 0.7, 2, 0.08), M.camera);
  corpo.position.z = 0.15;
  const viseira = caixa(0.4, 0.04, 0.8, M.camera, 0, 0.17, 0.2);
  const lenteAnel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 18), M.cameraEscura);
  lenteAnel.rotation.x = Math.PI / 2;
  lenteAnel.position.z = 0.52;
  const led = new THREE.MeshStandardMaterial({ color: "#0a1418", emissive: CIANO, emissiveIntensity: 0 });
  const lente = new THREE.Mesh(new THREE.CircleGeometry(0.07, 18), led);
  lente.position.z = 0.556;
  const brilho = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), led);
  brilho.position.z = 0.56;
  const modelo = new THREE.Group();
  modelo.add(corpo, viseira, lenteAnel, lente, brilho);
  modelo.scale.setScalar(2);
  cabeca.add(modelo);
  cabeca.traverse((o) => ((o as THREE.Mesh).isMesh ? (o.castShadow = true) : null));
  grupo.add(cabeca);


  // setor no chão
  const setorMat = matSetor();
  setorMat.uniforms.uR.value = alcance * 0.95;
  setorMat.uniforms.uA.value = abertura * 0.62;
  const setor = new THREE.Mesh(new THREE.CircleGeometry(alcance * 0.95, 48, -abertura * 0.62, abertura * 1.24), setorMat);
  setor.rotation.x = -Math.PI / 2;
  setor.position.y = 0.06;
  setor.renderOrder = 2;
  // fica fora do grupo da cabeça (no chão, abaixo da câmera)
  return { grupo, cabeca, setor, setorMat, led, pos, alvo, alcance, dir: Math.atan2(alvo.z - pos.z, alvo.x - pos.x) };
}

/** Moldura de destaque (quatro cantos) que sempre olha para a câmera. */
function moldura() {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: ALERTA.clone().multiplyScalar(2.2), transparent: true, depthTest: false, opacity: 0 });
  const w = 1.5;
  const h = 2.4;
  const L = 0.42;
  const e = 0.07;
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      const a = new THREE.Mesh(new THREE.PlaneGeometry(L, e), mat);
      a.position.set(sx * (w / 2 - L / 2), sy * (h / 2), 0);
      const b = new THREE.Mesh(new THREE.PlaneGeometry(e, L), mat);
      b.position.set(sx * (w / 2), sy * (h / 2 - L / 2), 0);
      g.add(a, b);
    }
  g.renderOrder = 10;
  return { g, mat };
}

// ---------------------------------------------------------- pessoas da história
const PESSOA_INI = new THREE.Vector3(-53, 0, 27);
const PESSOA_FIM = new THREE.Vector3(-30.6, 0, 13.5);
const QUEDA_INI = new THREE.Vector3(11.5, 0, 5.5);
const QUEDA_PONTO = new THREE.Vector3(6.2, 0, -2.4);
function tCruzamento() {
  let a = 0;
  let b = 1;
  for (let i = 0; i < 30; i++) {
    const m = (a + b) / 2;
    const p = PESSOA_INI.clone().lerp(PESSOA_FIM, m);
    if (Math.hypot(p.x, p.z) > R) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

export type Opcoes = { qualidade?: "alta" | "normal"; formato?: Formato; pixelRatio?: number };

export function criaFilme(canvas: HTMLCanvasElement, op: Opcoes = {}) {
  const alta = op.qualidade === "alta";
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: alta, powerPreference: "high-performance" });
  renderer.setPixelRatio(op.pixelRatio ?? Math.min(1.75, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const cena = new THREE.Scene();
  const fundo = new THREE.Color("#04070b");
  cena.background = fundo;
  cena.fog = new THREE.FogExp2(fundo, 0.0036);

  const M = materiais();
  const rnd = aleatorio(42);

  // luz ambiente noturna + lua
  cena.add(new THREE.HemisphereLight("#2c3e5c", "#07080a", 0.85));
  const lua = new THREE.DirectionalLight("#9fb8de", 1.15);
  lua.position.set(-60, 90, 40);
  lua.castShadow = true;
  lua.shadow.mapSize.set(alta ? 4096 : 2048, alta ? 4096 : 2048);
  const sc = lua.shadow.camera;
  sc.left = -70;
  sc.right = 70;
  sc.top = 70;
  sc.bottom = -70;
  sc.near = 10;
  sc.far = 260;
  lua.shadow.bias = -0.0004;
  lua.shadow.normalBias = 0.04;
  cena.add(lua);

  // chão: asfalto em toda a área
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), M.asfalto);
  chao.rotation.x = -Math.PI / 2;
  chao.receiveShadow = true;
  cena.add(chao);

  // calçadas em volta do lote (3 m) e quadras vizinhas
  const calc = 3;
  const RUA = 14;
  const calcada = (x: number, z: number, w: number, d: number) => {
    const m = caixa(w, 0.16, d, M.calcada, x, 0.08, z, false);
    cena.add(m);
  };
  calcada(0, LZ + calc / 2, LX * 2 + calc * 2, calc);
  calcada(0, -LZ - calc / 2, LX * 2 + calc * 2, calc);
  calcada(LX + calc / 2, 0, calc, LZ * 2);
  calcada(-LX - calc / 2, 0, calc, LZ * 2);

  // faixas das ruas (tracejado central)
  const rua = (x1: number, z1: number, x2: number, z2: number) => {
    const comp = Math.hypot(x2 - x1, z2 - z1);
    const n = Math.floor(comp / 6);
    const ang = Math.atan2(x2 - x1, z2 - z1);
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 2.6), M.faixa);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = -ang;
      m.position.set(x1 + (x2 - x1) * f, 0.02, z1 + (z2 - z1) * f);
      m.receiveShadow = true;
      cena.add(m);
    }
  };
  const ER = LZ + calc + RUA / 2; // eixo da rua da frente
  const EL = LX + calc + RUA / 2;
  rua(-140, ER, 140, ER);
  rua(-140, -ER, 140, -ER);
  rua(EL, -140, EL, 140);
  rua(-EL, -140, -EL, 140);

  // faixa de pedestres na frente do portão
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.55, RUA - 2), M.faixa);
    m.rotation.x = -Math.PI / 2;
    m.position.set(-3 + i * 1, 0.025, ER);
    cena.add(m);
  }

  // quadras vizinhas
  const VIZ = LX + calc + RUA + calc;
  const quadrasViz: [number, number, number, number][] = [];
  for (const qx of [-1, 0, 1])
    for (const qz of [-1, 0, 1]) {
      if (qx === 0 && qz === 0) continue;
      const cx = qx * (LX * 2 + calc * 2 + RUA);
      const cz = qz * (LZ * 2 + calc * 2 + RUA);
      quadrasViz.push([cx, cz, LX * 2 + calc * 2, LZ * 2 + calc * 2]);
    }
  void VIZ;
  const pocaQuente = manchaRadial("rgba(255,190,120,1)");
  for (const [cx, cz, w, d] of quadrasViz) {
    cena.add(caixa(w, 0.16, d, M.calcada, cx, 0.08, cz, false));
    // lotes com prédios variados
    const nx = 3;
    const nz = 2;
    for (let i = 0; i < nx; i++)
      for (let k = 0; k < nz; k++) {
        if (rnd() < 0.18) {
          const a = arvore(M, rnd, 1.1);
          a.position.set(cx - w / 2 + (i + 0.5) * (w / nx), 0.16, cz - d / 2 + (k + 0.5) * (d / nz));
          cena.add(a);
          continue;
        }
        const bw = w / nx - 4 - rnd() * 4;
        const bd = d / nz - 4 - rnd() * 4;
        const andares = cz > 0 ? 1 : cx > 0 ? 1 + Math.floor(rnd() * 2) : 1 + Math.floor(rnd() * 5);
        const h = andares * 3.2;
        const b = predio(100 + i * 7 + k * 13 + Math.round(cx + cz), bw, h, bd, andares, 0.22, M, 0.1 + rnd() * 0.15);
        b.position.set(cx - w / 2 + (i + 0.5) * (w / nx), 0.16, cz - d / 2 + (k + 0.5) * (d / nz));
        cena.add(b);
      }
  }

  // ---------------- o lote protegido
  const lote = new THREE.Group();
  cena.add(lote);
  // piso: estacionamento (frente) e pátio/grama (fundos)
  const piso = caixa(LX * 2, 0.1, LZ * 2, M.patio, 0, 0.05, 0, false);
  lote.add(piso);
  const gramaFundo = caixa(LX * 2 - 1, 0.12, 6, M.grama, 0, 0.06, -LZ + 3.5, false);
  const gramaEsq = caixa(8, 0.12, 22, M.grama, -LX + 4.5, 0.06, -4, false);
  lote.add(gramaFundo, gramaEsq);

  // prédio principal (4 andares) e galpão
  const principal = predio(3, 30, 13, 11, 4, 0.55, M, 0.32);
  principal.position.set(4, 0.1, -10.5);
  lote.add(principal);
  // marquise da entrada com luz
  const marquise = caixa(8, 0.25, 3, M.laje, 4, 3.4, -3.6);
  lote.add(marquise);
  const luzMarquise = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.4), M.luzPoste);
  luzMarquise.rotation.x = Math.PI / 2;
  luzMarquise.position.set(4, 3.26, -3.6);
  lote.add(luzMarquise);
  const galpao = new THREE.Group();
  const gBase = caixa(12, 6.5, 16, M.muro, 0, 3.25, 0);
  const telhado = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 16.4, 24, 1, false, -0.73, 1.46), M.telhado);
  telhado.rotation.x = Math.PI / 2;
  telhado.rotation.z = 0;
  telhado.position.y = 6.5 - 9 * Math.cos(0.73) + 0.02;
  telhado.castShadow = true;
  telhado.receiveShadow = true;
  const portaoGalpao = caixa(5, 4.2, 0.1, M.metal, 0, 2.1, 8.02);
  galpao.add(gBase, telhado, portaoGalpao);
  galpao.position.set(-19.5, 0.1, -9);
  lote.add(galpao);

  // vagas e carros
  const vagas: [number, number, number][] = [];
  for (let i = 0; i < 11; i++) vagas.push([-15 + i * 2.9, 0, 6.2]);
  for (let i = 0; i < 9; i++) vagas.push([-9 + i * 2.9, Math.PI, 15]);
  for (const [x, rot, z] of vagas) {
    const l1 = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 5), M.faixa);
    l1.rotation.x = -Math.PI / 2;
    l1.position.set(x - 1.45, 0.11, z);
    lote.add(l1);
    if (rnd() < 0.74) {
      const cores = ["#1b1e22", "#8a9099", "#d9dcdf", "#1d2a3d", "#3a3f46", "#5a1f22", "#0e0f11", "#a7adb3"];
      const c = carro(cores[Math.floor(rnd() * cores.length)], M, rnd);
      c.position.set(x + (rnd() - 0.5) * 0.25, 0.1, z + (rnd() - 0.5) * 0.4);
      c.rotation.y = rot + (rnd() - 0.5) * 0.06;
      lote.add(c);
    }
  }

  // muro com pilares e portão
  const muroSeg = (x1: number, z1: number, x2: number, z2: number) => {
    const comp = Math.hypot(x2 - x1, z2 - z1);
    const ang = Math.atan2(z2 - z1, x2 - x1);
    const g = new THREE.Group();
    g.add(caixa(comp, MURO, 0.3, M.muro, comp / 2, MURO / 2, 0));
    g.add(caixa(comp, 0.1, 0.42, M.muroTopo, comp / 2, MURO + 0.05, 0));
    for (let s = 0; s <= comp; s += 4) g.add(caixa(0.5, MURO + 0.2, 0.5, M.muroTopo, s, (MURO + 0.2) / 2, 0));
    g.position.set(x1, 0.1, z1);
    g.rotation.y = -ang;
    lote.add(g);
  };
  const PORTAO = 4.5;
  muroSeg(-LX, LZ, -PORTAO, LZ);
  muroSeg(PORTAO, LZ, LX, LZ);
  muroSeg(LX, LZ, LX, -LZ);
  muroSeg(LX, -LZ, -LX, -LZ);
  muroSeg(-LX, -LZ, -LX, LZ);
  // portão de grades
  const portao = new THREE.Group();
  portao.add(caixa(PORTAO * 2, 0.12, 0.12, M.metal, 0, 2.3, 0));
  portao.add(caixa(PORTAO * 2, 0.12, 0.12, M.metal, 0, 0.25, 0));
  for (let x = -PORTAO + 0.2; x <= PORTAO - 0.2; x += 0.32) portao.add(caixa(0.05, 2.1, 0.05, M.metal, x, 1.27, 0));
  portao.position.set(0, 0.1, LZ);
  lote.add(portao);
  for (const sx of [-1, 1]) lote.add(caixa(0.7, 3.2, 0.7, M.muroTopo, sx * (PORTAO + 0.2), 1.7, LZ));
  // guarita
  const guarita = caixa(3, 2.8, 3, M.muroTopo, PORTAO + 3, 1.5, LZ - 2.4);
  lote.add(guarita);
  const janelaG = new THREE.Mesh(new THREE.PlaneGeometry(2, 1), M.luzPoste);
  janelaG.position.set(PORTAO + 3, 1.9, LZ - 0.89);
  (janelaG.material as THREE.Material) = new THREE.MeshStandardMaterial({ color: "#ffd8a8", emissive: QUENTE, emissiveIntensity: 1.2 });
  lote.add(janelaG);
  lote.add(caixa(3.6, 0.2, 3.6, M.laje, PORTAO + 3, 3.0, LZ - 2.4));

  // árvores internas e de rua
  const arvoresLote: [number, number][] = [[-26, -17], [-22, -17.5], [-14, -18], [12, -18.5], [20, -18], [26, -17], [-27, -2], [-27, 4], [-26.5, 10], [27, 0], [27, 7], [26.5, 13]];
  for (const [x, z] of arvoresLote) {
    const a = arvore(M, rnd);
    a.position.set(x, 0.1, z);
    lote.add(a);
  }
  for (let x = -LX + 6; x <= LX - 4; x += 10) {
    if (Math.abs(x) < 7) continue;
    const a = arvore(M, rnd, 0.9);
    a.position.set(x, 0.16, LZ + 1.6);
    cena.add(a);
  }

  // postes: ruas e pátio
  const postes: Poste[] = [];
  const addPoste = (x: number, z: number, ang: number, h?: number) => {
    const { g, p } = poste(M, x, z, ang, pocaQuente, h);
    cena.add(g);
    postes.push(p);
  };
  for (let x = -70; x <= 70; x += 17) addPoste(x, LZ + calc - 0.4, -Math.PI / 2);
  for (let x = -70; x <= 70; x += 17) addPoste(x + 8, -LZ - calc + 0.4, Math.PI / 2);
  for (let z = -40; z <= 60; z += 17) addPoste(LX + calc - 0.4, z, 0);
  for (let z = -40; z <= 60; z += 17) addPoste(-LX - calc + 0.4, z + 8, Math.PI);
  addPoste(-10, 10.6, 0, 6);
  addPoste(14, 10.6, Math.PI, 6);
  addPoste(-4, -2.5, Math.PI / 2, 5);

  // algumas luzes reais (as mais perto) para dar brilho nos carros e paredes
  const luzes: [number, number, number, number][] = [
    [-10, 5.6, 10.6, 26],
    [14, 5.6, 10.6, 26],
    [4, 3, -3.2, 18],
    [0, 7, LZ + 2.6, 30],
    [PORTAO + 3, 2, LZ - 0.4, 5],
  ];
  for (const [x, y, z, dist] of luzes) {
    const l = new THREE.PointLight(QUENTE, alta ? 70 : 55, dist, 1.6);
    l.position.set(x, y, z);
    cena.add(l);
  }

  // ---------------- câmeras de segurança
  const cams: Cam[] = [];
  const z0 = 3.25;
  const defs: [THREE.Vector3, THREE.Vector3, number, number][] = [
    [new THREE.Vector3(-LX, z0, LZ), new THREE.Vector3(-LX - 8, 0, LZ + 9), 17, 0.95], // frente-esquerda (vê quem chega pela rua)
    [new THREE.Vector3(PORTAO + 0.2, z0 + 0.2, LZ), new THREE.Vector3(1, 0, LZ + 10), 14, 1.0], // portão
    [new THREE.Vector3(LX, z0, LZ), new THREE.Vector3(LX + 8, 0, LZ + 9), 17, 0.95], // frente-direita
    [new THREE.Vector3(LX, z0, -LZ), new THREE.Vector3(LX + 8, 0, -LZ - 9), 17, 0.95], // fundo-direita
    [new THREE.Vector3(-LX, z0, -LZ), new THREE.Vector3(-LX - 8, 0, -LZ - 9), 17, 0.95], // fundo-esquerda
  ];
  for (const [p, a, alc, ab] of defs) {
    const c = cameraSeg(M, p.clone().add(new THREE.Vector3(0, 0.1, 0)), a, alc, ab);
    c.cabeca.lookAt(a);
    c.cabeca.position.set(0, 0, 0);
    cena.add(c.grupo);
    // olhar para o alvo em coordenadas do mundo
    c.grupo.updateMatrixWorld();
    c.cabeca.lookAt(a);
    // setor no chão, girado para o alvo
    const dir = Math.atan2(a.z - p.z, a.x - p.x);
    c.setor.position.set(p.x, 0.07, p.z);
    c.setor.rotation.set(-Math.PI / 2, 0, -dir);
    cena.add(c.setor);
    cams.push(c);
  }
  // ordem de acendimento: esquerda-frente, portão, direita-frente, fundos

  // ---------------- anel e campo de proteção
  const inicioAnel = Math.atan2(LZ + 8, -6) / (Math.PI * 2); // começa perto do portão
  const anelGeo = new THREE.TorusGeometry(R, 0.14, 8, 360);
  anelGeo.rotateX(Math.PI / 2);
  const anelMat = matAnel();
  const anel = new THREE.Mesh(anelGeo, anelMat);
  anel.position.y = 0.22;
  anel.renderOrder = 4;
  cena.add(anel);
  const campoAltura = 9;
  const campoMat = matCampo(campoAltura);
  const campo = new THREE.Mesh(new THREE.CylinderGeometry(R, R, campoAltura, 360, 1, true), campoMat);
  campo.position.y = campoAltura / 2 + 0.1;
  campo.renderOrder = 5;
  cena.add(campo);
  const haloMat = matHalo(R - 3.5, R + 3.5);
  const halo = new THREE.Mesh(new THREE.RingGeometry(R - 3.5, R + 3.5, 360, 1), haloMat);
  halo.rotation.x = -Math.PI / 2;
  // RingGeometry é no plano xy: após girar, o shader usa vPos.xz → converter
  halo.geometry.rotateX(-Math.PI / 2);
  halo.rotation.x = 0;
  halo.position.y = 0.12;
  halo.renderOrder = 3;
  cena.add(halo);
  const aneis = [anelMat, campoMat, haloMat];
  for (const m of aneis) m.uniforms.uInicio.value = inicioAnel;
  // ângulo onde a pessoa cruza
  const pc = PESSOA_INI.clone().lerp(PESSOA_FIM, tCruzamento());
  const angCruza = ((Math.atan2(pc.z, pc.x) / (Math.PI * 2) - inicioAnel) % 1 + 1) % 1;
  for (const m of aneis) m.uniforms.uAnguloAlerta.value = angCruza;

  // ================================================================ história

  // luzes extras: o local mais claro e legível (muro, portão, galpão, entrada)
  const luzesExtras: [number, number, number, number, number][] = [
    [-20, 6, 2, 26, 26],
    [-26, 4, 14, 18, 18],
    [20, 6, 2, 24, 22],
    [0, 5, 20, 16, 18],
    [-6, 6, -2, 20, 20],
  ];
  for (const [x, y, z, d, i] of luzesExtras) {
    const l = new THREE.PointLight(QUENTE, i, d, 1.5);
    l.position.set(x, y, z);
    cena.add(l);
  }
  // arandelas no muro (pontos de luz que desenham o contorno do lote)
  const arandelaMat = new THREE.MeshStandardMaterial({ color: "#fff2dc", emissive: QUENTE, emissiveIntensity: 5 });
  const pocaMuro = manchaRadial("rgba(255,200,140,1)");
  const arandela = (x: number, z: number, nx: number, nz: number) => {
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.18, 0.18), arandelaMat);
    a.position.set(x + nx * 0.25, MURO - 0.25, z + nz * 0.25);
    cena.add(a);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: pocaMuro, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.35, color: QUENTE }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x + nx * 1.6, 0.13, z + nz * 1.6);
    cena.add(m);
  };
  for (let x = -LX + 4; x <= LX - 4; x += 8) if (Math.abs(x) > 6) arandela(x, LZ, 0, 1);
  for (let z = -LZ + 4; z <= LZ - 4; z += 8) {
    arandela(-LX, z, -1, 0);
    arandela(LX, z, 1, 0);
  }

  // ---------------- carro que chega ao portão (placa ilegível)
  const carroEv = carro("#c8ccd1", M, aleatorio(9));
  const lanterna = new THREE.MeshStandardMaterial({ color: "#400", emissive: "#ff2a2a", emissiveIntensity: 4 });
  const farol = new THREE.MeshStandardMaterial({ color: "#fff", emissive: "#fff3dc", emissiveIntensity: 3 });
  for (const sx of [-0.68, 0.68]) {
    const lt = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.05), lanterna);
    lt.position.set(sx, 0.78, -2.21);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.05), farol);
    fr.position.set(sx, 0.74, 2.21);
    carroEv.add(lt, fr);
  }
  const placaTex = texturaCanvas(256, 84, (c) => {
    c.fillStyle = "#f1f2f0";
    c.fillRect(0, 0, 256, 84);
    c.fillStyle = "#1e4fa3";
    c.fillRect(0, 0, 256, 16);
    c.filter = "blur(7px)"; // caracteres borrados: ilegível
    c.fillStyle = "#30343a";
    for (let i = 0; i < 7; i++) c.fillRect(22 + i * 31, 30, 20, 40);
    c.filter = "none";
    c.strokeStyle = "#555";
    c.lineWidth = 4;
    c.strokeRect(2, 2, 252, 80);
  });
  const placa = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.14), new THREE.MeshStandardMaterial({ map: placaTex, roughness: 0.5, emissive: "#ffffff", emissiveMap: placaTex, emissiveIntensity: 0.25 }));
  placa.position.set(0, 0.55, -2.215);
  placa.rotation.y = Math.PI;
  carroEv.add(placa);
  // faróis iluminam o chão à frente
  const luzFarol = new THREE.SpotLight("#fff3dc", 22, 20, 0.45, 0.6, 1.5);
  luzFarol.position.set(0, 0.8, 2.3);
  luzFarol.target.position.set(0, 0, 9);
  carroEv.add(luzFarol, luzFarol.target);
  cena.add(carroEv);
  const carroMats: THREE.Material[] = [];
  carroEv.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    if (m) for (const x of Array.isArray(m) ? m : [m]) if (!carroMats.includes(x)) carroMats.push(x);
  });
  const C0 = new THREE.Vector2(70, ER - 3.4);
  const C1 = new THREE.Vector2(14, ER - 3.4);
  const C2 = new THREE.Vector2(0, ER - 1.2);
  const C3 = new THREE.Vector2(0, LZ + 4.6);
  const bez = (u: number) => {
    const a = 1 - u;
    return new THREE.Vector2(
      a * a * a * C0.x + 3 * a * a * u * C1.x + 3 * a * u * u * C2.x + u * u * u * C3.x,
      a * a * a * C0.y + 3 * a * a * u * C1.y + 3 * a * u * u * C2.y + u * u * u * C3.y,
    );
  };

  // ---------------- pessoas
  const ESC = 1.12; // um pouco maior que o real, para ler de longe
  const pCerca = criaHumano({ blusa: "#3e4651", calca: "#283140", tenis: "#d9dcdf" });
  pCerca.raiz.scale.setScalar(ESC);
  cena.add(pCerca.raiz);
  const pQueda = criaHumano({ blusa: "#5b4a3f", calca: "#2b2f36", tenis: "#bfc3c8", pele: "#8a6a52" });
  pQueda.raiz.scale.setScalar(ESC);
  cena.add(pQueda.raiz);

  // ---------------- fumaça saindo do galpão
  const fumacaTex = texturaCanvas(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,0.9)");
    g.addColorStop(0.5, "rgba(255,255,255,0.35)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const respiro = caixa(1.4, 0.8, 1.4, M.metal, -19.5, 9.0, -12);
  cena.add(respiro);
  const FONTES = [new THREE.Vector3(-19.5, 9.4, -12), new THREE.Vector3(-19.5, 4.6, -0.7)];
  const NF = 260;
  const fumaca: { s: THREE.Sprite; m: THREE.SpriteMaterial; nasce: number; fonte: number; dx: number; dz: number; giro: number }[] = [];
  const rf = aleatorio(77);
  for (let i = 0; i < NF; i++) {
    const m = new THREE.SpriteMaterial({ map: fumacaTex, color: i % 4 === 0 ? "#5d646c" : "#30353b", transparent: true, depthWrite: false, opacity: 0 });
    const s = new THREE.Sprite(m);
    s.renderOrder = 6;
    cena.add(s);
    fumaca.push({ s, m, nasce: 5.4 + (i / NF) * 5.0 + rf() * 0.05, fonte: i % 5 === 0 ? 1 : 0, dx: rf() - 0.5, dz: rf() - 0.5, giro: rf() * 6 });
  }
  const brasa = new THREE.PointLight("#ff7a2a", 0, 14, 1.6);
  brasa.position.set(-19.5, 2, 0.4);
  cena.add(brasa);
  const frestaMat = new THREE.MeshStandardMaterial({ color: "#000", emissive: "#ff8a3a", emissiveIntensity: 0 });
  const fresta = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.18), frestaMat);
  fresta.position.set(-19.5, 0.22, -0.9);
  cena.add(fresta);

  // ---------------- molduras de destaque (cantos), sempre de frente
  function cantos(cor: THREE.Color) {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: cor.clone().multiplyScalar(2.2), transparent: true, depthTest: false, opacity: 0 });
    const L = 0.28;
    const e = 0.05;
    const partes: THREE.Mesh[] = [];
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        const a = new THREE.Mesh(new THREE.PlaneGeometry(L, e), mat);
        const b = new THREE.Mesh(new THREE.PlaneGeometry(e, L), mat);
        a.userData = { sx, sy, t: "h" };
        b.userData = { sx, sy, t: "v" };
        partes.push(a, b);
        g.add(a, b);
      }
    g.renderOrder = 10;
    cena.add(g);
    /** caixa de w x h (m), cantos proporcionais */
    const ajusta = (w: number, h: number, esp = 1) => {
      const L2 = Math.min(w, h) * 0.32;
      for (const p of partes) {
        const { sx, sy, t } = p.userData as { sx: number; sy: number; t: string };
        if (t === "h") {
          p.scale.set(L2 / L, esp, 1);
          p.position.set(sx * (w / 2 - L2 / 2), sy * (h / 2), 0);
        } else {
          p.scale.set(esp, L2 / L, 1);
          p.position.set(sx * (w / 2), sy * (h / 2 - L2 / 2), 0);
        }
      }
    };
    return { g, mat, ajusta };
  }
  const mPlaca = cantos(CIANO);
  const mCerca = cantos(ALERTA);
  const mFumaca = cantos(ALERTA);
  const mQueda = cantos(ALERTA);

  // ---------------- os quatro pontos acesos no fim e o celular
  const PONTOS = [new THREE.Vector3(0, 0.3, LZ + 4.6), PESSOA_FIM.clone(), new THREE.Vector3(-19.5, 9.5, -12), QUEDA_PONTO.clone()];
  const feixeMat = new THREE.MeshBasicMaterial({ color: ALERTA.clone().multiplyScalar(1.8), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const feixes = PONTOS.map((p) => {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.38, 6, 16, 1, true), feixeMat);
    f.position.set(p.x, p.y + 3, p.z);
    f.renderOrder = 8;
    cena.add(f);
    const anelP = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.5, 40), feixeMat);
    anelP.rotation.x = -Math.PI / 2;
    anelP.position.set(p.x, 0.25, p.z);
    cena.add(anelP);
    return { f, anelP };
  });

  // celular preso à câmera da cena (sempre no quadro)
  const telaCv = document.createElement("canvas");
  telaCv.width = 360;
  telaCv.height = 740;
  const telaTex = new THREE.CanvasTexture(telaCv);
  telaTex.colorSpace = THREE.SRGBColorSpace;
  const celular = new THREE.Group();
  const corpoCel = new THREE.Mesh(new RoundedBoxGeometry(0.078, 0.16, 0.008, 4, 0.01), new THREE.MeshPhysicalMaterial({ color: "#16181c", roughness: 0.25, metalness: 0.6, clearcoat: 1 }));
  const tela = new THREE.Mesh(new THREE.PlaneGeometry(0.0716, 0.1474), new THREE.MeshBasicMaterial({ map: telaTex, toneMapped: false, transparent: true }));
  tela.position.z = 0.0042;
  celular.add(corpoCel, tela);
  const celMats = [corpoCel.material as THREE.Material, tela.material as THREE.Material];
  for (const m of celMats) m.transparent = true;

  function desenhaTela(avisos: number[], brilho: number) {
    const c = telaCv.getContext("2d")!;
    const W = telaCv.width;
    const H = telaCv.height;
    c.clearRect(0, 0, W, H);
    c.fillStyle = "#050608";
    c.beginPath();
    c.roundRect(0, 0, W, H, 34);
    c.fill();
    // barra superior e ilha
    c.fillStyle = "#111";
    c.beginPath();
    c.roundRect(W / 2 - 50, 18, 100, 28, 14);
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.55)";
    c.fillRect(30, 70, 70, 6);
    // anel do Fortaleza 360 no topo
    c.strokeStyle = `rgba(95,211,255,${0.9 * brilho + 0.1})`;
    c.lineWidth = 6;
    c.beginPath();
    c.arc(W / 2, 150, 42, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = "rgba(95,211,255,0.9)";
    c.beginPath();
    c.arc(W / 2, 150, 8, 0, Math.PI * 2);
    c.fill();
    // quatro avisos, um por linha (ícone + marcador âmbar + barras, sem texto)
    const icones = [
      (x: number, y: number) => {
        // carro
        c.beginPath();
        c.roundRect(x - 20, y - 4, 40, 14, 4);
        c.fill();
        c.beginPath();
        c.roundRect(x - 12, y - 14, 24, 12, 4);
        c.fill();
      },
      (x: number, y: number) => {
        // pessoa cruzando a linha
        c.beginPath();
        c.arc(x - 4, y - 14, 5, 0, Math.PI * 2);
        c.fill();
        c.fillRect(x - 9, y - 7, 10, 18);
        c.fillRect(x - 22, y + 12, 44, 3);
      },
      (x: number, y: number) => {
        // fumaça
        for (const [dx, dy, r] of [[-8, 6, 8], [4, 0, 9], [-2, -10, 7], [8, -14, 5]]) {
          c.beginPath();
          c.arc(x + dx, y + dy, r, 0, Math.PI * 2);
          c.fill();
        }
      },
      (x: number, y: number) => {
        // pessoa caída
        c.beginPath();
        c.arc(x - 16, y + 4, 5, 0, Math.PI * 2);
        c.fill();
        c.fillRect(x - 10, y, 28, 9);
        c.fillRect(x - 22, y + 13, 44, 3);
      },
    ];
    avisos.forEach((a, i) => {
      if (a <= 0) return;
      const y = 250 + i * 112 - (1 - a) * 30;
      c.globalAlpha = a;
      c.fillStyle = "#14171b";
      c.beginPath();
      c.roundRect(22, y, W - 44, 96, 18);
      c.fill();
      c.strokeStyle = "rgba(255,176,58,0.55)";
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = "#ffb03a";
      icones[i](70, y + 48);
      c.fillStyle = "rgba(255,255,255,0.8)";
      c.fillRect(118, y + 30, 150, 10);
      c.fillStyle = "rgba(255,255,255,0.35)";
      c.fillRect(118, y + 54, 100, 8);
      c.fillStyle = "#ffb03a";
      c.beginPath();
      c.arc(W - 48, y + 34, 7, 0, Math.PI * 2);
      c.fill();
      c.globalAlpha = 1;
    });
    telaTex.needsUpdate = true;
  }

  // linhas de luz de cada ponto até o celular
  const linhaMat = new THREE.MeshBasicMaterial({ color: ALERTA.clone().multiplyScalar(2), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const linhas = PONTOS.map(() => {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), linhaMat);
    m.renderOrder = 11;
    m.frustumCulled = false;
    cena.add(m);
    return m;
  });

  // ---------------- câmera da cena (drone): quadros-chave e curva suave e fechada
  const camera = new THREE.PerspectiveCamera(36, 1, 0.3, 900);
  cena.add(camera);
  camera.add(celular);
  let formato: Formato = op.formato ?? "celular";
  let largura = 1;
  let altura = 1;
  type Chave = { t: number; p: THREE.Vector3; a: THREE.Vector3; fov: number };
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const CEL: Chave[] = [
    { t: 0.0, p: V(78, 112, 128), a: V(0, 0, 0), fov: 40 },
    { t: 1.75, p: V(-8, 66, 106), a: V(0, 0, 10), fov: 40 },
    { t: 3.05, p: V(13, 12.5, 47), a: V(0, 1.2, LZ + 4.4), fov: 40 },
    { t: 4.25, p: V(-22, 15, 50), a: V(-33, 1, 24), fov: 36 },
    { t: 5.3, p: V(-38, 15, 41), a: V(-34.5, 0.8, 15.8), fov: 30 },
    { t: 7.0, p: V(-1, 24, 15), a: V(-19.5, 12, -11), fov: 40 },
    { t: 8.05, p: V(-6, 23, 30), a: V(2, 2, -3), fov: 40 },
    { t: 9.15, p: V(11.5, 7, 6), a: V(6.3, 0.5, -2.4), fov: 34 },
    { t: 11.3, p: V(44, 100, 118), a: V(0, 0, 4), fov: 40 },
  ];
  const CHAVES: Record<Formato, Chave[]> = {
    celular: CEL,
    computador: CEL.map((c) => ({ t: c.t, a: c.a.clone(), p: c.a.clone().add(c.p.clone().sub(c.a).multiplyScalar(c.fov < 40 ? 1 : 1.12)), fov: c.fov < 40 ? c.fov * 0.72 : 32 })),
  };
  // Hermite com tangentes por diferença no tempo (velocidade contínua, sem paradas)
  function curva(ch: Chave[], t: number, campo: "p" | "a"): THREE.Vector3 {
    const n = ch.length;
    const tt = ((t % DURACAO) + DURACAO) % DURACAO;
    let i = n - 1;
    for (let k = 0; k < n; k++) if (ch[k].t <= tt) i = k;
    const tk = (k: number) => ch[((k % n) + n) % n].t + Math.floor(k / n) * DURACAO;
    const pk = (k: number) => ch[((k % n) + n) % n][campo];
    const t0 = tk(i);
    const t1 = tk(i + 1);
    const dur = t1 - t0;
    const tan = (k: number) => pk(k + 1).clone().sub(pk(k - 1)).divideScalar(tk(k + 1) - tk(k - 1));
    const m0 = tan(i).multiplyScalar(dur * 0.85);
    const m1 = tan(i + 1).multiplyScalar(dur * 0.85);
    const u = (tt - t0 + (tt < t0 ? DURACAO : 0)) / dur;
    const u2 = u * u;
    const u3 = u2 * u;
    return pk(i).clone().multiplyScalar(2 * u3 - 3 * u2 + 1)
      .add(m0.multiplyScalar(u3 - 2 * u2 + u))
      .add(pk(i + 1).clone().multiplyScalar(-2 * u3 + 3 * u2))
      .add(m1.multiplyScalar(u3 - u2));
  }
  function fovEm(ch: Chave[], t: number) {
    const n = ch.length;
    let i = n - 1;
    for (let k = 0; k < n; k++) if (ch[k].t <= t) i = k;
    const a = ch[i];
    const b = ch[(i + 1) % n];
    const t1 = b.t + (i + 1 >= n ? DURACAO : 0);
    return a.fov + (b.fov - a.fov) * suave(a.t, t1, t);
  }
  function posicionaCamera(t: number) {
    const ch = CHAVES[formato];
    camera.position.copy(curva(ch, t, "p"));
    camera.lookAt(curva(ch, t, "a"));
    camera.fov = fovEm(ch, t);
    // no computador o texto fica à esquerda: a ação vai para a direita do quadro
    if (formato === "computador") camera.setViewOffset(largura, altura, -largura * 0.15, 0, largura, altura);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    if (formato === "celular") {
      celular.position.set(0.1, 0.03, -0.62);
      celular.rotation.set(0.06, -0.32, 0.04);
    } else {
      celular.position.set(0.1, 0.02, -0.68);
      celular.rotation.set(0.05, -0.36, 0.03);
    }
  }

  // ---------------- pós-processamento
  const alvoRender = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: alta ? 8 : 4 });
  const composer = new EffectComposer(renderer, alvoRender);
  composer.addPass(new RenderPass(cena, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.6, 0.5, 0.85);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function redimensiona(w: number, h: number) {
    largura = w;
    altura = h;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  // ribbon de largura constante na tela, de um ponto do mundo até o celular
  const vCam = new THREE.Vector3();
  function linhaAte(m: THREE.Mesh, de: THREE.Vector3, ate: THREE.Vector3, prog: number) {
    const meio = de.clone().add(ate).multiplyScalar(0.5);
    meio.y += de.distanceTo(ate) * 0.12;
    const curvaL = new THREE.QuadraticBezierCurve3(de, meio, ate);
    const N = 60;
    const pos: number[] = [];
    const idx: number[] = [];
    const n = Math.max(2, Math.round(N * prog));
    camera.getWorldPosition(vCam);
    for (let i = 0; i < n; i++) {
      const u = (i / (N - 1)) * 1;
      const p = curvaL.getPoint(Math.min(1, u));
      const tg = curvaL.getTangent(Math.min(1, u));
      const vista = p.clone().sub(vCam);
      const w = vista.length() * 0.0022;
      const lado = tg.clone().cross(vista).normalize().multiplyScalar(w);
      pos.push(p.x + lado.x, p.y + lado.y, p.z + lado.z, p.x - lado.x, p.y - lado.y, p.z - lado.z);
      if (i > 0) {
        const a = (i - 1) * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    m.geometry.dispose();
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    m.geometry = g;
  }

  const tmpBox = new THREE.Box3();
  const tmpV = new THREE.Vector3();
  /** posiciona uma moldura em volta de um objeto (caixa no mundo), de frente para a câmera */
  function emVolta(mo: ReturnType<typeof cantos>, obj: THREE.Object3D | THREE.Box3, folga = 1.25) {
    const b = obj instanceof THREE.Box3 ? obj : tmpBox.setFromObject(obj);
    const c = b.getCenter(tmpV.clone());
    // tamanho aparente: projeta os 8 cantos no plano da câmera
    const q = camera.quaternion;
    const dx = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const dy = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    let xmin = Infinity, xmax = -Infinity, ymin = Infinity, ymax = -Infinity;
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
      const v = new THREE.Vector3(x, y, z).sub(c);
      const px = v.dot(dx);
      const py = v.dot(dy);
      xmin = Math.min(xmin, px); xmax = Math.max(xmax, px); ymin = Math.min(ymin, py); ymax = Math.max(ymax, py);
    }
    mo.g.position.copy(c).addScaledVector(dx, (xmin + xmax) / 2).addScaledVector(dy, (ymin + ymax) / 2);
    mo.g.quaternion.copy(q);
    const w = (xmax - xmin) * folga;
    const h = (ymax - ymin) * folga;
    const esp = Math.max(0.6, camera.position.distanceTo(c) / 18);
    mo.ajusta(w, h, esp);
  }

  // ---------------- estado no tempo
  const CAMS = [0.25, 0.45, 0.65, 0.85, 1.05];
  const fCruza = tCruzamento();
  const T_CERCA: [number, number] = [3.15, 5.75];
  const tCruza = T_CERCA[0] + fCruza * (T_CERCA[1] - T_CERCA[0]);
  const T_QUEDA_ANDA: [number, number] = [7.15, 8.55];
  const T_QUEDA: [number, number] = [8.55, 9.3];

  function desenha(t: number) {
    t = ((t % DURACAO) + DURACAO) % DURACAO;
    const fim = 1 - suave(12.35, 12.95, t);
    posicionaCamera(t);

    cams.forEach((c, i) => {
      const v = suave(CAMS[i], CAMS[i] + 0.35, t) * fim;
      c.led.emissiveIntensity = v * 10;
      c.setorMat.uniforms.uOpacidade.value = v;
      c.setor.scale.setScalar(0.15 + 0.85 * v);
    });
    const progresso = suave(0.3, 1.9, t);
    const alerta = suave(tCruza, tCruza + 0.3, t) * (1 - suave(9.6, 10.4, t));
    const brilhoFinal = suave(10.5, 11.4, t);
    for (const m of aneis) {
      m.uniforms.uProgresso.value = progresso;
      m.uniforms.uAlerta.value = alerta;
      m.uniforms.uOpacidade.value = fim * (1 + 0.6 * brilhoFinal);
    }
    campoMat.uniforms.uOpacidade.value = suave(1.4, 2.3, t) * fim * (0.7 + 0.9 * brilhoFinal);
    haloMat.uniforms.uOpacidade.value = Math.max(campoMat.uniforms.uOpacidade.value, progresso > 0 ? 0.35 * fim : 0);
    anel.visible = progresso > 0.001 && fim > 0.001;
    campo.visible = halo.visible = anel.visible;

    // carro
    const someCarro = (1 - suave(11.5, 12.2, t)) * suave(0.5, 1.0, t);
    const u = 1 - (1 - lim((t - 1.0) / 1.95)) ** 2.2;
    const pc = bez(u);
    const pc2 = bez(Math.min(1, u + 0.01));
    carroEv.position.set(pc.x, 0.1, pc.y);
    const ang = Math.atan2(pc2.x - pc.x, pc2.y - pc.y);
    if (u < 0.999) carroEv.rotation.y = ang;
    for (const m of carroMats) {
      m.transparent = someCarro < 0.999;
      m.opacity = someCarro;
    }
    carroEv.visible = someCarro > 0.01;
    luzFarol.intensity = 22 * someCarro;
    const vPlaca = suave(2.75, 3.0, t) * (1 - suave(4.3, 4.6, t));
    mPlaca.mat.opacity = vPlaca;
    mPlaca.g.visible = vPlaca > 0.01;
    if (mPlaca.g.visible) {
      carroEv.updateMatrixWorld(true);
      emVolta(mPlaca, carroEv, 1.12);
    }

    // pessoa que cruza a cerca digital
    const vCerca = suave(2.95, 3.35, t) * (1 - suave(11.5, 12.1, t));
    const ac = lim((t - T_CERCA[0]) / (T_CERCA[1] - T_CERCA[0]));
    const p1 = PESSOA_INI.clone().lerp(PESSOA_FIM, ac);
    pCerca.raiz.position.set(p1.x, 0.16, p1.z);
    pCerca.raiz.rotation.y = Math.atan2(PESSOA_FIM.x - PESSOA_INI.x, PESSOA_FIM.z - PESSOA_INI.z);
    if (ac > 0 && ac < 1) pCerca.anda(t * 7.2);
    else pCerca.parado(t);
    pCerca.raiz.visible = vCerca > 0.01;
    pCerca.opacidade(vCerca);
    const vmC = suave(tCruza + 0.05, tCruza + 0.35, t) * (1 - suave(6.35, 6.7, t));
    mCerca.mat.opacity = vmC;
    mCerca.g.visible = vmC > 0.01;
    if (mCerca.g.visible) emVolta(mCerca, pCerca.raiz, 1.3);

    // fumaça
    const someF = 1 - suave(10.8, 12.0, t);
    for (const f of fumaca) {
      const idade = t - f.nasce;
      const vida = 3.4;
      if (idade < 0 || idade > vida) {
        f.s.visible = false;
        continue;
      }
      const k = idade / vida;
      const base = FONTES[f.fonte];
      f.s.visible = true;
      f.s.position.set(base.x + f.dx * 1.6 + 3.2 * k * k + Math.sin(idade * 1.7 + f.giro) * 0.7, base.y + idade * (f.fonte ? 1.4 : 2.7), base.z + f.dz * 1.2 + 0.9 * k);
      const esc = (f.fonte ? 1.4 : 2.4) + k * 9;
      f.s.scale.set(esc, esc, 1);
      f.m.opacity = Math.min(1, idade / 0.3) * (1 - k) ** 1.1 * 0.8 * someF;
      f.m.rotation = f.giro + idade * 0.3;
    }
    const fogo = suave(6.3, 7.4, t) * someF;
    brasa.intensity = 11 * fogo * (0.85 + 0.15 * Math.sin(t * 17) * Math.sin(t * 7));
    frestaMat.emissiveIntensity = 3.5 * fogo;
    const vmF = suave(6.7, 7.0, t) * (1 - suave(8.3, 8.65, t));
    mFumaca.mat.opacity = vmF;
    mFumaca.g.visible = vmF > 0.01;
    if (mFumaca.g.visible) emVolta(mFumaca, new THREE.Box3(new THREE.Vector3(-22.5, 8.8, -14.5), new THREE.Vector3(-16, 15.5, -9.5)), 1.1);

    // pessoa que cai na entrada do prédio
    const vQ = suave(6.95, 7.3, t) * (1 - suave(11.5, 12.1, t));
    const aq = lim((t - T_QUEDA_ANDA[0]) / (T_QUEDA_ANDA[1] - T_QUEDA_ANDA[0]));
    const pq = QUEDA_INI.clone().lerp(QUEDA_PONTO, aq);
    pQueda.raiz.position.set(pq.x, 0.12, pq.z);
    pQueda.raiz.rotation.y = Math.atan2(QUEDA_PONTO.x - QUEDA_INI.x, QUEDA_PONTO.z - QUEDA_INI.z);
    const fq = lim((t - T_QUEDA[0]) / (T_QUEDA[1] - T_QUEDA[0]));
    if (fq > 0) pQueda.cai(fq);
    else pQueda.anda(t * 6.8, Math.min(1, aq * 6));
    pQueda.raiz.visible = vQ > 0.01;
    pQueda.opacidade(vQ);
    const vmQ = suave(9.0, 9.3, t) * (1 - suave(10.35, 10.7, t));
    mQueda.mat.opacity = vmQ;
    mQueda.g.visible = vmQ > 0.01;
    if (mQueda.g.visible) emVolta(mQueda, pQueda.raiz, 1.35);

    // fim: pontos acesos, linhas de luz e o celular com os avisos
    const vFim = suave(10.4, 10.9, t) * (1 - suave(12.3, 12.8, t));
    feixeMat.opacity = vFim * 0.55;
    for (const f of feixes) f.f.visible = f.anelP.visible = vFim > 0.01;
    const vCel = suave(10.45, 10.95, t) * (1 - suave(12.4, 12.85, t));
    celular.visible = vCel > 0.01;
    for (const m of celMats) m.opacity = vCel;
    celular.scale.setScalar(0.92 + 0.08 * vCel);
    linhaMat.opacity = vFim * 0.9;
    camera.updateMatrixWorld();
    const naTela = celular.localToWorld(new THREE.Vector3(-0.02, -0.055, 0));
    const dist = camera.position.distanceTo(new THREE.Vector3(0, 0, 0)) * 0.55;
    const alvoCel = camera.position.clone().add(naTela.sub(camera.position).normalize().multiplyScalar(dist));
    PONTOS.forEach((p, i) => {
      const pr = suave(10.65 + i * 0.22, 11.3 + i * 0.22, t);
      linhas[i].visible = vFim > 0.01 && pr > 0.01;
      if (linhas[i].visible) linhaAte(linhas[i], new THREE.Vector3(p.x, p.y + 6, p.z), alvoCel, pr);
    });
    if (celular.visible) desenhaTela([0, 1, 2, 3].map((i) => suave(11.05 + i * 0.22, 11.35 + i * 0.22, t)), brilhoFinal);

    composer.render();
  }

  /** Foto de câmera de segurança (seções da página): câmera fixa e pessoas posadas. */
  function foto(op2: { p: THREE.Vector3; a: THREE.Vector3; fov: number; t: number; exposicao?: number; pessoa?: { pos: THREE.Vector3; rumo: number; fase: number; quem: "cerca" | "queda" } }) {
    desenha(op2.t);
    camera.clearViewOffset();
    camera.position.copy(op2.p);
    camera.lookAt(op2.a);
    camera.fov = op2.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    celular.visible = false;
    for (const l of linhas) l.visible = false;
    for (const mo of [mPlaca, mCerca, mFumaca, mQueda]) mo.g.visible = false;
    let caixa2D: number[] | null = null;
    if (op2.pessoa) {
      const h = op2.pessoa.quem === "cerca" ? pCerca : pQueda;
      const outra = op2.pessoa.quem === "cerca" ? pQueda : pCerca;
      outra.raiz.visible = false;
      h.raiz.visible = true;
      h.opacidade(1);
      h.raiz.position.copy(op2.pessoa.pos);
      h.raiz.rotation.set(0, op2.pessoa.rumo, 0);
      h.anda(op2.pessoa.fase);
      h.raiz.updateMatrixWorld(true);
      // caixa na tela: cantos da caixa 3D do corpo projetados
      const pp = h.raiz.getWorldPosition(new THREE.Vector3());
      const esc = h.raiz.getWorldScale(new THREE.Vector3()).y;
      const bb = new THREE.Box3(new THREE.Vector3(pp.x - 0.4 * esc, pp.y, pp.z - 0.4 * esc), new THREE.Vector3(pp.x + 0.4 * esc, pp.y + 1.85 * esc, pp.z + 0.4 * esc));
      let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
      for (const cx of [bb.min.x, bb.max.x]) for (const cy of [bb.min.y, bb.max.y]) for (const cz of [bb.min.z, bb.max.z]) {
        const v = new THREE.Vector3(cx, cy, cz).project(camera);
        const sx = (v.x + 1) / 2;
        const sy = (1 - v.y) / 2;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      caixa2D = [x0, y0, x1, y1];
    }
    renderer.toneMappingExposure = op2.exposicao ?? 1.28;
    composer.render();
    renderer.toneMappingExposure = 1.28;
    return caixa2D;
  }

  return {
    redimensiona,
    desenha,
    foto,
    formato(f: Formato) {
      formato = f;
    },
  };
}
