'use client';

// Usuários e permissões: contas da central e quadro de acesso por perfil.
import { UsuariosReal } from '@/components/fundac/real/UsuariosReal';
import { useModo } from '@/components/fundac/Shell';
import { Fragment } from 'react';
import { Caixa, Pagina, Status } from '@/components/fundac/ui';
import { pode, type ItemId, type PerfilId } from '@/components/fundac/perfis';
import { USUARIOS } from '@/lib/fundac/dados';

const COLUNAS: { id: PerfilId; nome: string }[] = [
  { id: 'operador', nome: 'Operador' },
  { id: 'admin', nome: 'Admin' },
  { id: 'gestor', nome: 'Gestor FUNDAC' },
];
const PAGINAS: { secao: string; itens: { id: ItemId; nome: string }[] }[] = [
  { secao: 'Operação', itens: [{ id: 'mapa', nome: 'Mapa tático' }, { id: 'indicadores', nome: 'Indicadores' }, { id: 'alertas', nome: 'Alertas' }, { id: 'busca', nome: 'Busca' }, { id: 'rastreio', nome: 'Busca › Rastreio ao vivo' }, { id: 'cameras', nome: 'Câmeras' }] },
  { secao: 'Inteligência', itens: [{ id: 'listas', nome: 'Listas (Radar AIP e Lista negra)' }, { id: 'veiculos', nome: 'Veículos' }, { id: 'boletim', nome: 'Boletim AIP' }] },
  { secao: 'Gestão', itens: [{ id: 'feirantes', nome: 'Feirantes' }, { id: 'ocorrencias', nome: 'Ocorrências' }, { id: 'usuarios', nome: 'Usuários e permissões' }] },
];

function UsuariosDemo() {
  const total = (id: PerfilId) => PAGINAS.flatMap((s) => s.itens).filter((i) => pode(id, i.id)).length;
  return (
    <Pagina titulo="Usuários e permissões" sub="Contas com acesso à central e o que cada perfil pode ver" item="usuarios">
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
        <Caixa titulo="Usuários" acao={<button type="button" className="fx-btn">Novo usuário</button>} semPadding>
          <table className="fx-tabela">
            <thead><tr><th>Nome</th><th>Perfil</th><th>Último acesso</th><th>Situação</th><th /></tr></thead>
            <tbody>
              {USUARIOS.map((u) => (
                <tr key={u.nome}>
                  <td>{u.nome}</td><td>{u.perfil}</td><td className="num">{u.ultimo}</td>
                  <td><Status tom={u.ativo ? 'ok' : 'off'}>{u.ativo ? 'Ativo' : 'Inativo'}</Status></td>
                  <td><div className="fx-acoes-txt"><button type="button">Editar</button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Caixa>
        <Caixa titulo="Permissões por perfil" semPadding>
          <table className="fx-tabela fx-permissoes">
            <thead>
              <tr><th>Página</th>{COLUNAS.map((c) => <th key={c.id} style={{ textAlign: 'center' }}>{c.nome}</th>)}</tr>
            </thead>
            <tbody>
              {PAGINAS.map((s) => (
                <Fragment key={s.secao}>
                  <tr className="sec"><td colSpan={4}>{s.secao}</td></tr>
                  {s.itens.map((i) => (
                    <tr key={i.id}>
                      <td>{i.nome}</td>
                      {COLUNAS.map((c) => (
                        <td key={c.id} style={{ textAlign: 'center' }}>
                          {pode(c.id, i.id) ? <i className="sim" aria-label="Acessa" /> : <span className="nao" aria-label="Não acessa">—</span>}
                        </td>
                      ))}
                    </tr>
                  ))}
                </Fragment>
              ))}
              <tr className="tot">
                <td>Páginas acessadas</td>
                {COLUNAS.map((c) => <td key={c.id} className="num" style={{ textAlign: 'center' }}>{total(c.id)}</td>)}
              </tr>
            </tbody>
          </table>
        </Caixa>
      </div>
    </Pagina>
  );
}

/** Demonstração: dados de exemplo. Real/Teste: só dados verdadeiros (nunca se misturam). */
export default function UsuariosPagina() {
  const modo = useModo();
  return modo === 'demo' ? <UsuariosDemo /> : <UsuariosReal />;
}
