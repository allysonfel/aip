"use client";

import { useEffect, useRef, useState } from "react";
import type * as T from "three";
import { MAPA } from "./dados";
import { CENA } from "./cena";
import type { Camada } from "./Mapa";

/* Vista 3D interativa de Agrestina (three.js, carregado só quando a aba abre).
   Arrastar gira, roda do mouse aproxima, botão direito move; no celular,
   um dedo gira e a pinça aproxima. Quadras em volume (OpenStreetMap), anel e
   domo do cerco, câmeras e totens Atalaia posicionados na cena. */

const COR: Record<Camada, number> = {
  cerco: 0xff6343,
  centro: 0x5fd3ff,
  corredor: 0xe8eef2,
  predios: 0xffb547,
  pracas: 0x3ddc97,
  bairros: 0xa98bff,
  atalaias: 0xffffff,
};
const EXAGERO = 2.6; // altura das quadras exagerada para leitura
const CX = MAPA.w / 2;
const CY = MAPA.h / 2;
const INICIO = { pos: [-230, 600, 760] as const, alvo: [0, 0, 10] as const };

type Api = { recentra: () => void; camadas: (l: Record<Camada, boolean>) => void };

export function Cena3D({ ligada, ativo }: { ligada: Record<Camada, boolean>; ativo: boolean }) {
  const caixa = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const [estado, setEstado] = useState<"carregando" | "pronto" | "erro">("carregando");
  const [dica, setDica] = useState(true);
  const ligadaRef = useRef(ligada);
  const ativoRef = useRef(ativo);
  useEffect(() => {
    ativoRef.current = ativo;
  }, [ativo]);

  useEffect(() => {
    let cancelado = false;
    let limpar = () => {};
    (async () => {
      const THREE = await import("three");
      const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
      const { CSS2DRenderer, CSS2DObject } = await import("three/examples/jsm/renderers/CSS2DRenderer.js");
      const { mergeGeometries } = await import("three/examples/jsm/utils/BufferGeometryUtils.js");
      const el = caixa.current;
      if (cancelado || !el) return;

      let renderer: T.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
      } catch {
        setEstado("erro");
        return;
      }
      const reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setClearColor(0x050607, 1);
      renderer.domElement.className = "block h-full w-full";
      renderer.domElement.style.touchAction = "none";
      el.appendChild(renderer.domElement);

      const rotulos = new CSS2DRenderer();
      rotulos.domElement.className = "pointer-events-none absolute inset-0";
      el.appendChild(rotulos.domElement);

      const cena = new THREE.Scene();
      cena.fog = new THREE.Fog(0x050607, 900, 2100);
      const camera = new THREE.PerspectiveCamera(38, 1, 2, 4000);
      const estreito = el.clientWidth < 520;
      const posInicial = new THREE.Vector3(...INICIO.pos).multiplyScalar(estreito ? 0.78 : 1);
      camera.position.copy(posInicial);

      const controles = new OrbitControls(camera, renderer.domElement);
      controles.target.set(...INICIO.alvo);
      controles.enableDamping = true;
      controles.dampingFactor = 0.08;
      controles.minDistance = window.innerWidth < 640 ? 160 : 110;
      controles.maxDistance = 1250;
      controles.minPolarAngle = 0.12;
      controles.maxPolarAngle = 1.28;
      controles.zoomToCursor = true;
      controles.screenSpacePanning = false;
      controles.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
      controles.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
      controles.update();
      // não deixa o alvo sair da cidade
      const LIM_X = 330;
      const LIM_Z = 290;
      controles.addEventListener("change", () => {
        const t = controles.target;
        const x = Math.max(-LIM_X, Math.min(LIM_X, t.x));
        const z = Math.max(-LIM_Z, Math.min(LIM_Z, t.z));
        if (x !== t.x || z !== t.z || t.y !== 0) {
          camera.position.x += x - t.x;
          camera.position.z += z - t.z;
          camera.position.y -= t.y;
          t.set(x, 0, z);
        }
      });
      controles.addEventListener("start", () => setDica(false));

      // luzes
      cena.add(new THREE.AmbientLight(0xbfd8ff, 0.55));
      const sol = new THREE.DirectionalLight(0xffffff, 1.5);
      sol.position.set(-300, 520, 240);
      cena.add(sol);
      const contra = new THREE.DirectionalLight(0x5fd3ff, 0.35);
      contra.position.set(320, 200, -300);
      cena.add(contra);

      const P = (x: number, y: number) => new THREE.Vector3(x - CX, 0, y - CY);
      const forma = (fl: number[], furos: number[][] = []) => {
        const s = new THREE.Shape();
        for (let i = 0; i < fl.length; i += 2) (i ? s.lineTo : s.moveTo).call(s, fl[i] - CX, -(fl[i + 1] - CY));
        for (const f of furos) {
          const h = new THREE.Path();
          for (let i = 0; i < f.length; i += 2) (i ? h.lineTo : h.moveTo).call(h, f[i] - CX, -(f[i + 1] - CY));
          s.holes.push(h);
        }
        return s;
      };
      const chao = (fl: number[], cor: number, op: number, y: number) => {
        const g = new THREE.ShapeGeometry(forma(fl));
        g.rotateX(-Math.PI / 2);
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: op, depthWrite: false }));
        m.position.y = y;
        return m;
      };

      // chão, grade, área construída e parques
      const piso = new THREE.Mesh(new THREE.PlaneGeometry(MAPA.w * 2.2, MAPA.h * 2.2), new THREE.MeshBasicMaterial({ color: 0x07090b }));
      piso.rotation.x = -Math.PI / 2;
      piso.position.y = -0.4;
      cena.add(piso);
      const grade = new THREE.GridHelper(2000, 50, 0x5fd3ff, 0x5fd3ff);
      (grade.material as T.Material).transparent = true;
      (grade.material as T.Material).opacity = 0.05;
      grade.position.y = -0.3;
      cena.add(grade);
      cena.add(chao(CENA.area, 0xffffff, 0.035, -0.2));
      for (const p of CENA.parques) cena.add(chao(p, 0x3ddc97, 0.16, -0.1));

      // vias: faixas no chão
      const faixa = (linhas: number[][], larg: number, cor: number, op: number, y: number) => {
        const geos: T.BufferGeometry[] = [];
        for (const l of linhas) {
          const pos: number[] = [];
          const idx: number[] = [];
          const n = l.length / 2;
          for (let i = 0; i < n; i++) {
            const a = Math.max(0, i - 1);
            const b = Math.min(n - 1, i + 1);
            let dx = l[b * 2] - l[a * 2];
            let dz = l[b * 2 + 1] - l[a * 2 + 1];
            const L = Math.hypot(dx, dz) || 1;
            dx /= L;
            dz /= L;
            const x = l[i * 2] - CX;
            const z = l[i * 2 + 1] - CY;
            pos.push(x - dz * larg, y, z + dx * larg, x + dz * larg, y, z - dx * larg);
            if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
          g.setIndex(idx);
          geos.push(g);
        }
        const m = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshBasicMaterial({ color: cor, transparent: op < 1, opacity: op, side: THREE.DoubleSide, depthWrite: op >= 1 }));
        geos.forEach((g) => g.dispose());
        return m;
      };
      cena.add(faixa(CENA.vias.res, 0.45, 0xffffff, 0.2, 0.02));
      cena.add(faixa(CENA.vias.ter, 0.8, 0xffffff, 0.42, 0.04));
      cena.add(faixa(CENA.vias.pe, 1.3, 0xd9e2e8, 0.85, 0.06));
      cena.add(faixa(CENA.vias.br, 1.9, 0xffffff, 1, 0.08));

      // quadras em volume
      const blocos: T.BufferGeometry[] = [];
      for (const [h, ext, furos] of CENA.blocos) {
        const g = new THREE.ExtrudeGeometry(forma(ext, furos), { depth: Math.max(0.8, h * EXAGERO), bevelEnabled: false });
        g.rotateX(-Math.PI / 2);
        blocos.push(g);
      }
      const geoBlocos = mergeGeometries(blocos);
      blocos.forEach((g) => g.dispose());
      geoBlocos.computeVertexNormals();
      cena.add(new THREE.Mesh(geoBlocos, new THREE.MeshStandardMaterial({ color: 0x1c2733, roughness: 0.85, metalness: 0.1 })));
      const arestas = new THREE.LineSegments(new THREE.EdgesGeometry(geoBlocos, 35), new THREE.LineBasicMaterial({ color: 0x5fd3ff, transparent: true, opacity: 0.16 }));
      cena.add(arestas);
      // construções cadastradas no OpenStreetMap, em destaque
      const osm = CENA.predios.map((p) => {
        const g = new THREE.ExtrudeGeometry(forma(p), { depth: 3.4 * EXAGERO * CENA.m * 4, bevelEnabled: false });
        g.rotateX(-Math.PI / 2);
        return g;
      });
      if (osm.length) {
        const g = mergeGeometries(osm);
        osm.forEach((x) => x.dispose());
        cena.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x2c3a48, roughness: 0.7, emissive: 0x0b2733 })));
      }

      // camadas
      const grupos = {} as Record<Camada, T.Group>;
      (Object.keys(COR) as Camada[]).forEach((c) => {
        grupos[c] = new THREE.Group();
        cena.add(grupos[c]);
      });
      const animados: ((t: number) => void)[] = [];

      // cerco: anel no chão, parede de luz, domo e varredura
      const anel = CENA.cerco;
      const anelPts = [] as T.Vector3[];
      for (let i = 0; i < anel.length; i += 2) anelPts.push(P(anel[i], anel[i + 1]));
      grupos.cerco.add(faixa([anel], 1.1, 0x5fd3ff, 0.9, 0.12));
      {
        const pos: number[] = [];
        const alfa: number[] = [];
        const H = 16;
        for (const p of anelPts) {
          pos.push(p.x, 0, p.z, p.x, H, p.z);
          alfa.push(0.32, 0);
        }
        const idx: number[] = [];
        for (let i = 0; i < anelPts.length - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute("alfa", new THREE.Float32BufferAttribute(alfa, 1));
        g.setIndex(idx);
        const mat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          uniforms: { cor: { value: new THREE.Color(0x5fd3ff) } },
          vertexShader: "attribute float alfa; varying float vA; void main(){ vA=alfa; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
          fragmentShader: "uniform vec3 cor; varying float vA; void main(){ gl_FragColor=vec4(cor, vA); }",
        });
        grupos.cerco.add(new THREE.Mesh(g, mat));
      }
      // domo sobre o cerco
      const caixaCerco = new THREE.Box3().setFromPoints(anelPts);
      const centroDomo = caixaCerco.getCenter(new THREE.Vector3());
      const tam = caixaCerco.getSize(new THREE.Vector3());
      const domoGeo = new THREE.SphereGeometry(1, 48, 14, 0, Math.PI * 2, 0, Math.PI / 2);
      const domo = new THREE.Group();
      domo.add(new THREE.Mesh(domoGeo, new THREE.MeshBasicMaterial({ color: 0x5fd3ff, wireframe: true, transparent: true, opacity: 0.07, depthWrite: false })));
      domo.add(new THREE.Mesh(domoGeo, new THREE.MeshBasicMaterial({ color: 0x5fd3ff, transparent: true, opacity: 0.035, depthWrite: false, side: THREE.DoubleSide })));
      domo.scale.set(tam.x / 2 + 20, 120, tam.z / 2 + 20);
      domo.position.set(centroDomo.x, 0, centroDomo.z);
      grupos.cerco.add(domo);
      // varredura (radar) e ponto percorrendo o anel
      {
        const seg = 40;
        const abertura = 0.7;
        const pos = [0, 0.2, 0];
        const cor = [0.37, 0.83, 1, 0];
        for (let i = 0; i <= seg; i++) {
          const a = -abertura * (i / seg);
          pos.push(Math.cos(a), 0.2, Math.sin(a));
          const k = 1 - i / seg;
          cor.push(0.37, 0.83, 1, 0.22 * k);
        }
        const idx: number[] = [];
        for (let i = 1; i <= seg; i++) idx.push(0, i + 1, i);
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute("color", new THREE.Float32BufferAttribute(cor, 4));
        g.setIndex(idx);
        const radar = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
        radar.scale.set(tam.x / 2 + 10, 1, tam.z / 2 + 10);
        radar.position.set(centroDomo.x, 0, centroDomo.z);
        grupos.cerco.add(radar);
        const curva = new THREE.CatmullRomCurve3(anelPts, true);
        const ponto = new THREE.Mesh(new THREE.SphereGeometry(2.6, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        const halo = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 12), new THREE.MeshBasicMaterial({ color: 0x5fd3ff, transparent: true, opacity: 0.25, depthWrite: false }));
        grupos.cerco.add(ponto, halo);
        animados.push((t) => {
          radar.rotation.y = -t * 0.45;
          const q = curva.getPointAt((t / 14) % 1);
          ponto.position.set(q.x, 3, q.z);
          halo.position.copy(ponto.position);
        });
        if (reduz) {
          const q = curva.getPointAt(0.1);
          ponto.position.set(q.x, 3, q.z);
          halo.position.copy(ponto.position);
        }
      }

      // câmeras: haste, cabeça com forma da camada e cone de visão no chão
      const cabeca: Record<string, T.BufferGeometry> = {
        cerco: new THREE.BoxGeometry(5, 5, 5),
        centro: new THREE.SphereGeometry(2.9, 16, 12),
        corredor: new THREE.OctahedronGeometry(3.6),
        predios: new THREE.ConeGeometry(3.4, 5.2, 4),
        pracas: new THREE.TorusGeometry(2.6, 0.9, 8, 20),
        bairros: new THREE.SphereGeometry(2.6, 16, 12),
      };
      const haste = new THREE.CylinderGeometry(0.35, 0.35, 1, 6);
      const matHaste = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45 });
      const cone = (a: number, raio: number) => {
        const seg = 12;
        const ab = (35 * Math.PI) / 180;
        const rad = (a * Math.PI) / 180;
        const pos = [0, 0, 0];
        for (let i = 0; i <= seg; i++) {
          const t = rad - ab + (2 * ab * i) / seg;
          pos.push(Math.cos(t) * raio, 0, Math.sin(t) * raio);
        }
        const idx: number[] = [];
        for (let i = 1; i <= seg; i++) idx.push(0, i + 1, i);
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        g.setIndex(idx);
        return g;
      };
      for (const p of MAPA.pontos) {
        const c = p.c as Camada;
        const altura = c === "cerco" ? 15 : 11;
        const base = P(p.x, p.y);
        const h = new THREE.Mesh(haste, matHaste);
        h.scale.y = altura;
        h.position.set(base.x, altura / 2, base.z);
        const mc = new THREE.MeshBasicMaterial({ color: COR[c] });
        const k = new THREE.Mesh(cabeca[c], mc);
        k.position.set(base.x, altura + 2.5, base.z);
        const cv = new THREE.Mesh(cone(p.a, c === "cerco" ? 30 : 22), new THREE.MeshBasicMaterial({ color: COR[c], transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }));
        cv.position.set(base.x, 0.3, base.z);
        grupos[c].add(h, k, cv);
        if (c === "pracas") animados.push((t) => (k.rotation.y = t * 0.8));
      }

      // totens Atalaia: coluna branca, luzes azul e vermelha, onda no chão
      const coluna = new THREE.BoxGeometry(4.2, 24, 4.2);
      const matColuna = new THREE.MeshStandardMaterial({ color: 0xf2f5f7, roughness: 0.4, emissive: 0x222222 });
      const ondaGeo = new THREE.RingGeometry(0.85, 1, 48);
      ondaGeo.rotateX(-Math.PI / 2);
      MAPA.atalaias.forEach((a, i) => {
        const b = P(a.x, a.y);
        const col = new THREE.Mesh(coluna, matColuna);
        col.position.set(b.x, 12, b.z);
        const azul = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2, 4.6), new THREE.MeshBasicMaterial({ color: 0x3d8bff }));
        azul.position.set(b.x, 25, b.z);
        const verm = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2, 4.6), new THREE.MeshBasicMaterial({ color: 0xff3b3b }));
        verm.position.set(b.x, 27, b.z);
        const onda = new THREE.Mesh(ondaGeo, new THREE.MeshBasicMaterial({ color: 0x5fd3ff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
        onda.position.set(b.x, 0.4, b.z);
        onda.scale.setScalar(14);
        grupos.atalaias.add(col, azul, verm, onda);
        animados.push((t) => {
          const f = ((t + i * 0.37) % 2.4) / 2.4;
          onda.scale.setScalar(6 + f * 26);
          (onda.material as T.MeshBasicMaterial).opacity = 0.55 * (1 - f);
          const pisca = Math.floor((t + i * 0.2) * 2.5) % 2 === 0;
          (azul.material as T.MeshBasicMaterial).color.setHex(pisca ? 0x5fa8ff : 0x123266);
          (verm.material as T.MeshBasicMaterial).color.setHex(pisca ? 0x4a1010 : 0xff4a4a);
        });
      });

      // rótulos: rodovias e marcos
      const rotulo = (txt: string, x: number, y: number, alt: number, escudo: boolean, soDesktop = false) => {
        const d = document.createElement("span");
        d.textContent = txt;
        d.className = escudo
          ? "ag-mono whitespace-nowrap border border-white/70 bg-[#050607]/85 px-1 py-px text-[0.5rem] text-white sm:px-1.5 sm:py-0.5 sm:text-[0.6rem]"
          : `ag-mono whitespace-nowrap text-[0.5rem] text-white/85 [text-shadow:0_0_6px_#050607,0_0_3px_#050607] sm:text-[0.6rem] ${soDesktop ? "hidden sm:inline" : ""}`;
        const o = new CSS2DObject(d);
        const b = P(x, y);
        o.position.set(b.x, alt, b.z);
        cena.add(o);
      };
      for (const r of MAPA.rotulos) rotulo(r.t, r.x, r.y, 2, true);
      for (const r of MAPA.marcos) rotulo(r.t.toUpperCase(), r.x, r.y + (r.t === "Praça Padre Cícero" ? -20 : 14), 22, false, r.t !== "Centro");

      // tamanho
      const ajusta = () => {
        const w = el.clientWidth;
        const h = el.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h, false);
        rotulos.setSize(w, h);
        camera.aspect = w / h;
        // em telas estreitas, afasta para caber a cidade
        camera.fov = w < 520 ? 48 : 38;
        camera.updateProjectionMatrix();
      };
      const ro = new ResizeObserver(ajusta);
      ro.observe(el);
      ajusta();

      // laço: só desenha com a aba aberta e o mapa na tela
      let visivel = true;
      const io = new IntersectionObserver(([e]) => (visivel = e.isIntersecting));
      io.observe(el);
      let recentra: { t0: number; p0: T.Vector3; a0: T.Vector3 } | null = null;
      let raf = 0;
      const quadro = () => {
        raf = requestAnimationFrame(quadro);
        if (!visivel || !ativoRef.current) return;
        const t = performance.now() / 1000;
        if (recentra) {
          const k = Math.min(1, (performance.now() - recentra.t0) / 700);
          const e = 1 - Math.pow(1 - k, 3);
          camera.position.lerpVectors(recentra.p0, posInicial, e);
          controles.target.lerpVectors(recentra.a0, new THREE.Vector3(...INICIO.alvo), e);
          if (k === 1) recentra = null;
        }
        if (!reduz) animados.forEach((f) => f(t));
        controles.update();
        renderer.render(cena, camera);
        rotulos.render(cena, camera);
      };
      quadro();

      api.current = {
        recentra: () => (recentra = { t0: performance.now(), p0: camera.position.clone(), a0: controles.target.clone() }),
        camadas: (l) => (Object.keys(grupos) as Camada[]).forEach((c) => (grupos[c].visible = l[c])),
      };
      api.current.camadas(ligadaRef.current);
      setEstado("pronto");

      limpar = () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
        io.disconnect();
        controles.dispose();
        cena.traverse((o) => {
          const m = o as T.Mesh;
          m.geometry?.dispose?.();
          const mat = m.material as T.Material | T.Material[] | undefined;
          (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose());
        });
        renderer.dispose();
        renderer.domElement.remove();
        rotulos.domElement.remove();
      };
    })().catch(() => !cancelado && setEstado("erro"));
    return () => {
      cancelado = true;
      limpar();
      api.current = null;
    };
  }, []);

  useEffect(() => {
    ligadaRef.current = ligada;
    api.current?.camadas(ligada);
  }, [ligada]);

  return (
    <div className="relative w-full" style={{ aspectRatio: `${MAPA.w} / ${MAPA.h}` }}>
      <div ref={caixa} className="absolute inset-0 overflow-hidden" role="img" aria-label="Vista 3D interativa de Agrestina com as quadras em volume, o domo do cerco, as 70 câmeras com IA e os 8 totens Atalaia" />
      {estado === "carregando" && <p className="ag-mono pointer-events-none absolute inset-0 grid place-items-center text-[0.66rem] text-white/50">Carregando a vista 3D…</p>}
      {estado === "erro" && (
        <p className="absolute inset-0 grid place-items-center px-6 text-center text-[0.8rem] text-white/60">Este aparelho não conseguiu abrir a vista 3D. Use o Mapa 2D.</p>
      )}
      {estado === "pronto" && (
        <>
          <button type="button" onClick={() => api.current?.recentra()} className="df-botao absolute bottom-3 right-3 !px-3 !py-1.5 !text-[0.6rem]">
            Recentralizar
          </button>
          <p className={`ag-mono pointer-events-none absolute bottom-3 left-3 max-w-[60%] text-[0.56rem] leading-relaxed text-white/60 transition-opacity duration-700 ${dica ? "opacity-100" : "opacity-0"}`}>
            <span className="hidden sm:inline">Arraste para girar · role para aproximar · botão direito move</span>
            <span className="sm:hidden">Arraste para girar · pinça para zoom</span>
          </p>
        </>
      )}
    </div>
  );
}
