'use client';

// Alertas (modo Real/Teste): só alertas verdadeiros do modo atual; chegam na hora, sem recarregar.
// Em cima, a qualidade da cerca digital por câmera e por área.
import { useCallback, useEffect, useState } from 'react';
import { MOTIVOS_ERRADO } from '@/lib/fundac/cerca';
import { useModo, usePerfil } from '../Shell';
import { pode } from '../perfis';
import { Caixa, Pagina } from '../ui';
import { api, BotaoSom, CartaoAlerta } from './comum';
import { buscarAlertas, useEvento, type AlertaReal } from './eventos';

const FILTROS = [['', 'Todos'], ['aberto', 'Abertos'], ['confirmado', 'Certos'], ['descartado', 'Errados'], ['acionado', 'Acionados']] as const;
const NOME_MOTIVO = Object.fromEntries(MOTIVOS_ERRADO) as Record<string, string>;

type Linha = { camera: string; camera_id: number | null; area_id: number | null; area: string; alertas: number; certos: number; errados: number; abertos: number; espera_media: number | null; espera_max: number | null; dentro_meta: number; perdidas: number };

function Qualidade({ versao }: { versao: number }) {
  const perfil = usePerfil();
  const podeAnotar = pode(perfil, 'alertas');
  const [d, setD] = useState<{ linhas: Linha[]; motivos: { area_id: number; motivo: string; n: number }[] } | null>(null);
  const carregar = useCallback(async () => {
    const j = await api<{ linhas: Linha[]; motivos: { area_id: number; motivo: string; n: number }[] }>('/api/fundac/qualidade');
    if (j.linhas) setD({ linhas: j.linhas, motivos: j.motivos });
  }, []);
  useEffect(() => { void carregar(); }, [carregar, versao]);
  if (!d || !d.linhas.length) return null;
  const perdida = async (l: Linha) => {
    if (!l.area_id) return;
    const obs = prompt(`Entrada que a IA perdeu na área "${l.area}". Observação (opcional):`);
    if (obs === null) return;
    await api('/api/fundac/perdidas', 'POST', { area_id: l.area_id, observacao: obs });
    void carregar();
  };
  return (
    <Caixa titulo="Qualidade da cerca digital">
      <div className="fx-tabela-rolavel">
        <table className="fx-tabela">
          <thead>
            <tr><th>Câmera</th><th>Área</th><th>Alertas</th><th>Certos</th><th>Errados</th><th>Sem marcar</th><th>Entradas perdidas</th><th>Aviso (média / máx.)</th><th>Até 5 s</th>{podeAnotar && <th />}</tr>
          </thead>
          <tbody>
            {d.linhas.map((l) => {
              const mot = d.motivos.filter((m) => m.area_id === l.area_id).map((m) => `${NOME_MOTIVO[m.motivo] ?? m.motivo} ${m.n}`).join(', ');
              return (
                <tr key={`${l.camera_id}-${l.area_id}`}>
                  <td>{l.camera}</td><td>{l.area}</td><td className="num">{l.alertas}</td><td className="num">{l.certos}</td>
                  <td className="num">{l.errados}{mot ? <span className="det"> ({mot})</span> : null}</td><td className="num">{l.abertos}</td><td className="num">{l.perdidas}</td>
                  <td className="num">{l.espera_media != null ? `${l.espera_media.toFixed(1)} s / ${l.espera_max?.toFixed(1)} s` : '—'}</td>
                  <td className="num">{l.alertas ? `${Math.round((100 * l.dentro_meta) / l.alertas)}%` : '—'}</td>
                  {podeAnotar && <td>{l.area_id && <button type="button" className="fx-texto-btn" onClick={() => perdida(l)}>Anotar entrada perdida</button>}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="det">Aviso = tempo entre a pessoa entrar na área e o alerta ser criado (meta: até 5 s, já contando o tempo mínimo dentro). Entradas perdidas são anotadas por quem conferiu o vídeo.</p>
    </Caixa>
  );
}

export function AlertasReal() {
  const modo = useModo();
  const [alertas, setAlertas] = useState<AlertaReal[] | null>(null);
  const [status, setStatus] = useState('');
  const [versao, setVersao] = useState(0);
  const carregar = useCallback(() => { void buscarAlertas(`limite=200${status ? `&status=${status}` : ''}`).then(setAlertas); setVersao((v) => v + 1); }, [status]);
  useEffect(carregar, [carregar]);
  useEvento((e) => { if (e.tipo === 'alerta' || e.tipo === 'alerta_atualizado') carregar(); });
  return (
    <Pagina titulo="Alertas" sub={`${modo === 'teste' ? 'Modo Teste · alertas dos vídeos de teste' : 'Modo Real'} · chegam na hora, sem recarregar`} item="alertas">
      <div className="fx-filtros-real" role="group" aria-label="Filtrar alertas">
        {FILTROS.map(([id, nome]) => (
          <button key={id} type="button" className={status === id ? 'ativo' : ''} aria-pressed={status === id} onClick={() => setStatus(id)}>{nome}</button>
        ))}
        <span className="fx-cab-dir"><BotaoSom /></span>
      </div>
      <Qualidade versao={versao} />
      {alertas === null ? <p className="det">Carregando…</p> : !alertas.length ? (
        <div className="fx-vazio-real"><strong>Nenhum alerta {modo === 'teste' ? 'de teste' : 'real'}.</strong><p>Quando a IA gerar um alerta, ele aparece aqui na hora, com a foto, a câmera e o horário.</p></div>
      ) : (
        <div className="fx-lista-alertas-real">{alertas.map((a) => <CartaoAlerta key={a.id} a={a} aoMudar={carregar} />)}</div>
      )}
      <p className="det" style={{ marginTop: 10 }}>Certo e Errado guardam quem marcou, quando e a foto, para ajustar a IA depois. Virar ocorrência só avisa a equipe no painel; o sistema nunca aciona a polícia sozinho. As fotos de alertas comuns são apagadas depois do prazo definido em Usuários e permissões; as de ocorrências abertas ficam.</p>
    </Pagina>
  );
}
