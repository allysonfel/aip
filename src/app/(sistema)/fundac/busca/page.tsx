'use client';

// Busca: barra única com abas Pessoa (parte de cima, parte de baixo, acessórios), Veículo e Rastreio ao vivo (só Admin).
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

export default function Busca() {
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
        <button type="submit" className="fx-btn primario" style={{ height: 36 }}><IcBusca tamanho={14} /> Buscar</button>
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
        </>
      )}
      {ativa !== 'rastreio' && <div style={{ marginTop: 16 }}><SeletorPeriodo valor={periodo} aoMudar={setPeriodo} /></div>}
      <div style={{ marginTop: 20 }}>
        {ativa === 'rastreio' ? (
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 12 }}>
            <VideoVazio rotulo="Câmera atual" texto="Aguardando integração" />
            <div className="fx-caixa">
              <div className="fx-caixa-cab"><h2>Trajeto</h2></div>
              <div className="fx-caixa-corpo" style={{ color: 'var(--texto-3)' }}>Nenhum alvo em acompanhamento.</div>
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
