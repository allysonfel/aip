'use client';

// Estrutura da central: barra lateral (logos, menu por perfil, usuário, Sair, tema) e área principal.
// Modo Demonstração: perfil escolhido no rodapé (localStorage), dados de exemplo.
// Modo Real / Teste: perfil vem da sessão (o servidor também bloqueia); alertas chegam ao vivo.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState } from 'react';
import { LogoA, LogoAIP } from '@/components/shopping/Logo';
import { PERFIS, perfilDe, pode, type ItemId, type PerfilId } from './perfis';
import { NOTIFICACOES } from '@/lib/fundac/dados';
import { sairFundac, trocarAmbiente } from '@/app/(sistema)/fundac/entrar/actions';
import { useAlertasAoVivo } from './real/eventos';
import { IcAlerta, IcBoletim, IcBusca, IcCadeado, IcCamera, IcFeirante, IcMapa, IcOcorrencia, IcSair, IcUsuarios, IcVeiculo, IcLua, IcSol, IcRecolher, IcExpandir, IcPerfil } from './Icones';

type Tema = 'escuro' | 'claro';
export type Modo = 'demo' | 'real' | 'teste' | 'nenhum';
export type Notificacao = (typeof NOTIFICACOES)[number];
const Contexto = createContext<{ perfil: PerfilId; tema: Tema; modo: Modo; notificacoes: Notificacao[]; marcarLida: (id?: string) => void }>({
  perfil: 'admin',
  tema: 'escuro',
  modo: 'demo',
  notificacoes: NOTIFICACOES,
  marcarLida: () => {},
});
export const usePerfil = () => useContext(Contexto).perfil;
/** demo = dados de exemplo; real = só câmeras reais; teste = só vídeos de teste. */
export const useModo = () => useContext(Contexto).modo;
export const useTema = () => useContext(Contexto).tema;
/** Notificações do sino; o estado de lida vale para todas as páginas da sessão. */
export const useNotificacoes = () => {
  const { notificacoes, marcarLida } = useContext(Contexto);
  return { notificacoes, marcarLida };
};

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

const NOME_PERFIL: Record<PerfilId, string> = { operador: 'Operador da central', admin: 'Administrador', gestor: 'Gestor FUNDAC' };

export function Shell({ children, modo, usuario }: { children: React.ReactNode; modo: Modo; usuario: { nome: string; perfil: PerfilId } | null }) {
  const pathname = usePathname();
  const real = modo === 'real' || modo === 'teste';
  const [perfilDemo, setPerfil] = useState<PerfilId>('admin');
  const perfil: PerfilId = real && usuario ? usuario.perfil : perfilDemo;
  const [tema, setTema] = useState<Tema>('escuro');
  const [recolhido, setRecolhido] = useState(false);
  const [pronto, setPronto] = useState(false);
  const [notificacoesDemo, setNotificacoes] = useState(NOTIFICACOES);
  const aoVivo = useAlertasAoVivo(real && pode(perfil, 'alertas'));
  const notificacoes = real ? aoVivo.notificacoes : notificacoesDemo;
  const marcarLida = real ? aoVivo.marcarLida : (id?: string) => setNotificacoes((l) => l.map((x) => (!id || x.id === id ? { ...x, lida: true } : x)));

  useEffect(() => {
    try {
      const p = localStorage.getItem('fundac-perfil') as PerfilId | null;
      const t = localStorage.getItem('fundac-tema') as Tema | null;
      if (p && PERFIS.some((x) => x.id === p)) setPerfil(p);
      if (t === 'claro' || t === 'escuro') setTema(t);
      // celular/tela estreita: menu começa recolhido para o conteúdo caber na tela
      const estreito = window.matchMedia('(max-width: 900px)').matches;
      setRecolhido(estreito || localStorage.getItem('fundac-menu') === 'recolhido');
    } catch {
      /* sem localStorage */
    }
    // liga a transição só depois de aplicar a preferência salva (sem animar ao carregar)
    const t = setTimeout(() => setPronto(true), 50);
    return () => clearTimeout(t);
  }, []);
  const trocarPerfil = (p: PerfilId) => { setPerfil(p); try { localStorage.setItem('fundac-perfil', p); } catch {} };
  const trocarTema = (t: Tema) => { setTema(t); try { localStorage.setItem('fundac-tema', t); } catch {} };
  const alternarMenu = () => {
    const r = !recolhido;
    setRecolhido(r);
    try { localStorage.setItem('fundac-menu', r ? 'recolhido' : 'expandido'); } catch {}
  };
  const proximoPerfil = () => { if (!real) trocarPerfil(PERFIS[(PERFIS.findIndex((x) => x.id === perfil) + 1) % PERFIS.length].id); };
  const mudarAmbiente = async (a: 'real' | 'teste') => { if (a !== modo) { await trocarAmbiente(a); window.location.reload(); } };

  const ativo = (href: string) => (href === '/fundac' ? pathname === '/fundac' : pathname.startsWith(href));
  const p = real && usuario ? { usuario: usuario.nome, nome: NOME_PERFIL[usuario.perfil] } : perfilDe(perfil);
  const sair = () => { void sairFundac(); };

  // tela de entrada e troca de senha: sem barra lateral
  if (pathname === '/fundac/entrar' || pathname === '/fundac/senha' || modo === 'nenhum') {
    return (
      <div className="fx" data-tema={tema}>
        {children}
      </div>
    );
  }

  return (
    <Contexto.Provider value={{ perfil, tema, modo, notificacoes, marcarLida }}>
      <div className="fx" data-tema={tema} data-menu={recolhido ? 'recolhido' : 'expandido'} data-pronto={pronto ? '' : undefined}>
        <aside className="fx-lateral">
          <div className="fx-marca">
            <div className="fx-marca-logos so-expandido">
              <LogoAIP className="aip" />
              <span className="sep" />
              <LogoCliente />
            </div>
            <div className="fx-marca-sub so-expandido">MONITORAMENTO INTELIGENTE</div>
            <div className="fx-marca-cliente so-expandido">Feira da Sulanca · FUNDAC</div>
            <div className="fx-marca-logos so-recolhido" title="AIP · Monitoramento inteligente">
              <LogoA className="aip-a" />
            </div>
          </div>
          <nav className="fx-nav" aria-label="Menu da central">
            {MENU.map((s) => {
              const itens = s.itens.filter((i) => pode(perfil, i.item));
              if (!itens.length) return null;
              return (
                <div key={s.secao}>
                  <div className="fx-nav-sec">{s.secao}</div>
                  {itens.map(({ href, nome, Icone, restrito }) => (
                    <Link key={href} href={href} className={ativo(href) ? 'ativo' : ''} aria-current={ativo(href) ? 'page' : undefined} data-dica={nome}>
                      <Icone />
                      {nome}
                      {restrito && <span className="restrito">Restrito</span>}
                    </Link>
                  ))}
                </div>
              );
            })}
          </nav>
          <div className="fx-recolher-linha">
            <button type="button" className="fx-recolher" onClick={alternarMenu} aria-expanded={!recolhido} aria-label={recolhido ? 'Expandir menu' : 'Recolher menu'} data-dica={recolhido ? 'Expandir menu' : 'Recolher menu'}>
              {recolhido ? <IcExpandir tamanho={14} /> : <IcRecolher tamanho={14} />}
            </button>
          </div>
          <div className="fx-rodape">
            <div className="so-recolhido">
              <button type="button" className="fx-icone-btn" onClick={proximoPerfil} aria-label={`Perfil: ${p.nome}${real ? '' : '. Trocar perfil'}`} data-dica={real ? `${p.usuario} · ${p.nome}` : `${p.usuario} · ${p.nome} (clique para trocar)`}>
                <IcPerfil tamanho={16} />
              </button>
              <button type="button" className="fx-icone-btn" onClick={sair} aria-label="Sair" data-dica="Sair">
                <IcSair tamanho={15} />
              </button>
            </div>
            <div className="so-expandido">
            {!real && (
              <>
                <label htmlFor="fx-perfil">Perfil (demonstração)</label>
                <select id="fx-perfil" value={perfil} onChange={(e) => trocarPerfil(e.target.value as PerfilId)}>
                  {PERFIS.map((x) => (
                    <option key={x.id} value={x.id}>{x.nome}</option>
                  ))}
                </select>
              </>
            )}
            {real && perfil === 'admin' && (
              <>
                <div className="fx-rotulo-amb">Modo</div>
                <div className="fx-ambiente" role="group" aria-label="Modo">
                  <button type="button" className={modo === 'real' ? 'ativo' : ''} aria-pressed={modo === 'real'} onClick={() => mudarAmbiente('real')}>Real</button>
                  <button type="button" className={modo === 'teste' ? 'ativo' : ''} aria-pressed={modo === 'teste'} onClick={() => mudarAmbiente('teste')}>Teste</button>
                </div>
              </>
            )}
            <div className="fx-usuario">
              <div>
                <div className="nome">{p.usuario}</div>
                <div className="perfil">{p.nome}</div>
              </div>
              <button type="button" className="fx-sair" onClick={sair}>
                <IcSair tamanho={14} /> Sair
              </button>
            </div>
            </div>
            <div className="fx-tema" role="group" aria-label="Tema">
              <button type="button" className={tema === 'escuro' ? 'ativo' : ''} aria-pressed={tema === 'escuro'} aria-label="Tema escuro" data-dica="Tema escuro" onClick={() => trocarTema('escuro')}><IcLua tamanho={15} /></button>
              <button type="button" className={tema === 'claro' ? 'ativo' : ''} aria-pressed={tema === 'claro'} aria-label="Tema claro" data-dica="Tema claro" onClick={() => trocarTema('claro')}><IcSol tamanho={15} /></button>
            </div>
          </div>
        </aside>
        <div className="fx-principal">
          {modo === 'demo' && <div className="fx-faixa-modo demo">Demonstração · dados de exemplo</div>}
          {modo === 'teste' && <div className="fx-faixa-modo teste">Modo Teste · só vídeos de teste; os alertas daqui não se misturam com os reais</div>}
          {children}
        </div>
      </div>
    </Contexto.Provider>
  );
}
