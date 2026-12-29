// Gera a pessoa 3D em vista isométrica (fundo transparente) para as cenas da
// planta (iso/motor.tsx): mesma câmera da projeção p(x, y, z) do site.
import * as THREE from "three";
import { criaHumano } from "./humano";

declare global {
  interface Window {
    pronto: boolean;
    sprite: (o: { fase: number; parado: boolean; rumo: number; w: number; h: number }) => { url: string; pe: number[]; topo: number[] };
  }
}

const cv = document.getElementById("c") as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
r.setClearColor(0x000000, 0);
r.outputColorSpace = THREE.SRGBColorSpace;
r.toneMapping = THREE.ACESFilmicToneMapping;
r.toneMappingExposure = 1.45;
const cena = new THREE.Scene();
cena.add(new THREE.HemisphereLight("#cfe8ff", "#2a2a2e", 1.2));
const lua = new THREE.DirectionalLight("#ffffff", 2.2);
lua.position.set(3, 6, 4);
cena.add(lua);
const recorte = new THREE.DirectionalLight("#5fd3ff", 0.9);
recorte.position.set(-4, 3, -3);
cena.add(recorte);
const h = criaHumano({ blusa: "#3b4250", calca: "#1d2229", tenis: "#d9dadc" });
cena.add(h.raiz);
// câmera isométrica (elevação 35,26°, azimute 45°): tela x ∝ (x − z)
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
cam.position.set(10, 10, 10);
cam.lookAt(0, 0, 0);

window.sprite = ({ fase, parado, rumo, w, h: alt }) => {
  r.setSize(w, alt, false);
  const meiaAlt = 1.15; // metros de meia-altura do quadro
  const meiaLarg = (meiaAlt * w) / alt;
  cam.left = -meiaLarg;
  cam.right = meiaLarg;
  cam.top = meiaAlt;
  cam.bottom = -meiaAlt;
  // centraliza a pessoa (meio do corpo no centro do quadro)
  cam.position.set(10, 10 + 0.9, 10);
  cam.lookAt(0, 0.9, 0);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld(true);
  if (parado) h.parado(0.3);
  else h.anda(fase);
  h.raiz.rotation.y = rumo; // depois da pose (a pose zera a rotação da raiz)
  h.raiz.updateMatrixWorld(true);
  r.render(cena, cam);
  const proj = (v: THREE.Vector3) => {
    const q = v.clone().project(cam);
    return [(q.x + 1) / 2, (1 - q.y) / 2];
  };
  return { url: cv.toDataURL("image/png"), pe: proj(new THREE.Vector3(0, 0, 0)), topo: proj(new THREE.Vector3(0, 1.75, 0)) };
};
window.pronto = true;
