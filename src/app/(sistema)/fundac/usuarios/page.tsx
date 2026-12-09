'use client';

// Usuários e permissões: contas da central e matriz de acesso por perfil.
import { Caixa, Pagina, Status } from '@/components/fundac/ui';
import { PERFIS, pode, type ItemId } from '@/components/fundac/perfis';
import { USUARIOS } from '@/lib/fundac/dados';

const ITENS: { id: ItemId; nome: string }[] = [
  { id: 'mapa', nome: 'Mapa tático' }, { id: 'alertas', nome: 'Alertas' }, { id: 'busca', nome: 'Busca' }, { id: 'rastreio', nome: 'Rastreio ao vivo' },
  { id: 'cameras', nome: 'Câmeras' }, { id: 'listas', nome: 'Listas' }, { id: 'veiculos', nome: 'Veículos' }, { id: 'movimento', nome: 'Movimento' },
  { id: 'boletim', nome: 'Boletim AIP' }, { id: 'feirantes', nome: 'Feirantes' }, { id: 'ocorrencias', nome: 'Ocorrências' }, { id: 'usuarios', nome: 'Usuários' },
];

export default function Usuarios() {
  return (
    <Pagina titulo="Usuários e permissões" sub="Contas com acesso à central" item="usuarios">
      <Caixa titulo="Usuários" acao={<button type="button" className="fx-btn">Novo usuário</button>} semPadding>
        <table className="fx-tabela">
          <thead><tr><th>Usuário</th><th>Perfil</th><th>Turno</th><th>Último acesso</th><th>Situação</th><th /></tr></thead>
          <tbody>
            {USUARIOS.map((u) => (
              <tr key={u.usuario}>
                <td>{u.usuario}</td><td>{u.perfil}</td><td className="num">{u.turno}</td><td className="num">{u.ultimo}</td>
                <td><Status tom={u.ativo ? 'ok' : 'off'}>{u.ativo ? 'Ativo' : 'Inativo'}</Status></td>
                <td><div className="fx-acoes-txt"><button type="button">Editar</button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Caixa>
      <div style={{ marginTop: 16 }}>
        <Caixa titulo="Permissões por perfil" semPadding>
          <table className="fx-tabela">
            <thead><tr><th>Página</th>{PERFIS.map((p) => <th key={p.id} style={{ textAlign: 'center' }}>{p.nome}</th>)}</tr></thead>
            <tbody>
              {ITENS.map((i) => (
                <tr key={i.id}>
                  <td>{i.nome}</td>
                  {PERFIS.map((p) => (
                    <td key={p.id} style={{ textAlign: 'center', color: pode(p.id, i.id) ? 'var(--texto)' : 'var(--texto-3)' }}>{pode(p.id, i.id) ? 'Sim' : '—'}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Caixa>
      </div>
    </Pagina>
  );
}
