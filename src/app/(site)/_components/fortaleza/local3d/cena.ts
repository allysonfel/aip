import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

/*
 * Cena 3D do Fortaleza 360: um local à noite (prédio, galpão, muro, portão,
 * guarita, estacionamento com carros, ruas, postes e árvores), câmeras nos
 * cantos e no portão e o anel de proteção de 360 graus em volta.
 *
 * O mesmo módulo gera as imagens paradas (página inicial e abertura) e roda a
 * animação de /fortaleza-360. A história tem 12 s e é função só do tempo
 * (`estado`), então qualquer quadro pode ser desenhado isolado.
 */

export const CICLO = 12;
/** Momento em que o anel acabou de fechar: é o quadro da imagem parada. */
export const T_PROTEGIDO = 5.9;

const CIANO = new THREE.Color("#5fd3ff");
const ALERTA = new THREE.Color("#ffb03a");
const QUENTE = new THREE.Color("#ffc58a");

// Lote: 60 x 42 m, centro na origem, portão voltado para +z.
const LX = 28;
const LZ = 22;
const R = 38.5; // raio do anel
const MURO = 2.4;

export type Enquadramento = "abertura" | "inicio-largo" | "inicio-celular";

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

function pessoa(M: Mats) {
  const g = new THREE.Group();
  const tronco = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.6, 4, 10), M.pessoa);
  tronco.position.y = 1.18;
  const cabeca = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 10), M.pele);
  cabeca.position.y = 1.72;
  const capuz = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), M.pessoa);
  capuz.position.y = 1.74;
  const perna = new THREE.CapsuleGeometry(0.09, 0.62, 4, 8);
  perna.translate(0, -0.4, 0);
  const pe = new THREE.Mesh(perna, M.pessoa);
  const pd = new THREE.Mesh(perna, M.pessoa);
  pe.position.set(-0.1, 0.86, 0);
  pd.position.set(0.1, 0.86, 0);
  const braco = new THREE.CapsuleGeometry(0.06, 0.5, 4, 8);
  braco.translate(0, -0.3, 0);
  const be = new THREE.Mesh(braco, M.pessoa);
  const bd = new THREE.Mesh(braco, M.pessoa);
  be.position.set(-0.29, 1.45, 0);
  bd.position.set(0.29, 1.45, 0);
  g.add(tronco, cabeca, capuz, pe, pd, be, bd);
  g.traverse((o) => ((o as THREE.Mesh).isMesh ? (o.castShadow = true) : null));
  return { g, pe, pd, be, bd };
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

// --------------------------------------------------------------- história

const CAMS_LIGAM = [1.3, 1.75, 2.2, 2.65, 3.1];
const PESSOA_INI = new THREE.Vector3(-44, 0, 64);
const PESSOA_FIM = new THREE.Vector3(-17, 0, LZ + 1.2);
const T_ANDA = [5.9, 8.4] as const;

export function estado(t: number) {
  const tc = ((t % CICLO) + CICLO) % CICLO;
  const fimCiclo = 1 - suave(11, 11.9, tc);
  const cams = CAMS_LIGAM.map((a) => suave(a, a + 0.5, tc) * fimCiclo);
  const cones = CAMS_LIGAM.map((a) => suave(a + 0.15, a + 0.95, tc) * fimCiclo);
  const anel = suave(3.7, 5.3, tc);
  const campo = suave(4.9, 5.9, tc) * fimCiclo;
  const anda = lim((tc - T_ANDA[0]) / (T_ANDA[1] - T_ANDA[0]));
  const pessoaVis = suave(T_ANDA[0] - 0.2, T_ANDA[0] + 0.5, tc) * (1 - suave(10.2, 10.9, tc));
  // cruzamento do anel: quando a distância ao centro passa por R
  const p = PESSOA_INI.clone().lerp(PESSOA_FIM, anda);
  const cruzou = Math.hypot(p.x, p.z) < R && anda > 0;
  const tCruza = T_ANDA[0] + tCruzamento() * (T_ANDA[1] - T_ANDA[0]);
  const alerta = suave(tCruza, tCruza + 0.35, tc) * (1 - suave(9.7, 10.4, tc));
  const destaque = suave(tCruza + 0.25, tCruza + 0.6, tc) * (1 - suave(9.7, 10.3, tc));
  const celular = suave(tCruza + 0.7, tCruza + 1.1, tc) * (1 - suave(9.9, 10.4, tc));
  // aproximação suave da câmera da cena durante o alerta
  const aproxima = suave(6.2, 8.2, tc) * (1 - suave(9.8, 11.6, tc));
  return { tc, aproxima, cams, cones, anel, campo: campo, anelOpac: fimCiclo, anda, pessoaVis, cruzou, alerta, destaque, celular, andando: anda > 0 && anda < 1 };
}

function tCruzamento() {
  // fração do caminho em que |p| = R (busca simples)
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

// -------------------------------------------------------------- montagem

export type Opcoes = { qualidade?: "alta" | "normal"; enquadramento?: Enquadramento; pixelRatio?: number };

export function criaCena(canvas: HTMLCanvasElement, op: Opcoes = {}) {
  const alta = op.qualidade === "alta";
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: alta, powerPreference: "high-performance" });
  renderer.setPixelRatio(op.pixelRatio ?? Math.min(1.75, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const cena = new THREE.Scene();
  const fundo = new THREE.Color("#04070b");
  cena.background = fundo;
  cena.fog = new THREE.FogExp2(fundo, 0.0036);

  const M = materiais();
  const rnd = aleatorio(42);

  // luz ambiente noturna + lua
  cena.add(new THREE.HemisphereLight("#22324a", "#050608", 0.42));
  const lua = new THREE.DirectionalLight("#8fa9d0", 0.7);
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
  const camPessoa = cams[0];
  const alvoOriginal = camPessoa.alvo.clone();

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

  // ---------------- pessoa e destaque
  const P = pessoa(M);
  const ESC_PESSOA = 2.2; // um pouco maior que o real, para ser lida de longe
  P.g.scale.setScalar(ESC_PESSOA);
  cena.add(P.g);
  const direcao = Math.atan2(PESSOA_FIM.x - PESSOA_INI.x, PESSOA_FIM.z - PESSOA_INI.z);
  P.g.rotation.y = direcao;
  const mold = moldura();
  cena.add(mold.g);
  const visadaMat = new THREE.MeshBasicMaterial({ color: ALERTA.clone().multiplyScalar(1.6), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const visada = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 8, 1, true), visadaMat);
  visada.renderOrder = 9;
  cena.add(visada);
  const manchaMat = new THREE.MeshBasicMaterial({ map: manchaRadial("rgba(255,176,58,1)"), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const mancha = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), manchaMat);
  mancha.rotation.x = -Math.PI / 2;
  mancha.renderOrder = 2;
  cena.add(mancha);
  const pessoaMats = [M.pessoa, M.pele];
  for (const m of pessoaMats) m.transparent = true;

  // ---------------- câmera da cena
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 900);
  const alvo = new THREE.Vector3(0, 1, -1);
  let enquadramento: Enquadramento = op.enquadramento ?? "abertura";
  let largura = 1;
  let altura = 1;

  const alvoBase = alvo.clone();
  const alvoEvento = new THREE.Vector3(-14, 1, 14);
  function posicionaCamera(tAbs: number, aproxima = 0) {
    let raio = 178 * (1 - 0.36 * aproxima);
    alvo.copy(alvoBase).lerp(alvoEvento, aproxima);
    let elev = 0.62;
    let az = 0.5 + Math.sin((tAbs / 46) * Math.PI * 2) * 0.12;
    let fov = 30;
    if (enquadramento === "inicio-largo") {
      raio = 146;
      alvo.copy(alvoBase);
      elev = 0.52;
      az = 0.6;
      fov = 34;
    } else if (enquadramento === "inicio-celular") {
      raio = 176;
      alvo.copy(alvoBase);
      elev = 0.64;
      az = 0.55;
      fov = 31;
    }
    camera.fov = fov;
    camera.position.set(alvo.x + Math.sin(az) * Math.cos(elev) * raio, alvo.y + Math.sin(elev) * raio, alvo.z + Math.cos(az) * Math.cos(elev) * raio);
    camera.lookAt(alvo);
    if (enquadramento === "inicio-largo") camera.setViewOffset(largura, altura, -largura * 0.17, -altura * 0.01, largura, altura);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  // ---------------- pós-processamento
  const alvoRender = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: alta ? 8 : 4 });
  const composer = new EffectComposer(renderer, alvoRender);
  composer.addPass(new RenderPass(cena, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.75, 0.55, 0.82);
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

  const vTmp = new THREE.Vector3();
  function desenha(t: number, tAbs = t) {
    const e = estado(t);
    posicionaCamera(tAbs, e.aproxima);
    cams.forEach((c, i) => {
      c.led.emissiveIntensity = e.cams[i] * 10;
      c.setorMat.uniforms.uOpacidade.value = e.cones[i];
      c.setor.scale.setScalar(0.15 + 0.85 * e.cones[i]);
    });
    for (const m of aneis) {
      m.uniforms.uProgresso.value = e.anel;
      m.uniforms.uAlerta.value = e.alerta;
      m.uniforms.uOpacidade.value = e.anelOpac;
    }
    campoMat.uniforms.uOpacidade.value = e.campo;
    haloMat.uniforms.uOpacidade.value = Math.max(e.campo, e.anel > 0 ? 0.35 * e.anelOpac : 0);
    anel.visible = e.anel > 0.001 && e.anelOpac > 0.001;
    campo.visible = halo.visible = anel.visible;

    // pessoa
    const p = PESSOA_INI.clone().lerp(PESSOA_FIM, e.anda);
    P.g.position.set(p.x, 0.16, p.z);
    P.g.visible = e.pessoaVis > 0.01;
    for (const m of pessoaMats) m.opacity = e.pessoaVis;
    const passo = e.andando ? Math.sin(e.tc * 9) * 0.5 : 0;
    P.pe.rotation.x = passo;
    P.pd.rotation.x = -passo;
    P.be.rotation.x = -passo * 0.7;
    P.bd.rotation.x = passo * 0.7;

    // câmera mais próxima acompanha a pessoa e fica âmbar
    const foco = e.destaque;
    vTmp.copy(alvoOriginal).lerp(new THREE.Vector3(p.x, 0.8, p.z), foco);
    camPessoa.cabeca.lookAt(vTmp);
    const cor = CIANO.clone().lerp(ALERTA, e.alerta);
    const dirPessoa = Math.atan2(p.z - camPessoa.pos.z, p.x - camPessoa.pos.x);
    camPessoa.setor.rotation.z = -(camPessoa.dir + (dirPessoa - camPessoa.dir) * foco);
    camPessoa.setorMat.uniforms.uOpacidade.value = e.cones[0] * (1 + foco * 0.9);
    camPessoa.led.emissive.copy(cor);
    camPessoa.setorMat.uniforms.uCor.value.copy(cor);

    mold.mat.opacity = foco * e.pessoaVis;
    // linha da câmera até a pessoa
    const de = camPessoa.pos.clone().add(new THREE.Vector3(0, 0.1, 0));
    const ate = new THREE.Vector3(p.x, 1.1 * ESC_PESSOA, p.z);
    visada.position.copy(de).add(ate).multiplyScalar(0.5);
    visada.scale.set(1, de.distanceTo(ate), 1);
    visada.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ate.clone().sub(de).normalize());
    visadaMat.opacity = foco * e.pessoaVis * 0.8;
    visada.visible = visadaMat.opacity > 0.01;
    mancha.position.set(p.x, 0.2, p.z);
    manchaMat.opacity = foco * e.pessoaVis * 0.7;
    mancha.visible = manchaMat.opacity > 0.01;
    mold.g.visible = mold.mat.opacity > 0.01;
    mold.g.position.set(p.x, 1.15 * ESC_PESSOA + 0.16, p.z);
    mold.g.quaternion.copy(camera.quaternion);
    const s = 1 + (1 - suave(0, 1, foco)) * 0.6;
    mold.g.scale.setScalar(s * ESC_PESSOA);

    composer.render();
    return e;
  }

  function destroi() {
    composer.dispose();
    alvoRender.dispose();
    cena.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const x of mats) {
        for (const v of Object.values(x)) if (v instanceof THREE.Texture) v.dispose();
        x.dispose();
      }
    });
    renderer.dispose();
  }

  return {
    redimensiona,
    desenha,
    destroi,
    enquadra(e: Enquadramento) {
      enquadramento = e;
    },
  };
}
