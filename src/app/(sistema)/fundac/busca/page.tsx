'use client';

// Busca: barra única com abas Pessoa (parte de cima, parte de baixo, acessórios), Veículo e Rastreio ao vivo (só Admin).
import { BuscaReal } from '@/components/fundac/real/BuscaReal';
import { BuscaPlacas } from '@/components/fundac/real/PlacasReal';
import { useModo } from '@/components/fundac/Shell';
import { useState } from 'react';
import { usePerfil } from '@/components/fundac/Shell';
import { pode } from '@/components/fundac/perfis';
import { IcBusca } from '@/components/fundac/Icones';
import { Abas, PERIODO_VAZIO, Pagina, SeletorPeriodo, VideoVazio, type Periodo } from '@/components/fundac/ui';

type Aba = 'pessoa' | 'veiculo' | 'rastreio';
const CORES = ['Preto', 'Branco', 'Cinza', 'Azul', 'Vermelho', 'Verde', 'Amarelo', 'Marrom/Bege', 'Rosa', 'Estampado'];
const CIMA = ['Camisa', 'Camiseta', 'Regata', 'Blusa', 'Jaqueta', 'Sem camisa'];
const BAIXO = ['Calça', 'Bermuda/Short', 'Saia', 'Vestido'];
const ACESSORIOS = ['Boné', 'Chapéu', 'Mochila', 'Bolsa', 'Capacete'];
const TIPOS_V = ['Carro', 'Moto', 'Caminhão', 'Ônibus'];
const CORES_V = ['Preto', 'Branco', 'Cinza', 'Prata', 'Azul', 'Vermelho', 'Verde', 'Amarelo'];
const ACESSOS_V = ['Portão 11', 'Estacionamento', 'Avenida externa'];
// rastreio: trajeto de demonstração depois de iniciar
const TRAJETO = [
  { hora: '14:49:41', camera: 'P05-S', local: 'Portão 05 · dentro da feira' },
  { hora: '14:51:12', camera: 'T03-2', local: 'Transv. 3 · Rua 12' },
  { hora: '14:53:30', camera: 'C10-36', local: 'Rua 10 · Transv. 3–6' },
  { hora: '14:55:04', camera: 'T06-2', local: 'Transv. 6 · Rua 12' },
];
const PROXIMAS = [
  { camera: 'T06-3', local: 'Transv. 6 · Rua 20', chance: 'Provável' },
  { camera: 'C19-36', local: 'Rua 19 · Transv. 3–6', chance: 'Possível' },
  { camera: 'T09-2', local: 'Transv. 9 · Rua 12', chance: 'Possível' },
];

function BuscaDemo() {
  const perfil = usePerfil();
  const abas = [
    { id: 'pessoa' as const, nome: 'Pessoa' },
    { id: 'veiculo' as const, nome: 'Veículo' },
    ...(pode(perfil, 'rastreio') ? [{ id: 'rastreio' as const, nome: 'Rastreio ao vivo' }] : []),
  ];
  const [aba, setAba] = useState<Aba>('pessoa');
  // escolha única por grupo (tipo da parte de cima, cor da parte de cima…); acessórios aceitam vários
  const [unico, setUnico] = useState<Record<string, string>>({});
  const [acess, setAcess] = useState<Record<string, boolean>>({});
  const [periodo, setPeriodo] = useState<Periodo>(PERIODO_VAZIO);
  const [buscou, setBuscou] = useState(false);
  const placeholder = aba === 'pessoa' ? 'Descreva a pessoa: ex. camiseta vermelha, bermuda jeans azul, boné preto' : aba === 'veiculo' ? 'Placa (ex.: QYR4D21) ou características: ex. caminhão baú branco' : 'Código do alvo, placa ou descrição para acompanhar entre câmeras';
  const ativa = abas.some((a) => a.id === aba) ? aba : 'pessoa';

  const escolha = (grupo: string, itens: string[], rotulo?: string) => (
    <div>
      {rotulo && <div className="fx-rotulo" style={{ margin: '8px 0 6px', fontWeight: 500 }}>{rotulo}</div>}
      <div className="fx-filtros">
        {itens.map((c) => {
          const on = unico[grupo] === c;
          return <button key={c} type="button" className={on ? 'ativo' : ''} aria-pressed={on} onClick={() => setUnico((s) => ({ ...s, [grupo]: on ? '' : c }))}>{c}</button>;
        })}
      </div>
    </div>
  );
  const grupo = (titulo: string, children: React.ReactNode) => (
    <div style={{ marginTop: 16 }}>
      <div className="fx-rotulo" style={{ marginBottom: 6, color: 'var(--texto-2)' }}>{titulo}</div>
      {children}
    </div>
  );

  return (
    <Pagina titulo="Busca" sub="Busca visual nas gravações e acompanhamento entre câmeras" item="busca">
      <Abas abas={abas} ativa={ativa} aoTrocar={(a) => { setAba(a); setBuscou(false); }} />
      <form className="fx-linha" onSubmit={(e) => { e.preventDefault(); setBuscou(true); }}>
        <input className="fx-entrada" style={{ flex: 1, height: 36 }} placeholder={placeholder} aria-label="Termo da busca" />
        <button type="submit" className="fx-btn primario" style={{ height: 36 }}><IcBusca tamanho={14} /> {ativa === 'rastreio' ? 'Iniciar rastreio' : 'Buscar'}</button>
      </form>
      {ativa === 'pessoa' && (
        <>
          {grupo('Parte de cima', <>{escolha('cima-tipo', CIMA, 'Tipo')}{escolha('cima-cor', CORES, 'Cor')}</>)}
          {grupo('Parte de baixo', <>{escolha('baixo-tipo', BAIXO, 'Tipo')}{escolha('baixo-cor', CORES, 'Cor')}</>)}
          {grupo('Acessórios', (
            <div className="fx-filtros">
              {ACESSORIOS.map((c) => (
                <button key={c} type="button" className={acess[c] ? 'ativo' : ''} aria-pressed={!!acess[c]} onClick={() => setAcess((s) => ({ ...s, [c]: !s[c] }))}>{c}</button>
              ))}
            </div>
          ))}
        </>
      )}
      {ativa === 'veiculo' && (
        <>
          {grupo('Tipo', escolha('v-tipo', TIPOS_V))}
          {grupo('Cor', escolha('v-cor', CORES_V))}
          {grupo('Onde foi visto', escolha('v-acesso', ACESSOS_V))}
        </>
      )}
      {ativa !== 'rastreio' && <div style={{ marginTop: 16 }}><SeletorPeriodo valor={periodo} aoMudar={setPeriodo} /></div>}
      <div style={{ marginTop: 20 }}>
        {ativa === 'rastreio' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 340px', gap: 16, alignItems: 'start' }}>
            <div className="fx-rastreio-video">
              <VideoVazio rotulo={buscou ? `Câmera atual · ${TRAJETO[TRAJETO.length - 1].camera}` : 'Câmera atual'} texto={buscou ? 'Acompanhando alvo · aguardando integração do vídeo' : 'Informe o alvo e clique em Iniciar rastreio'} />
              <div className="fx-rotulo" style={{ margin: '14px 0 8px' }}>Próximas câmeras prováveis</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10 }}>
                {PROXIMAS.map((c) => (
                  <div key={c.camera} className="fx-cam">
                    <VideoVazio texto={buscou ? 'Aguardando integração' : '—'} />
                    <div className="info">
                      <div><div className="cod">{c.camera}</div><div className="local">{c.local}</div></div>
                      {buscou && <span className="fx-rotulo">{c.chance}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="fx-caixa">
              <div className="fx-caixa-cab">
                <h2>Trajeto</h2>
                {buscou && <span className="fx-status ciano"><i aria-hidden="true" />Ao vivo</span>}
              </div>
              <div className="fx-caixa-corpo">
                {buscou ? (
                  <>
                    <div style={{ fontSize: 12, color: 'var(--texto-2)', marginBottom: 12 }}>Alvo: camiseta vermelha, bermuda azul, boné · demonstração</div>
                    <ol className="fx-linha-tempo">
                      {TRAJETO.map((t, i) => (
                        <li key={t.hora} className={i === TRAJETO.length - 1 ? 'atual' : ''}>
                          <span className="num">{t.hora}</span>
                          <span><span className="cod">{t.camera}</span> · {t.local}</span>
                        </li>
                      ))}
                    </ol>
                    <div className="fx-linha" style={{ marginTop: 16 }}>
                      <button type="button" className="fx-btn">Abrir ocorrência</button>
                      <button type="button" className="fx-btn" onClick={() => setBuscou(false)}>Encerrar rastreio</button>
                    </div>
                  </>
                ) : (
                  <div style={{ color: 'var(--texto-3)', fontSize: 13 }}>Nenhum alvo em acompanhamento.</div>
                )}
              </div>
            </div>
          </div>
        ) : buscou ? (
          <div className="fx-vazio">Sem resultados: a busca ainda não está ligada às câmeras.</div>
        ) : (
          <div className="fx-vazio">Os resultados aparecem aqui, com a câmera, o horário e o trecho do vídeo.</div>
        )}
      </div>
    </Pagina>
  );
}

/** Real/Teste: busca pela roupa ou pela placa (etapa 4). */
function BuscaRealComPlaca() {
  const [aba, setAba] = useState<'roupa' | 'placa'>('roupa');
  const topo = (
    <div className="fx-filtros-real" role="group" aria-label="Tipo de busca" style={{ marginBottom: 12 }}>
      <button type="button" className={aba === 'roupa' ? 'ativo' : ''} aria-pressed={aba === 'roupa'} onClick={() => setAba('roupa')}>Pela roupa</button>
      <button type="button" className={aba === 'placa' ? 'ativo' : ''} aria-pressed={aba === 'placa'} onClick={() => setAba('placa')}>Pela placa</button>
    </div>
  );
  if (aba === 'roupa') return <BuscaReal topo={topo} />;
  return (
    <Pagina titulo="Busca" sub="Pela placa · só para a segurança da feira" item="busca">
      {topo}
      <BuscaPlacas inicial="nada" />
    </Pagina>
  );
}

/** Demonstração: dados de exemplo. Real/Teste: só dados verdadeiros (nunca se misturam). */
export default function BuscaPagina() {
  const modo = useModo();
  return modo === 'demo' ? <BuscaDemo /> : <BuscaRealComPlaca />;
}
