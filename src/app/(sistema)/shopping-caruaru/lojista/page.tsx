import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSessaoAtual } from '@/lib/sessaoServidor';
import { podeVer } from '@/lib/shopping/permissoes';
import { listarFurtos, listarLojas } from '@/lib/shopping/segurancaDb';
import { horaBR } from '@/lib/shopping/serializar';
import { AppLojista, EntrarLojista } from './AppLojista';
import '../(area-logada)/tema.css';

export const metadata: Metadata = { title: 'Avisar furto | Caruaru Shopping', robots: { index: false } };

// Página do lojista (celular): botão grande "Avisar furto" e a situação de cada aviso.
export default async function LojistaPage() {
  const eu = await getSessaoAtual();
  if (!eu) return <EntrarLojista />;
  if (eu.trocarSenha) redirect('/shopping-caruaru/trocar-senha');
  const ehLojista = eu.role === 'LOJISTA';
  if (!ehLojista && !podeVer(eu, 'seg-furtos')) redirect('/shopping-caruaru/sem-acesso');
  const lojas = (await listarLojas(eu.empresaId)).filter((l) => l.ativa && (!ehLojista || l.id === eu.lojaId));
  const furtos = await listarFurtos(eu.empresaId, { lojaId: ehLojista ? (eu.lojaId ?? -1) : undefined, dias: 7 });
  return (
    <AppLojista
      nome={eu.nome}
      ehLojista={ehLojista}
      lojas={lojas.map((l) => ({ id: l.id, nome: l.nome }))}
      avisos={furtos.map((f) => ({ id: f.id, loja: f.loja ?? '', oQue: f.o_que, quando: horaBR(f.criado_em, true), status: f.status, atualizado: horaBR(f.atualizado_em) }))}
    />
  );
}
