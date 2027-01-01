'use client';

// Alertas (modo Real/Teste): só alertas verdadeiros do modo atual; chegam na hora, sem recarregar.
import { useCallback, useEffect, useState } from 'react';
import { useModo } from '../Shell';
import { Pagina } from '../ui';
import { CartaoAlerta } from './comum';
import { buscarAlertas, useEvento, type AlertaReal } from './eventos';

const FILTROS = [['', 'Todos'], ['aberto', 'Abertos'], ['confirmado', 'Certos'], ['descartado', 'Errados'], ['acionado', 'Acionados']] as const;

export function AlertasReal() {
  const modo = useModo();
  const [alertas, setAlertas] = useState<AlertaReal[] | null>(null);
  const [status, setStatus] = useState('');
  const carregar = useCallback(() => { void buscarAlertas(`limite=200${status ? `&status=${status}` : ''}`).then(setAlertas); }, [status]);
  useEffect(carregar, [carregar]);
  useEvento((e) => { if (e.tipo === 'alerta') carregar(); });
  return (
    <Pagina titulo="Alertas" sub={`${modo === 'teste' ? 'Modo Teste · alertas dos vídeos de teste' : 'Modo Real'} · chegam na hora, sem recarregar`} item="alertas">
      <div className="fx-filtros-real" role="group" aria-label="Filtrar alertas">
        {FILTROS.map(([id, nome]) => (
          <button key={id} type="button" className={status === id ? 'ativo' : ''} aria-pressed={status === id} onClick={() => setStatus(id)}>{nome}</button>
        ))}
      </div>
      {alertas === null ? <p className="det">Carregando…</p> : !alertas.length ? (
        <div className="fx-vazio-real"><strong>Nenhum alerta {modo === 'teste' ? 'de teste' : 'real'}.</strong><p>Quando a IA gerar um alerta, ele aparece aqui na hora, com a foto, a câmera e o horário.</p></div>
      ) : (
        <div className="fx-lista-alertas-real">{alertas.map((a) => <CartaoAlerta key={a.id} a={a} aoMudar={carregar} />)}</div>
      )}
      <p className="det" style={{ marginTop: 10 }}>Certo e Errado guardam quem marcou, quando e a foto, para ajustar a IA depois. As fotos de alertas comuns são apagadas depois do prazo definido em Usuários e permissões; as de ocorrências abertas ficam.</p>
    </Pagina>
  );
}
