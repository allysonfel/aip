import { redirect } from 'next/navigation';
import { LogoAIP } from '@/components/shopping/Logo';
import { usuarioAtual } from '@/lib/fundac/servidor';
import { FormSenha } from './FormSenha';

// Troca de senha (obrigatória no primeiro acesso e depois de uma senha provisória).
export default async function SenhaFundac() {
  const u = await usuarioAtual();
  if (!u) redirect('/fundac/entrar');
  return (
    <main className="fx-entrar">
      <div className="fx-entrar-caixa">
        <div className="fx-entrar-logos"><LogoAIP className="aip" /></div>
        <h1>Trocar a senha</h1>
        <p className="sub">{u.nome} · {u.trocarSenha ? 'defina sua senha para continuar' : 'nova senha'}</p>
        <FormSenha />
      </div>
    </main>
  );
}
