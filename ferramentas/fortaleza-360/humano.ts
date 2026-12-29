import * as THREE from "three";

/*
 * Pessoa 3D procedural para as cenas do Fortaleza 360: proporções reais
 * (1,75 m), roupa com volume (moletom com capuz, calça, tênis), articulações
 * (quadril, joelho, tornozelo, ombro, cotovelo) e poses de andar e de queda.
 * O capuz e a cabeça baixa deixam o rosto sempre fora de vista.
 * Origem no chão, entre os pés; a frente é +z.
 */

export type Roupa = { blusa: string; calca: string; tenis: string; pele?: string };

const tecido = (cor: string, brilho = 0.35) =>
  new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.88, metalness: 0, sheen: brilho, sheenRoughness: 0.7, sheenColor: new THREE.Color(cor).offsetHSL(0, -0.1, 0.25) });

/** Sólido de revolução a partir de um perfil [raio, altura] (de baixo para cima). */
function torneado(perfil: [number, number][], segs = 20) {
  const g = new THREE.LatheGeometry(perfil.map(([r, y]) => new THREE.Vector2(r, y)), segs);
  g.computeVertexNormals();
  return g;
}

function malha(g: THREE.BufferGeometry, m: THREE.Material) {
  const x = new THREE.Mesh(g, m);
  x.castShadow = true;
  x.receiveShadow = true;
  return x;
}

export type Humano = ReturnType<typeof criaHumano>;

export function criaHumano(roupa: Roupa) {
  const blusa = tecido(roupa.blusa);
  const calca = tecido(roupa.calca, 0.2);
  const tenis = new THREE.MeshStandardMaterial({ color: roupa.tenis, roughness: 0.6 });
  const sola = new THREE.MeshStandardMaterial({ color: "#e8e8e6", roughness: 0.7 });
  const pele = new THREE.MeshStandardMaterial({ color: roupa.pele ?? "#7a5c48", roughness: 0.75 });
  const sombraRosto = new THREE.MeshStandardMaterial({ color: "#07080a", roughness: 1 });
  const mats = [blusa, calca, tenis, sola, pele, sombraRosto];

  const raiz = new THREE.Group(); // nos pés; gira o corpo todo na queda
  const quadril = new THREE.Group();
  quadril.position.y = 0.94;
  raiz.add(quadril);

  // pelve (calça) e tronco (moletom), cortes elípticos
  const pelve = malha(torneado([[0.0, -0.1], [0.15, -0.09], [0.175, -0.02], [0.17, 0.08], [0.0, 0.1]]), calca);
  pelve.scale.set(1, 1, 0.68);
  quadril.add(pelve);
  const coluna = new THREE.Group();
  coluna.position.y = 0.06;
  quadril.add(coluna);
  const tronco = malha(
    torneado([[0.0, -0.02], [0.17, 0.0], [0.168, 0.08], [0.16, 0.18], [0.175, 0.3], [0.2, 0.38], [0.205, 0.43], [0.17, 0.48], [0.08, 0.51], [0.0, 0.52]]),
    blusa,
  );
  tronco.scale.set(1, 1, 0.62);
  coluna.add(tronco);
  // bolso canguru e barra do moletom (detalhe de volume)
  const barra = malha(new THREE.TorusGeometry(0.168, 0.018, 8, 28), blusa);
  barra.rotation.x = Math.PI / 2;
  barra.scale.set(1, 0.62, 1);
  barra.position.y = 0.01;
  coluna.add(barra);
  const bolso = malha(new THREE.BoxGeometry(0.2, 0.1, 0.03), blusa);
  bolso.position.set(0, 0.1, 0.105);
  coluna.add(bolso);

  // pescoço, cabeça e capuz
  const pescoco = new THREE.Group();
  pescoco.position.y = 0.5;
  coluna.add(pescoco);
  const pesc = malha(new THREE.CylinderGeometry(0.05, 0.055, 0.1, 12), pele);
  pesc.position.y = 0.04;
  pescoco.add(pesc);
  const cabeca = new THREE.Group();
  cabeca.position.y = 0.1;
  pescoco.add(cabeca);
  const cranio = malha(new THREE.SphereGeometry(0.095, 18, 14), pele);
  cranio.scale.set(0.92, 1.12, 1.02);
  cranio.position.y = 0.1;
  cabeca.add(cranio);
  const capuz = malha(new THREE.SphereGeometry(0.125, 20, 14, Math.PI * 0.62, Math.PI * 1.76, 0, Math.PI * 0.78), blusa);
  capuz.scale.set(0.95, 1.08, 1.12);
  capuz.position.set(0, 0.115, -0.012);
  cabeca.add(capuz);
  // abertura do capuz sempre na sombra (sem rosto)
  const vao = malha(new THREE.CircleGeometry(0.085, 16), sombraRosto);
  vao.scale.set(0.85, 1.1, 1);
  vao.position.set(0, 0.1, 0.095);
  cabeca.add(vao);

  // pernas
  const perna = (lado: number) => {
    const coxa = new THREE.Group();
    coxa.position.set(lado * 0.092, -0.04, 0);
    quadril.add(coxa);
    const coxaM = malha(torneado([[0.0, -0.42], [0.058, -0.41], [0.062, -0.3], [0.075, -0.14], [0.085, -0.02], [0.0, 0.02]]), calca);
    coxa.add(coxaM);
    const joelho = new THREE.Group();
    joelho.position.y = -0.41;
    coxa.add(joelho);
    const canela = malha(torneado([[0.0, -0.43], [0.045, -0.42], [0.05, -0.32], [0.06, -0.16], [0.06, -0.04], [0.0, 0.03]]), calca);
    joelho.add(canela);
    const tornozelo = new THREE.Group();
    tornozelo.position.y = -0.43;
    joelho.add(tornozelo);
    const pe = malha(new THREE.CapsuleGeometry(0.048, 0.17, 4, 10), tenis);
    pe.rotation.x = Math.PI / 2;
    pe.scale.set(1.05, 1, 0.8);
    pe.position.set(0, -0.045, 0.05);
    tornozelo.add(pe);
    const pSola = malha(new THREE.BoxGeometry(0.1, 0.022, 0.27), sola);
    pSola.position.set(0, -0.083, 0.05);
    tornozelo.add(pSola);
    return { coxa, joelho, tornozelo };
  };
  const pernaE = perna(-1);
  const pernaD = perna(1);

  // braços
  const braco = (lado: number) => {
    const ombro = new THREE.Group();
    ombro.position.set(lado * 0.19, 0.42, 0);
    coluna.add(ombro);
    const sup = malha(torneado([[0.0, -0.3], [0.045, -0.29], [0.05, -0.18], [0.058, -0.05], [0.055, 0.02], [0.0, 0.05]]), blusa);
    ombro.add(sup);
    const cotovelo = new THREE.Group();
    cotovelo.position.y = -0.29;
    ombro.add(cotovelo);
    const ante = malha(torneado([[0.0, -0.27], [0.04, -0.26], [0.042, -0.2], [0.048, -0.06], [0.046, 0.02], [0.0, 0.03]]), blusa);
    cotovelo.add(ante);
    const punho = malha(new THREE.TorusGeometry(0.04, 0.012, 6, 14), blusa);
    punho.rotation.x = Math.PI / 2;
    punho.position.y = -0.255;
    cotovelo.add(punho);
    const mao = malha(new THREE.CapsuleGeometry(0.034, 0.06, 4, 8), pele);
    mao.scale.set(0.8, 1, 1.15);
    mao.position.y = -0.31;
    cotovelo.add(mao);
    ombro.rotation.z = lado * 0.08;
    return { ombro, cotovelo };
  };
  const bracoE = braco(-1);
  const bracoD = braco(1);

  raiz.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });

  function zera() {
    raiz.rotation.set(0, 0, 0);
    raiz.position.y = 0;
    quadril.position.set(0, 0.94, 0);
    quadril.rotation.set(0, 0, 0);
    coluna.rotation.set(0, 0, 0);
    pescoco.rotation.set(0, 0, 0);
    cabeca.rotation.set(0.12, 0, 0); // cabeça levemente baixa
    for (const p of [pernaE, pernaD]) {
      p.coxa.rotation.set(0, 0, 0);
      p.joelho.rotation.set(0, 0, 0);
      p.tornozelo.rotation.set(0, 0, 0);
    }
    bracoE.ombro.rotation.set(0, 0, -0.08);
    bracoD.ombro.rotation.set(0, 0, 0.08);
    bracoE.cotovelo.rotation.set(0, 0, 0);
    bracoD.cotovelo.rotation.set(0, 0, 0);
  }

  /** Andar: fase em radianos (2π = dois passos). */
  function anda(fase: number, intensidade = 1) {
    zera();
    const s = Math.sin(fase);
    const c = Math.cos(fase);
    const k = intensidade;
    // coxas (negativo = para a frente)
    pernaE.coxa.rotation.x = -0.42 * s * k;
    pernaD.coxa.rotation.x = 0.42 * s * k;
    // joelho dobra mais na fase de balanço (perna indo à frente)
    pernaE.joelho.rotation.x = (0.08 + 0.62 * Math.max(0, c) ** 1.4) * k;
    pernaD.joelho.rotation.x = (0.08 + 0.62 * Math.max(0, -c) ** 1.4) * k;
    pernaE.tornozelo.rotation.x = (0.18 * s - 0.1 * Math.max(0, c)) * k;
    pernaD.tornozelo.rotation.x = (-0.18 * s - 0.1 * Math.max(0, -c)) * k;
    // braços opostos às pernas
    bracoE.ombro.rotation.x = 0.36 * s * k;
    bracoD.ombro.rotation.x = -0.36 * s * k;
    bracoE.cotovelo.rotation.x = -(0.25 + 0.22 * Math.max(0, -s)) * k;
    bracoD.cotovelo.rotation.x = -(0.25 + 0.22 * Math.max(0, s)) * k;
    // quadril sobe e desce, gira um pouco; tronco compensa
    quadril.position.y = 0.94 - 0.03 * k + 0.028 * Math.abs(c) * k;
    quadril.rotation.y = 0.12 * s * k;
    coluna.rotation.y = -0.16 * s * k;
    coluna.rotation.x = 0.06 * k;
    quadril.rotation.z = 0.03 * c * k;
  }

  /** De pé, parado (respiração leve). */
  function parado(t = 0) {
    zera();
    pernaE.coxa.rotation.z = 0.04;
    pernaD.coxa.rotation.z = -0.04;
    coluna.rotation.x = 0.03 + Math.sin(t * 2) * 0.01;
    bracoE.cotovelo.rotation.x = -0.15;
    bracoD.cotovelo.rotation.x = -0.15;
  }

  /**
   * Queda de lado: 0 = em pé, 1 = deitada. Joelhos cedem primeiro, depois o
   * corpo gira em torno dos pés, acelerando (gravidade), com um quique leve.
   */
  function cai(f: number) {
    zera();
    const cede = Math.min(1, f / 0.3);
    const gira = Math.min(1, Math.max(0, (f - 0.18) / 0.62));
    const g = gira * gira; // acelera
    const quique = f > 0.8 ? Math.sin(((f - 0.8) / 0.2) * Math.PI) * 0.05 * (1 - (f - 0.8) / 0.2) : 0;
    raiz.rotation.z = -(Math.PI / 2) * Math.min(1, g) + quique;
    raiz.position.y = 0.13 * g; // o corpo deitado repousa sobre o volume
    // joelhos e quadril dobram ao ceder e ficam um pouco dobrados no chão
    pernaE.coxa.rotation.x = -0.35 * cede - 0.25 * g;
    pernaD.coxa.rotation.x = -0.15 * cede + 0.05 * g;
    pernaE.joelho.rotation.x = 0.7 * cede + 0.2 * g;
    pernaD.joelho.rotation.x = 0.35 * cede;
    coluna.rotation.x = 0.2 * cede - 0.1 * g;
    // braços se abrem para amparar e ficam estendidos
    bracoE.ombro.rotation.z = -0.08 - 1.1 * g;
    bracoE.ombro.rotation.x = -0.6 * g;
    bracoD.ombro.rotation.z = 0.08 + 0.5 * cede;
    bracoD.ombro.rotation.x = -0.9 * g;
    bracoD.cotovelo.rotation.x = -0.8 * g;
    cabeca.rotation.x = 0.12 + 0.25 * g;
    cabeca.rotation.z = -0.3 * g;
  }

  function opacidade(o: number) {
    for (const m of mats) {
      m.transparent = o < 0.999;
      m.opacity = o;
    }
  }

  zera();
  return { raiz, anda, parado, cai, opacidade, mats };
}
