'use client';

// Usuários e permissões (modo Real): contas reais, perfis, prazo das fotos e histórico de quem fez o quê.
import { useCallback, useEffect, useState } from 'react';
import { Caixa, Pagina, Status } from '../ui';
import { api } from './comum';
import { horaCurta } from './eventos';

type U = { id: number; nome: string; login: string; perfil: 'operador' | 'admin' | 'gestor'; ativo: boolean; trocar_senha: boolean; ultimo_acesso: string | null };
type H = { id: number; acao: string; alvo: string | null; criado_em: string; usuario: string | null };
const PERFIS: [U['perfil'], string, string][] = [
  ['operador', 'Operador', 'Vê e marca alertas, vê câmeras, busca pela roupa e monta trajetos, cuida de ocorrências.'],
  ['admin', 'Administrador', 'Tudo: câmeras, vídeos, usuários, prazos, busca pela roupa, medida do servidor, histórico.'],
  ['gestor', 'Gestor FUNDAC', 'Vê o mapa e as ocorrências. Não vê imagens, alertas nem a busca.'],
];

export function UsuariosReal() {
  const [usuarios, setUsuarios] = useState<U[]>([]);
  const [hist, setHist] = useState<H[]>([]);
  const [dias, setDias] = useState<number | ''>('');
  const [diasBusca, setDiasBusca] = useState<number | ''>('');
  const [diasPlacas, setDiasPlacas] = useState<number | ''>('');
  const [novo, setNovo] = useState({ nome: '', login: '', perfil: 'operador' });
  const [msg, setMsg] = useState('');
  const carregar = useCallback(async () => {
    const [u, h, c] = await Promise.all([api<{ usuarios: U[] }>('/api/fundac/usuarios'), api<{ historico: H[] }>('/api/fundac/historico'), api<{ retencaoFotosDias: number; retencaoPessoasDias: number; retencaoVeiculosDias: number }>('/api/fundac/config')]);
    if (u.usuarios) setUsuarios(u.usuarios);
    if (h.historico) setHist(h.historico);
    if (c.retencaoFotosDias) setDias(c.retencaoFotosDias);
    if (c.retencaoPessoasDias) setDiasBusca(c.retencaoPessoasDias);
    if (c.retencaoVeiculosDias) setDiasPlacas(c.retencaoVeiculosDias);
  }, []);
  useEffect(() => { void carregar(); }, [carregar]);
  const criar = async () => {
    const j = await api<{ senhaProvisoria?: string }>('/api/fundac/usuarios', 'POST', novo);
    if (j.erro) { setMsg(j.erro); return; }
    setMsg(`Usuário criado. Senha provisória (aparece só agora; a pessoa troca no primeiro acesso): ${j.senhaProvisoria}`);
    setNovo({ nome: '', login: '', perfil: 'operador' });
    await carregar();
  };
  const alterar = async (u: U, corpo: Record<string, unknown>) => {
    const j = await api<{ senhaProvisoria?: string }>(`/api/fundac/usuarios/${u.id}`, 'PATCH', corpo);
    if (j.erro) setMsg(j.erro);
    else if (j.senhaProvisoria) setMsg(`Nova senha provisória de ${u.login} (aparece só agora): ${j.senhaProvisoria}`);
    await carregar();
  };
  const salvarDiasBusca = async () => { const j = await api('/api/fundac/config', 'PATCH', { retencaoPessoasDias: Number(diasBusca) }); setMsg(j.erro ?? 'Prazo da busca salvo.'); await carregar(); };
  const salvarDiasPlacas = async () => { const j = await api('/api/fundac/config', 'PATCH', { retencaoVeiculosDias: Number(diasPlacas) }); setMsg(j.erro ?? 'Prazo das placas salvo.'); await carregar(); };
  const salvarDias = async () => { const j = await api('/api/fundac/config', 'PATCH', { retencaoFotosDias: Number(dias) }); setMsg(j.erro ?? 'Prazo salvo.'); await carregar(); };
  return (
    <Pagina titulo="Usuários e permissões" sub="Modo Real · contas com senha protegida" item="usuarios">
      {msg && <div className="fx-aviso-real" role="status">{msg} <button type="button" className="fx-texto-btn" onClick={() => setMsg('')}>Fechar</button></div>}
      <Caixa titulo="Usuários">
        <table className="fx-tabela">
          <thead><tr><th>Nome</th><th>Usuário</th><th>Perfil</th><th>Último acesso</th><th>Situação</th><th /></tr></thead>
          <tbody>
            {usuarios.map((u) => (
              <tr key={u.id}>
                <td>{u.nome}</td><td>{u.login}</td>
                <td><select value={u.perfil} onChange={(e) => alterar(u, { perfil: e.target.value })} aria-label="Perfil">{PERFIS.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></td>
                <td className="num">{u.ultimo_acesso ? horaCurta(u.ultimo_acesso) : '—'}</td>
                <td><Status tom={u.ativo ? 'ok' : 'off'}>{u.ativo ? (u.trocar_senha ? 'Ativo · trocar senha' : 'Ativo') : 'Desativado'}</Status></td>
                <td className="fx-acoes-txt">
                  <button type="button" onClick={() => alterar(u, { ativo: !u.ativo })}>{u.ativo ? 'Desativar' : 'Ativar'}</button>
                  <button type="button" onClick={() => alterar(u, { redefinirSenha: true })}>Nova senha</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="fx-form-real">
          <h3>Novo usuário</h3>
          <div className="linha">
            <input placeholder="Nome" value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} />
            <input placeholder="Usuário (ex.: operador.joao)" value={novo.login} onChange={(e) => setNovo({ ...novo, login: e.target.value })} />
            <select value={novo.perfil} onChange={(e) => setNovo({ ...novo, perfil: e.target.value })} aria-label="Perfil">{PERFIS.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
          </div>
          <button type="button" className="fx-btn primario" onClick={criar}>Criar usuário</button>
        </div>
        <ul className="fx-perfis-real">{PERFIS.map(([id, n, d]) => <li key={id}><b>{n}:</b> {d}</li>)}</ul>
      </Caixa>
      <Caixa titulo="Fotos dos alertas">
        <div className="fx-form-real">
          <div className="linha">
            <label htmlFor="fx-dias">Apagar fotos de alertas comuns depois de</label>
            <input id="fx-dias" type="number" min={1} max={365} value={dias} onChange={(e) => setDias(e.target.value ? Number(e.target.value) : '')} style={{ maxWidth: 90 }} />
            <span>dias</span>
            <button type="button" className="fx-btn" onClick={salvarDias}>Salvar</button>
          </div>
          <p className="det">Fotos de alertas ligados a ocorrências que não foram encerradas ficam. As cópias das marcações certo/errado também ficam, para ajustar a IA.</p>
        </div>
      </Caixa>
      <Caixa titulo="Busca pela roupa">
        <div className="fx-form-real">
          <div className="linha">
            <label htmlFor="fx-dias-busca">Apagar as passagens de pessoas (fotos e cores) depois de</label>
            <input id="fx-dias-busca" type="number" min={1} max={90} value={diasBusca} onChange={(e) => setDiasBusca(e.target.value ? Number(e.target.value) : '')} style={{ maxWidth: 90 }} />
            <span>dias</span>
            <button type="button" className="fx-btn" onClick={salvarDiasBusca}>Salvar</button>
          </div>
          <p className="det">O motor apaga sozinho. O que virou ocorrência fica guardado. Cada busca fica no histórico com quem buscou, o quê e quando.</p>
        </div>
      </Caixa>
      <Caixa titulo="Leitura de placas">
        <div className="fx-form-real">
          <div className="linha">
            <label htmlFor="fx-dias-placas">Apagar as passagens de veículos (placa e fotos) depois de</label>
            <input id="fx-dias-placas" type="number" min={1} max={365} value={diasPlacas} onChange={(e) => setDiasPlacas(e.target.value ? Number(e.target.value) : '')} style={{ maxWidth: 90 }} />
            <span>dias</span>
            <button type="button" className="fx-btn" onClick={salvarDiasPlacas}>Salvar</button>
          </div>
          <p className="det">A placa serve só para a segurança da feira: o sistema não consulta dono, endereço nem nenhum serviço externo. O motor apaga sozinho; o que virou ocorrência fica guardado.</p>
        </div>
      </Caixa>
      <Caixa titulo="Histórico (quem fez o quê)">
        <table className="fx-tabela">
          <thead><tr><th>Quando</th><th>Quem</th><th>O quê</th><th>Em</th></tr></thead>
          <tbody>{hist.map((h) => <tr key={h.id}><td className="num">{horaCurta(h.criado_em)}</td><td>{h.usuario ?? 'sistema'}</td><td>{h.acao}</td><td>{h.alvo ?? ''}</td></tr>)}</tbody>
        </table>
      </Caixa>
    </Pagina>
  );
}
