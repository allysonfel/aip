'use client';

// Estrutura da central: barra lateral (logos, menu por perfil, usuário, Sair, tema) e área principal.
// Perfil e tema ficam no navegador (localStorage) só para a demonstração.
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState } from 'react';
import { LogoAIP } from '@/components/shopping/Logo';
import { PERFIS, perfilDe, pode, type ItemId, type PerfilId } from './perfis';
import { IcAlerta, IcBoletim, IcBusca, IcCadeado, IcCamera, IcFeirante, IcMapa, IcMovimento, IcOcorrencia, IcSair, IcUsuarios, IcVeiculo, IcLua, IcSol } from './Icones';

type Tema = 'escuro' | 'claro';
const Contexto = createContext<{ perfil: PerfilId }>({ perfil: 'admin' });
export const usePerfil = () => useContext(Contexto).perfil;

const MENU: { secao: string; itens: { href: string; nome: string; item: ItemId; Icone: typeof IcMapa; restrito?: boolean }[] }[] = [
  {
    secao: 'Operação',
    itens: [
      { href: '/fundac', nome: 'Mapa tático', item: 'mapa', Icone: IcMapa },
      { href: '/fundac/alertas', nome: 'Alertas', item: 'alertas', Icone: IcAlerta },
      { href: '/fundac/busca', nome: 'Busca', item: 'busca', Icone: IcBusca },
      { href: '/fundac/cameras', nome: 'Câmeras', item: 'cameras', Icone: IcCamera },
    ],
  },
  {
    secao: 'Inteligência',
    itens: [
      { href: '/fundac/listas', nome: 'Listas', item: 'listas', Icone: IcCadeado, restrito: true },
      { href: '/fundac/veiculos', nome: 'Veículos', item: 'veiculos', Icone: IcVeiculo },
      { href: '/fundac/movimento', nome: 'Movimento', item: 'movimento', Icone: IcMovimento },
      { href: '/fundac/boletim', nome: 'Boletim AIP', item: 'boletim', Icone: IcBoletim },
    ],
  },
  {
    secao: 'Gestão',
    itens: [
      { href: '/fundac/feirantes', nome: 'Feirantes', item: 'feirantes', Icone: IcFeirante },
      { href: '/fundac/ocorrencias', nome: 'Ocorrências', item: 'ocorrencias', Icone: IcOcorrencia },
      { href: '/fundac/usuarios', nome: 'Usuários e permissões', item: 'usuarios', Icone: IcUsuarios },
    ],
  },
];

/** Logo do cliente: aparece só depois de carregar; se o arquivo não existir, fica o espaço reservado. */
function LogoCliente() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const img = new Image();
    img.onload = () => setOk(true);
    img.src = '/fundac/logo-fundac.png';
  }, []);
  if (!ok) return <div className="fx-logo-reservado">Logo FUNDAC</div>;
  return (
    <div className="fx-logo-cliente">
      {/* eslint-disable-next-line @next/next/no-img-element -- logo do cliente (PNG pronto) */}
      <img src="/fundac/logo-fundac.png" alt="Feira da Sulanca · FUNDAC" />
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [perfil, setPerfil] = useState<PerfilId>('admin');
  const [tema, setTema] = useState<Tema>('escuro');

  useEffect(() => {
    try {
      const p = localStorage.getItem('fundac-perfil') as PerfilId | null;
      const t = localStorage.getItem('fundac-tema') as Tema | null;
      if (p && PERFIS.some((x) => x.id === p)) setPerfil(p);
      if (t === 'claro' || t === 'escuro') setTema(t);
    } catch {
      /* sem localStorage */
    }
  }, []);
  const trocarPerfil = (p: PerfilId) => { setPerfil(p); try { localStorage.setItem('fundac-perfil', p); } catch {} };
  const trocarTema = (t: Tema) => { setTema(t); try { localStorage.setItem('fundac-tema', t); } catch {} };

  const ativo = (href: string) => (href === '/fundac' ? pathname === '/fundac' : pathname.startsWith(href));
  const p = perfilDe(perfil);

  return (
    <Contexto.Provider value={{ perfil }}>
      <div className="fx" data-tema={tema}>
        <aside className="fx-lateral">
          <div className="fx-marca">
            <div className="fx-marca-logos">
              <LogoAIP className="aip" />
              <span className="sep" />
              <LogoCliente />
            </div>
            <div className="fx-marca-sub">MONITORAMENTO INTELIGENTE</div>
            <div className="fx-marca-cliente">Feira da Sulanca · FUNDAC</div>
          </div>
          <nav className="fx-nav" aria-label="Menu da central">
            {MENU.map((s) => {
              const itens = s.itens.filter((i) => pode(perfil, i.item));
              if (!itens.length) return null;
              return (
                <div key={s.secao}>
                  <div className="fx-nav-sec">{s.secao}</div>
                  {itens.map(({ href, nome, Icone, restrito }) => (
                    <Link key={href} href={href} className={ativo(href) ? 'ativo' : ''} aria-current={ativo(href) ? 'page' : undefined}>
                      <Icone />
                      {nome}
                      {restrito && <span className="restrito">Restrito</span>}
                    </Link>
                  ))}
                </div>
              );
            })}
          </nav>
          <div className="fx-rodape">
            <label htmlFor="fx-perfil">Perfil (demonstração)</label>
            <select id="fx-perfil" value={perfil} onChange={(e) => trocarPerfil(e.target.value as PerfilId)}>
              {PERFIS.map((x) => (
                <option key={x.id} value={x.id}>{x.nome}</option>
              ))}
            </select>
            <div className="fx-usuario">
              <div>
                <div className="nome">{p.usuario}</div>
                <div className="perfil">{p.nome}</div>
              </div>
              <button type="button" className="fx-sair" onClick={() => router.push('/fundac')}>
                <IcSair tamanho={14} /> Sair
              </button>
            </div>
            <div className="fx-tema" role="group" aria-label="Tema">
              <button type="button" className={tema === 'escuro' ? 'ativo' : ''} aria-pressed={tema === 'escuro'} aria-label="Tema escuro" title="Tema escuro" onClick={() => trocarTema('escuro')}><IcLua tamanho={15} /></button>
              <button type="button" className={tema === 'claro' ? 'ativo' : ''} aria-pressed={tema === 'claro'} aria-label="Tema claro" title="Tema claro" onClick={() => trocarTema('claro')}><IcSol tamanho={15} /></button>
            </div>
          </div>
        </aside>
        <div className="fx-principal">{children}</div>
      </div>
    </Contexto.Provider>
  );
}
