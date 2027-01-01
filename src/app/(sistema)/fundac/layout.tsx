import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { Shell, type Modo } from '@/components/fundac/Shell';
import { COOKIE_FUNDAC, iguais, tokenFundac } from '@/lib/fundac/acesso';
import { ambienteAtual, usuarioAtual } from '@/lib/fundac/servidor';
import './central.css';

// Central de monitoramento da Feira da Sulanca (FUNDAC). Três modos que nunca se misturam:
//  - Demonstração: conta de demonstração, só dados de exemplo (src/lib/fundac/dados.ts);
//  - Real: conta cadastrada, só dados verdadeiros das câmeras reais;
//  - Teste: conta cadastrada, só as câmeras "Vídeo de teste" e os alertas delas.
// Página oculta: fora do índice e do sitemap.
export const metadata: Metadata = {
  title: 'Central de monitoramento · Feira da Sulanca',
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  icons: { icon: '/aip-a.png' },
};
export const dynamic = 'force-dynamic';

export default async function FundacLayout({ children }: { children: React.ReactNode }) {
  const usuario = await usuarioAtual();
  let modo: Modo = 'nenhum';
  if (usuario) modo = await ambienteAtual();
  else {
    const esperado = await tokenFundac();
    const cookie = (await cookies()).get(COOKIE_FUNDAC)?.value ?? '';
    if (esperado && iguais(cookie, esperado)) modo = 'demo';
  }
  return (
    <Shell modo={modo} usuario={usuario ? { nome: usuario.nome, perfil: usuario.perfil } : null}>
      {children}
    </Shell>
  );
}
