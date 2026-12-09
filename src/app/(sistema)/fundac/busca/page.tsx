'use client';

// Busca: barra única com abas Pessoa (roupa/cor), Veículo (placa ou características) e Rastreio ao vivo (só Admin).
import { useState } from 'react';
import { usePerfil } from '@/components/fundac/Shell';
import { pode } from '@/components/fundac/perfis';
import { IcBusca } from '@/components/fundac/Icones';
import { Abas, Pagina, VideoVazio } from '@/components/fundac/ui';

type Aba = 'pessoa' | 'veiculo' | 'rastreio';
const CORES = ['Preto', 'Branco', 'Cinza', 'Azul', 'Vermelho', 'Verde', 'Amarelo', 'Estampado'];
const PECAS = ['Camisa', 'Camiseta', 'Calça', 'Bermuda', 'Vestido', 'Boné', 'Mochila'];
const TIPOS_V = ['Carro', 'Moto', 'Caminhão', 'Ônibus'];
const PERIODOS = ['Última hora', 'Hoje', 'Ontem', 'Últimos 7 dias'];

export default function Busca() {
  const perfil = usePerfil();
  const abas = [
    { id: 'pessoa' as const, nome: 'Pessoa' },
    { id: 'veiculo' as const, nome: 'Veículo' },
    ...(pode(perfil, 'rastreio') ? [{ id: 'rastreio' as const, nome: 'Rastreio ao vivo' }] : []),
  ];
  const [aba, setAba] = useState<Aba>('pessoa');
  const [sel, setSel] = useState<Record<string, boolean>>({});
  const [buscou, setBuscou] = useState(false);
  const alternar = (k: string) => setSel((s) => ({ ...s, [k]: !s[k] }));
  const placeholder = aba === 'pessoa' ? 'Descreva a pessoa: ex. camiseta vermelha, calça jeans, boné preto' : aba === 'veiculo' ? 'Placa (ex.: QYR4D21) ou características: ex. caminhão baú branco' : 'Código do alvo, placa ou descrição para acompanhar entre câmeras';
  const ativa = abas.some((a) => a.id === aba) ? aba : 'pessoa';

  const opcoes = (titulo: string, itens: string[], prefixo: string) => (
    <div style={{ marginTop: 14 }}>
      <div className="fx-rotulo" style={{ marginBottom: 6 }}>{titulo}</div>
      <div className="fx-filtros">
        {itens.map((c) => (
          <button key={c} type="button" className={sel[`${prefixo}${c}`] ? 'ativo' : ''} aria-pressed={!!sel[`${prefixo}${c}`]} onClick={() => alternar(`${prefixo}${c}`)}>{c}</button>
        ))}
      </div>
    </div>
  );

  return (
    <Pagina titulo="Busca" sub="Busca visual nas gravações e acompanhamento entre câmeras" item="busca">
      <Abas abas={abas} ativa={ativa} aoTrocar={(a) => { setAba(a); setBuscou(false); }} />
      <form className="fx-linha" onSubmit={(e) => { e.preventDefault(); setBuscou(true); }}>
        <input className="fx-entrada" style={{ flex: 1, height: 36 }} placeholder={placeholder} aria-label="Termo da busca" />
        <button type="submit" className="fx-btn primario" style={{ height: 36 }}><IcBusca tamanho={14} /> Buscar</button>
      </form>
      {ativa === 'pessoa' && (<>{opcoes('Cor da roupa', CORES, 'c-')}{opcoes('Peças', PECAS, 'p-')}</>)}
      {ativa === 'veiculo' && (<>{opcoes('Tipo', TIPOS_V, 'v-')}{opcoes('Cor', CORES.slice(0, 7), 'vc-')}</>)}
      {ativa !== 'rastreio' && opcoes('Período', PERIODOS, 't-')}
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
