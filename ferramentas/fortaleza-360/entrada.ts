// Ponto de entrada do gerador (esbuild → página local aberta pelo Playwright).
import * as THREE from "three";
import { criaFilme, type Formato } from "./filme";
declare global {
  interface Window {
    pronto: boolean;
    quadro: (t: number, f: Formato, w: number, h: number, q?: number) => string;
    foto: (o: { w: number; h: number; p: number[]; a: number[]; fov: number; t: number; exposicao?: number; pessoa?: { pos: number[]; rumo: number; fase: number; quem: "cerca" | "queda" } }) => { url: string; caixa: number[] | null };
  }
}
let f: ReturnType<typeof criaFilme> | null = null;
const cv = () => document.getElementById("c") as HTMLCanvasElement;
const pega = () => (f ??= criaFilme(cv(), { qualidade: "alta", pixelRatio: 1 }));
window.quadro = (t, formato, w, h, q = 0.93) => {
  const x = pega();
  x.formato(formato);
  x.redimensiona(w, h);
  x.desenha(t);
  return cv().toDataURL("image/jpeg", q);
};
window.foto = (o) => {
  const x = pega();
  x.redimensiona(o.w, o.h);
  const V = (a: number[]) => new THREE.Vector3(a[0], a[1], a[2]);
  const caixa = x.foto({ p: V(o.p), a: V(o.a), fov: o.fov, t: o.t, exposicao: o.exposicao, pessoa: o.pessoa ? { pos: V(o.pessoa.pos), rumo: o.pessoa.rumo, fase: o.pessoa.fase, quem: o.pessoa.quem } : undefined });
  return { url: cv().toDataURL("image/jpeg", 0.93), caixa };
};
window.pronto = true;
