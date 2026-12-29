import { LOTE, type Pt } from "./dados";
import { A, C, COR, Arvore, Caixa, Camera, Carro, CercaChao, CercaCortina, Chao, Cone, LinhaChao, LuzChao, Muro, Pessoa, PontoVulneravel, Poste, enquadrar, p, pts, ret } from "./motor";

/*
 * O local de exemplo: prédio com porta, muro em volta, portão, estacionamento,
 * área externa e a rua na frente. Usado na cerca digital e na montagem do
 * sistema. Cada camada pode ser ligada ou desligada.
 */

export const VIEWBOX_LOTE = enquadrar(
  [
    [-7, 44],
    [51, 44],
    [51, 33],
    [-7, 33],
    [0, 0, 6],
    [16, 4, 14],
    [44, 0, 6],
    [44, 32],
    [0, 32],
  ],
  2,
);

const CERCA = LOTE.cercas[0];
const PORTAO: [number, number] = [8, 14];
const CENTRAL: Pt = [16.4, 18.6];
const camera = (id: string) => LOTE.cameras.find((c) => c.id === id)!;

export type CamadasLote = {
  mapa?: boolean;
  cameras?: boolean;
  rede?: boolean;
  cones?: boolean;
  cerca?: boolean;
  rotulos?: boolean;
};

export default function CenaLote({
  id,
  camadas,
  pessoa,
  pessoaRotulo,
  ativos = [],
  alerta = false,
}: {
  id: string;
  camadas: CamadasLote;
  pessoa?: Pt | null;
  pessoaRotulo?: string;
  ativos?: string[];
  alerta?: boolean;
}) {
  const { mapa = false, cameras = true, rede = false, cones = true, cerca = true, rotulos = true } = camadas;
  const ativa = (cid: string) => ativos.includes(cid);
  const cam = (cid: string) => <Camera key={cid} cam={camera(cid)} ativo={ativa(cid)} rotulo={rotulos} visivel={cameras} />;
  const pessoaDentro = pessoa && pessoa[1] < 32.3;
  const detectada = !!pessoa && ativos.length > 0;
  const figura = pessoa && <Pessoa x={pessoa[0]} y={pessoa[1]} destaque={detectada} alerta={alerta} rotulo={pessoaRotulo} parado={id !== "cerca"} />;

  return (
    <g>
      {/* chão, rua e calçada */}
      <Chao contorno={ret(-40, -30, 90, 80)} fill={COR.chao} />
      <Chao contorno={ret(-30, 35, 80, 43)} fill={COR.rua} />
      <LinhaChao de={[-30, 39]} ate={[80, 39]} tracejado="2 2" cor="rgb(255 255 255 / 0.22)" largura={0.15} />
      <Chao contorno={ret(-30, 32.3, 80, 35)} fill={COR.calcada} />
      <Chao contorno={ret(PORTAO[0], 32.3, PORTAO[1], 35)} fill={COR.piso} />
      {/* terreno */}
      <Chao contorno={ret(0, 0, 44, 32)} fill={`url(#${id}-grama)`} />
      <Chao contorno={ret(8, 18, 31, 22.5)} fill={COR.piso} />
      <Chao contorno={ret(8, 22.5, 14, 32)} fill={COR.piso} />
      <Chao contorno={ret(30, 22, 43.5, 31)} fill={COR.rua} />
      {[31.5, 34.5, 37.5, 40.5].map((x) => (
        <LinhaChao key={x} de={[x, 23]} ate={[x, 29]} />
      ))}
      <LuzChao id={id} x={13} y={25} r={7} />
      <LuzChao id={id} x={38} y={26} r={7} />
      <LuzChao id={id} x={6} y={36} r={6} />
      <LuzChao id={id} x={30} y={36} r={6} />
      <LuzChao id={id} x={25} y={20} r={4} />

      {/* camada do projeto: planta técnica, perímetro e pontos vulneráveis */}
      <g className="f3-transicao" style={{ opacity: mapa ? 1 : 0, transition: "opacity 0.6s ease" }}>
        {Array.from({ length: 12 }, (_, i) => (
          <LinhaChao key={`gx${i}`} de={[i * 4, 0]} ate={[i * 4, 32]} cor="rgb(95 211 255 / 0.12)" largura={0.08} />
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <LinhaChao key={`gy${i}`} de={[0, i * 4]} ate={[44, i * 4]} cor="rgb(95 211 255 / 0.12)" largura={0.08} />
        ))}
        <Chao contorno={CERCA} fill="none" stroke={C} largura={0.18} tracejado="1.2 0.8" />
        <PontoVulneravel x={11} y={32} visivel={mapa} />
        <PontoVulneravel x={1.5} y={1.5} visivel={mapa} atraso={120} />
        <PontoVulneravel x={25} y={18.6} visivel={mapa} atraso={240} />
        <PontoVulneravel x={37} y={27} visivel={mapa} atraso={360} />
        <PontoVulneravel x={42.5} y={2} visivel={mapa} atraso={480} />
      </g>

      {/* campos de visão */}
      {LOTE.cameras.map((c) => (
        <Cone key={c.id} cena={id} cam={c} ativo={ativa(c.id)} aceso={cones} />
      ))}

      {/* rede: das câmeras até o rack no prédio */}
      <g className="f3-transicao" style={{ opacity: rede ? 1 : 0, transition: "opacity 0.6s ease" }}>
        {LOTE.cameras.map((c) => {
          const [x1, y1] = p(c.x, c.y);
          const [x2, y2] = p(CENTRAL[0], CENTRAL[1]);
          return <path key={c.id} d={`M${x1} ${y1}L${x2} ${y2}`} className="f3-fluxo" stroke={C} strokeOpacity="0.7" strokeWidth="0.16" fill="none" />;
        })}
        <ellipse cx={p(CENTRAL[0], CENTRAL[1])[0]} cy={p(CENTRAL[0], CENTRAL[1])[1]} rx="1.1" ry="0.6" fill={C} />
      </g>

      {cerca && <CercaChao contorno={CERCA} alerta={alerta} />}

      {/* muros do fundo */}
      <Muro de={[0, 0]} ate={[44, 0]} />
      <Muro de={[0, 0]} ate={[0, 32]} />
      {cam("01")}
      {cam("02")}
      <Arvore id={id} x={41} y={9} r={1.8} h={4.5} />

      {/* prédio */}
      <Caixa x={16} y={4} w={22} d={14} h={10} janelas={{ linhas: 3, colunas: 8, base: 1.4, passo: 3, acesas: 0.4, semente: 3 }} portas={[{ face: "y", de: 24, ate: 26.2, altura: 2.6 }]} />
      <Caixa x={23.4} y={18} w={3.4} d={1.4} h={0.2} z={3} tons={["#30353d", "#1c1f24", "#141619"]} />
      <Poste x={14.5} y={24} h={4.5} />
      {cam("06")}

      <Arvore id={id} x={4} y={6} r={1.9} h={4.6} />
      <Arvore id={id} x={4} y={15} r={1.7} h={4.2} />
      <Arvore id={id} x={4} y={24} r={1.8} h={4.4} />
      <Carro id={id} x={33} y={26} eixo="y" cor={1} />
      <Carro id={id} x={39} y={26} eixo="y" cor={2} />
      <Poste x={42} y={22} h={4.5} />
      {cam("07")}
      {cam("03")}

      {pessoaDentro && figura}

      {/* muros da frente, com o portão aberto */}
      <Muro de={[0, 32]} ate={[PORTAO[0], 32]} />
      <Muro de={[PORTAO[1], 32]} ate={[44, 32]} />
      <Muro de={[44, 0]} ate={[44, 32]} />
      <g>
        <Caixa x={PORTAO[1] + 0.2} y={31.2} w={6} d={0.12} h={2} tons={["#3a4048", "#2a2f36", "#1d2126"]} contorno={false} />
        {Array.from({ length: 10 }, (_, i) => {
          const [a, b] = p(PORTAO[1] + 0.5 + i * 0.6, 31.32);
          return <line key={i} x1={a} y1={b} x2={a} y2={b - 2} stroke="#0d0f12" strokeWidth="0.1" />;
        })}
      </g>
      {cam("04")}
      {cam("05")}

      <Arvore id={id} x={20} y={33.8} r={1.6} h={4.2} />
      <Arvore id={id} x={38} y={33.8} r={1.6} h={4.2} />
      <Poste x={6} y={34} />
      <Poste x={30} y={34} />

      {!pessoaDentro && figura}

      {cerca && <CercaCortina id={id} contorno={CERCA} alerta={alerta} />}
    </g>
  );
}

/** Ponto do portão na tela (para ligar o alerta ao celular, na montagem). */
export const PONTO_PORTAO = p(11, 32, 3);
export const PONTO_PESSOA_IA: Pt = [12.6, 27.2];
export { A, pts };
