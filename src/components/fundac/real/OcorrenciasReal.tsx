'use client';

import { useCallback, useEffect, useState } from 'react';
import { useModo, usePerfil } from '../Shell';
import { Pagina, Status } from '../ui';
import { api } from './comum';
import { horaCurta } from './eventos';

type Oc = { id: number; titulo: string; situacao: 'aberta' | 'em_analise' | 'encaminhada' | 'encerrada'; criado_em: string; criado_por: string | null; alertas: { id: number; tipo: string; descricao: string; criado_em: string }[] };
const SIT: [Oc['situacao'], string][] = [['aberta', 'Aberta'], ['em_analise', 'Em análise'], ['encaminhada', 'Encaminhada'], ['encerrada', 'Encerrada']];

export function OcorrenciasReal() {
  const modo = useModo();
  const perfil = usePerfil();
  const [lista, setLista] = useState<Oc[] | null>(null);
  const carregar = useCallback(async () => { const j = await api<{ ocorrencias: Oc[] }>('/api/fundac/ocorrencias'); if (j.ocorrencias) setLista(j.ocorrencias); }, []);
  useEffect(() => { void carregar(); }, [carregar]);
  const mudar = async (id: number, situacao: string) => { await api(`/api/fundac/ocorrencias/${id}`, 'PATCH', { situacao }); await carregar(); };
  return (
    <Pagina titulo="Ocorrências" sub={modo === 'teste' ? 'Modo Teste' : 'Modo Real'} item="ocorrencias">
      {lista === null ? <p className="det">Carregando…</p> : !lista.length ? (
        <div className="fx-vazio-real"><strong>Nenhuma ocorrência.</strong><p>Abra uma ocorrência a partir de um alerta. Enquanto ela não for encerrada, a foto do alerta não é apagada pelo prazo.</p></div>
      ) : (
        <table className="fx-tabela">
          <thead><tr><th>Ocorrência</th><th>Aberta em</th><th>Por</th><th>Situação</th></tr></thead>
          <tbody>
            {lista.map((o) => (
              <tr key={o.id}>
                <td>{o.titulo}<div className="det">{o.alertas.map((a) => `alerta ${a.id}`).join(', ')}</div></td>
                <td className="num">{horaCurta(o.criado_em)}</td>
                <td>{o.criado_por ?? '—'}</td>
                <td>
                  {perfil === 'gestor' ? <Status tom={o.situacao === 'encerrada' ? 'off' : 'ciano'}>{SIT.find((s) => s[0] === o.situacao)?.[1]}</Status> : (
                    <select value={o.situacao} onChange={(e) => mudar(o.id, e.target.value)} aria-label="Situação">{SIT.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Pagina>
  );
}
