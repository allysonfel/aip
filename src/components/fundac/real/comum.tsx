'use client';

// Peças do modo Real/Teste. Nada aqui usa dado de exemplo.
import { useState } from 'react';
import { useModo, usePerfil } from '../Shell';
import { Pagina, Status } from '../ui';
import { pode, type ItemId } from '../perfis';
import { horaCurta, type AlertaReal } from './eventos';

export async function api<T = Record<string, unknown>>(url: string, metodo = 'GET', corpo?: unknown): Promise<T & { erro?: string }> {
  const r = await fetch(url, { method: metodo, headers: corpo ? { 'Content-Type': 'application/json' } : undefined, body: corpo ? JSON.stringify(corpo) : undefined, cache: 'no-store' });
  const j = (await r.json().catch(() => ({}))) as T & { erro?: string };
  if (!r.ok && !j.erro) (j as { erro?: string }).erro = `Erro ${r.status}`;
  return j;
}

/** Tela que ainda não está ligada a dados verdadeiros: no modo Real não mostra nada de exemplo. */
export function SemDadosReais({ titulo, item, texto }: { titulo: string; item: ItemId; texto?: string }) {
  const modo = useModo();
  return (
    <Pagina titulo={titulo} sub={modo === 'teste' ? 'Modo Teste' : 'Modo Real'} item={item}>
      <div className="fx-vazio-real">
        <strong>Ainda sem dados reais aqui.</strong>
        <p>{texto ?? 'Esta função ainda não está ligada às câmeras. No modo Real só aparecem dados verdadeiros; os exemplos ficam no modo Demonstração.'}</p>
      </div>
    </Pagina>
  );
}

const NOME_STATUS: Record<AlertaReal['status'], string> = { aberto: 'Aberto', confirmado: 'Certo', descartado: 'Errado', acionado: 'Acionado' };

/** Alerta real: foto, câmera, hora; botões certo/errado (salvam quem marcou, quando e a foto). */
export function CartaoAlerta({ a, aoMudar, compacto }: { a: AlertaReal; aoMudar: () => void; compacto?: boolean }) {
  const perfil = usePerfil();
  const podeMarcar = pode(perfil, 'alertas');
  const [foto, setFoto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const agir = async (url: string, corpo: unknown) => {
    setOcupado(true);
    setErro('');
    const j = await api(url, 'POST', corpo);
    setOcupado(false);
    if (j.erro) setErro(j.erro);
    else aoMudar();
  };
  return (
    <div className={`fx-alerta-real${a.status !== 'aberto' ? ' feito' : ''}${compacto ? ' compacto' : ''}`} style={{ ['--g' as string]: `var(--${a.gravidade})` }}>
      <button type="button" className="miniatura" onClick={() => setFoto(true)} aria-label="Ver foto do alerta">
        {/* eslint-disable-next-line @next/next/no-img-element -- foto do alerta (só para quem está logado) */}
        <img src={`/api/fundac/alertas/${a.id}/foto`} alt="" loading="lazy" />
      </button>
      <div className="corpo">
        <div className="l1">
          <span className="tipo">{a.tipo}</span>
          <span className="hora num">{horaCurta(a.criado_em)}</span>
        </div>
        <div className="l2">{a.descricao}</div>
        <div className="l2 cam">{a.camera ?? 'Câmera apagada'}{a.teste ? ' · Vídeo de teste' : ''}</div>
        <div className="l3">
          <Status tom={a.status === 'aberto' ? a.gravidade : a.status === 'descartado' ? 'off' : 'ok'}>{NOME_STATUS[a.status]}</Status>
          {a.marcacao && <span className="marcado">por {a.marcacao.por ?? '—'} às {horaCurta(a.marcacao.em)}</span>}
          {podeMarcar && (
            <div className="fx-acoes-txt">
              <button type="button" className="forte" disabled={ocupado} onClick={() => agir(`/api/fundac/alertas/${a.id}/marcar`, { resultado: 'certo' })}>Certo</button>
              <button type="button" disabled={ocupado} onClick={() => agir(`/api/fundac/alertas/${a.id}/marcar`, { resultado: 'errado' })}>Errado</button>
              {a.status !== 'acionado' && a.status !== 'descartado' && (
                <button type="button" disabled={ocupado} title="Só registra que a equipe foi acionada. Não liga nem manda mensagem." onClick={() => agir(`/api/fundac/alertas/${a.id}/status`, { status: 'acionado' })}>Acionado</button>
              )}
              {!compacto && <button type="button" disabled={ocupado} onClick={() => agir('/api/fundac/ocorrencias', { alertaId: a.id })}>Abrir ocorrência</button>}
            </div>
          )}
        </div>
        {erro && <div className="fx-erro-real">{erro}</div>}
      </div>
      {foto && (
        <div className="fx-foto-grande" role="dialog" aria-label="Foto do alerta" onClick={() => setFoto(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- foto do alerta */}
          <img src={`/api/fundac/alertas/${a.id}/foto`} alt={`Foto do alerta: ${a.descricao}`} />
          <span>Clique para fechar</span>
        </div>
      )}
    </div>
  );
}
