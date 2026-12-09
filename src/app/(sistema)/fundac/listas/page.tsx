'use client';

// Listas (acesso restrito): Radar AIP e Lista negra Fundac. Sem fotos reais: o quadro fica vazio.
import { useState } from 'react';
import { IcCadeado, IcImagem } from '@/components/fundac/Icones';
import { Abas, Pagina } from '@/components/fundac/ui';
import { LISTA_NEGRA, RADAR_AIP } from '@/lib/fundac/dados';

type Aba = 'radar' | 'negra';

export default function Listas() {
  const [aba, setAba] = useState<Aba>('radar');
  const lista = aba === 'radar' ? RADAR_AIP : LISTA_NEGRA;
  return (
    <Pagina titulo="Listas" sub="Acesso restrito · cada consulta fica registrada" item="listas">
      <div className="fx-linha" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
        <Abas abas={[{ id: 'radar', nome: 'Radar AIP' }, { id: 'negra', nome: 'Lista negra Fundac' }]} ativa={aba} aoTrocar={setAba} />
        <span className="fx-rotulo" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><IcCadeado tamanho={13} /> Restrito ao perfil Admin</span>
      </div>
      <p style={{ color: 'var(--texto-2)', margin: '0 0 14px', fontSize: 13 }}>
        {aba === 'radar'
          ? 'Pessoas divulgadas oficialmente pela polícia. O aparecimento em qualquer câmera da feira gera alerta crítico.'
          : 'Pessoas com boletim de ocorrência registrado. O aparecimento em qualquer câmera da feira gera alerta alto.'}
      </p>
      <div className="fx-caixa">
        <table className="fx-tabela">
          <thead>
            <tr><th style={{ width: 72 }}>Foto</th><th>Identificação</th><th>Origem</th><th>Data de inclusão</th><th>Última aparição</th><th /></tr>
          </thead>
          <tbody>
            {lista.map((p) => (
              <tr key={p.id}>
                <td><div className="fx-foto"><IcImagem tamanho={18} /></div></td>
                <td><div className="cod">{p.id}</div><div style={{ color: 'var(--texto-2)' }}>{p.identificacao.split(' · ').slice(1).join(' · ')}</div></td>
                <td><div>{p.origem}</div><div style={{ color: 'var(--texto-3)', fontSize: 12 }}>{p.fonte}</div></td>
                <td className="num">{p.inclusao}</td>
                <td className="num">{p.ultima}</td>
                <td><div className="fx-acoes-txt"><button type="button">Ver histórico</button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="fx-linha" style={{ marginTop: 12 }}>
        <button type="button" className="fx-btn">Incluir registro</button>
        <span style={{ color: 'var(--texto-3)', fontSize: 12 }}>
          {aba === 'radar'
            ? 'Lista permanente, sem prazo de validade. Cada inclusão cita a fonte oficial da divulgação.'
            : 'Inclusões exigem o número do boletim de ocorrência e ficam no registro de auditoria.'}
        </span>
      </div>
    </Pagina>
  );
}
