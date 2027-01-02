'use client';

// Peças do modo Real/Teste. Nada aqui usa dado de exemplo.
import { useState } from 'react';
import { useModo, usePerfil } from '../Shell';
import { Pagina, Status } from '../ui';
import { pode, type ItemId } from '../perfis';
import { MOTIVOS_ERRADO } from '@/lib/fundac/cerca';
import { horaCurta, useSom, type AlertaReal } from './eventos';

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
/** Motivos de "Errado" próprios de fumaça e fogo (ajudam a ajustar a IA depois). */
export const MOTIVOS_ERRADO_FOGO = [
  ['vapor_comida', 'Vapor de comida'],
  ['churrasco_cozinha', 'Churrasco ou fogão (normal)'],
  ['luz_farol', 'Luz, farol ou LED'],
  ['por_do_sol', 'Pôr do sol ou reflexo'],
  ['roupa_objeto', 'Roupa ou objeto vermelho/laranja'],
  ['neblina_poeira', 'Neblina ou poeira'],
  ['outro', 'Outro'],
] as const;
const NOME_MOTIVO = { ...Object.fromEntries(MOTIVOS_ERRADO), ...Object.fromEntries(MOTIVOS_ERRADO_FOGO) } as Record<string, string>;
const AVISO_FOGO = 'Apoio à segurança. Não substitui alarme de incêndio, extintores nem brigada.';

const dataHora = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Recife', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
export const tempoTexto = (s: number | null | undefined) => {
  if (s == null) return '—';
  if (s < 60) return `${Math.round(s)} s`;
  const m = Math.floor(s / 60);
  return `${m} min ${Math.round(s - m * 60)} s`;
};

/** Botão do som discreto dos alertas (fica salvo neste navegador). */
export function BotaoSom() {
  const [ligado, alternar] = useSom();
  return <button type="button" className="fx-texto-btn fx-som" aria-pressed={ligado} onClick={alternar} title="Som discreto quando chega um alerta">{ligado ? 'Som ligado' : 'Som desligado'}</button>;
}

/** Alerta real: foto, câmera, área, data e hora, quanto tempo ficou; certo/errado (com motivo) e ocorrência. */
export function CartaoAlerta({ a, aoMudar, compacto }: { a: AlertaReal; aoMudar: () => void; compacto?: boolean }) {
  const perfil = usePerfil();
  const podeMarcar = pode(perfil, 'alertas');
  const [foto, setFoto] = useState(false);
  const [clipe, setClipe] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [motivos, setMotivos] = useState(false);
  const [aviso, setAviso] = useState('');
  const agir = async (url: string, corpo: unknown, ok?: string) => {
    setOcupado(true);
    setErro('');
    const j = await api(url, 'POST', corpo);
    setOcupado(false);
    if (j.erro) setErro(j.erro);
    else {
      setMotivos(false);
      if (ok) setAviso(ok);
      aoMudar();
    }
  };
  const cerca = a.tipo === 'Cerca digital';
  const placa = a.tipo === 'Placa em atenção' && a.objeto?.veiculo_id ? a.objeto : null;
  const aindaDentro = cerca && !a.saiu_em;
  const fogo = a.tipo === 'Fumaça e fogo';
  const oQue = a.objeto?.fogo && a.objeto?.fumaca ? 'fogo e fumaça' : a.objeto?.fogo ? 'fogo' : 'fumaça';
  const rotuloFogo = a.status === 'aberto' ? `Possível ${oQue}` : a.status === 'descartado' ? `Não era ${oQue} (marcado como errado)` : `${oQue[0].toUpperCase()}${oQue.slice(1)} confirmado pelo operador`;
  const fotoSrc = `/api/fundac/alertas/${a.id}/foto${fogo && a.atualizado_em ? `?v=${encodeURIComponent(a.atualizado_em)}` : ''}`;
  const motivosLista = fogo ? MOTIVOS_ERRADO_FOGO : MOTIVOS_ERRADO;
  return (
    <div className={`fx-alerta-real${a.status !== 'aberto' ? ' feito' : ''}${compacto ? ' compacto' : ''}${fogo ? ' fogo' : ''}`} style={{ ['--g' as string]: `var(--${a.gravidade})` }}>
      <button type="button" className="miniatura" onClick={() => setFoto(true)} aria-label="Ver foto do alerta">
        {/* eslint-disable-next-line @next/next/no-img-element -- foto do alerta (só para quem está logado) */}
        <img src={fotoSrc} alt="" loading="lazy" />
      </button>
      <div className="corpo">
        <div className="l1">
          <span className="tipo">{fogo ? rotuloFogo : a.tipo}{a.area ? ` · ${a.area}` : ''}</span>
          <span className="hora num">{horaCurta(a.criado_em)}</span>
        </div>
        {!fogo && <div className="l2">{a.descricao}</div>}
        <div className="l2 cam">{a.camera ?? 'Câmera apagada'}{a.teste ? ' · Vídeo de teste' : ''}</div>
        {placa && (
          <div className="l2 fx-alerta-placa">
            <span className={`fx-placa-estado ${placa.resultado === 'confirmada' ? 'alerta' : 'possivel'}`}>{placa.resultado === 'confirmada' ? 'Leitura confirmada' : 'Possível · não confirmada'}</span>
            {/* eslint-disable-next-line @next/next/no-img-element -- recorte da placa (só para quem está logado) */}
            <img src={`/api/fundac/veiculos/${placa.veiculo_id}/foto?tipo=placa`} alt={`Recorte da placa lida como ${placa.placa_lida || 'não legível'}`} loading="lazy" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
            <span className="num">Passou {a.entrou_em ? dataHora(a.entrou_em) : '—'}</span>
          </div>
        )}
        {fogo && (
          <div className="l2 cam num fx-alerta-fogo">
            Começou {a.entrou_em ? dataHora(a.entrou_em) : '—'} · {a.saiu_em ? `durou ${tempoTexto(a.duracao_s)}` : `continua (${tempoTexto(a.duracao_s)})`}
            {a.objeto?.cresceu && <strong> · aumentou</strong>}
            {a.tem_clipe && <> · <button type="button" className="fx-texto-btn" onClick={() => setClipe(true)}>Ver vídeo curto</button></>}
            <div className="fx-aviso-fogo">{AVISO_FOGO}{!compacto && ' Só avisa no painel: ninguém foi chamado e nenhuma sirene foi acionada.'}</div>
          </div>
        )}
        {cerca && (
          <div className="l2 cam num">
            Entrou {a.entrou_em ? dataHora(a.entrou_em) : '—'} · {aindaDentro ? 'ainda dentro, ' : 'ficou '}{tempoTexto(a.duracao_s)}
            {!compacto && a.espera_s != null && <> · aviso em {a.espera_s.toFixed(1)} s</>}
          </div>
        )}
        <div className="l3">
          <Status tom={a.status === 'aberto' ? a.gravidade : a.status === 'descartado' ? 'off' : 'ok'}>{NOME_STATUS[a.status]}</Status>
          {a.marcacao && <span className="marcado">{a.marcacao.motivo ? `${NOME_MOTIVO[a.marcacao.motivo] ?? a.marcacao.motivo} · ` : ''}por {a.marcacao.por ?? '—'} às {horaCurta(a.marcacao.em)}</span>}
          {podeMarcar && (
            <div className="fx-acoes-txt">
              <button type="button" className="forte" disabled={ocupado} title={fogo ? `Confirma que é ${oQue} de verdade` : undefined} onClick={() => agir(`/api/fundac/alertas/${a.id}/marcar`, { resultado: 'certo' })}>Certo</button>
              {placa
                ? <button type="button" disabled={ocupado} title="A placa da foto não é a da lista" onClick={() => agir(`/api/fundac/alertas/${a.id}/marcar`, { resultado: 'errado', motivo: 'outro' })}>Errado</button>
                : <button type="button" disabled={ocupado} aria-expanded={motivos} onClick={() => setMotivos((m) => !m)}>Errado</button>}
              {a.status !== 'acionado' && a.status !== 'descartado' && (
                <button type="button" disabled={ocupado} title="Só registra que a equipe foi acionada. Não liga nem manda mensagem." onClick={() => agir(`/api/fundac/alertas/${a.id}/status`, { status: 'acionado' })}>Acionado</button>
              )}
              {!a.ocorrencia_id && (
                <button type="button" disabled={ocupado} title="Avisa a equipe no painel. Nunca aciona a polícia sozinho." onClick={() => agir('/api/fundac/ocorrencias', { alertaId: a.id }, 'Ocorrência aberta. A equipe foi avisada no painel; ninguém de fora foi acionado.')}>Virar ocorrência</button>
              )}
              {a.ocorrencia_id && <span className="marcado">Ocorrência aberta</span>}
            </div>
          )}
        </div>
        {motivos && (
          <div className="fx-motivos" role="group" aria-label="Motivo do erro">
            <span>Por que está errado?</span>
            {motivosLista.map(([id, nome]) => (
              <button key={id} type="button" disabled={ocupado} onClick={() => agir(`/api/fundac/alertas/${a.id}/marcar`, { resultado: 'errado', motivo: id })}>{nome}</button>
            ))}
          </div>
        )}
        {aviso && <div className="fx-ok-real">{aviso}</div>}
        {erro && <div className="fx-erro-real">{erro}</div>}
      </div>
      {foto && (
        <div className="fx-foto-grande" role="dialog" aria-label="Foto do alerta" onClick={() => setFoto(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- foto do alerta */}
          <img src={fotoSrc} alt={`Foto do alerta: ${fogo ? rotuloFogo : a.descricao}`} />
          <span>Clique para fechar</span>
        </div>
      )}
      {clipe && (
        <div className="fx-foto-grande" role="dialog" aria-label="Vídeo curto do alerta" onClick={() => setClipe(false)}>
          <video src={`/api/fundac/alertas/${a.id}/clipe`} controls autoPlay muted playsInline loop onClick={(e) => e.stopPropagation()} />
          <span>Os segundos antes do aviso, com o local marcado. Clique fora para fechar.</span>
        </div>
      )}
    </div>
  );
}
