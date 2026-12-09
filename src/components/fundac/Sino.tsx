'use client';

// Sino de notificações da barra superior: contador quadrado e painel suspenso com as últimas notificações.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useNotificacoes } from './Shell';
import { IcSino } from './Icones';

const RECENTES = 6;

export function Sino() {
  const { notificacoes, marcarLida } = useNotificacoes();
  const [aberto, setAberto] = useState(false);
  const [todas, setTodas] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const naoLidas = notificacoes.filter((x) => !x.lida).length;

  // fecha ao clicar fora ou com Esc
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => { if (!raiz.current?.contains(e.target as Node)) setAberto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false); };
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc); };
  }, [aberto]);

  const lista = todas ? notificacoes : notificacoes.slice(0, RECENTES);
  return (
    <div className="fx-sino" ref={raiz}>
      <button
        type="button"
        className={`fx-sino-btn${aberto ? ' aberto' : ''}`}
        onClick={() => { setAberto((a) => !a); setTodas(false); }}
        aria-expanded={aberto}
        aria-haspopup="dialog"
        aria-label={naoLidas ? `Notificações: ${naoLidas} não lidas` : 'Notificações'}
      >
        <IcSino tamanho={19} />
        {naoLidas > 0 && <span className="contador num">{naoLidas}</span>}
      </button>
      {aberto && (
        <div className="fx-sino-painel" role="dialog" aria-label="Notificações">
          <div className="cab">
            <span>Notificações</span>
            <span className="fx-rotulo">{naoLidas ? `${naoLidas} não lidas` : 'Tudo lido'}</span>
          </div>
          <ul>
            {lista.map((x) => (
              <li key={x.id} className={x.lida ? 'lida' : ''}>
                <Link href={x.href} onClick={() => { marcarLida(x.id); setAberto(false); }}>
                  <i className="marca" aria-label={x.lida ? 'Lida' : 'Não lida'} />
                  <span className="corpo">
                    <span className={`tipo${x.tipo === 'Alerta crítico' ? ' critico' : ''}`}>{x.tipo}</span>
                    <span className="texto">{x.texto}</span>
                    <span className="local">{x.local}</span>
                  </span>
                  <span className="hora num">{x.hora}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="pe">
            <button type="button" onClick={() => marcarLida()} disabled={!naoLidas}>Marcar todas como lidas</button>
            {!todas && notificacoes.length > RECENTES ? (
              <button type="button" onClick={() => setTodas(true)}>Ver todas ({notificacoes.length})</button>
            ) : (
              <span className="fx-rotulo">{notificacoes.length} notificações</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
