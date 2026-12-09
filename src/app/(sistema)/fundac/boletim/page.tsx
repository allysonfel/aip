'use client';

// Boletim AIP: notas de inteligência (cartões de exemplo).
import { Pagina } from '@/components/fundac/ui';
import { BOLETIM } from '@/lib/fundac/dados';

export default function Boletim() {
  return (
    <Pagina titulo="Boletim AIP" sub="Informações da região que podem afetar a feira · conteúdo de exemplo" item="boletim">
      <div className="fx-cards">
        {BOLETIM.map((b) => (
          <article key={b.titulo} className="fx-card">
            <div className="meta"><span>{b.fonte}</span><span className="num">{b.data}</span></div>
            <h3 className="tit">{b.titulo}</h3>
            <p>{b.resumo}</p>
          </article>
        ))}
      </div>
    </Pagina>
  );
}
