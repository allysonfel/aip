'use client';

import { useActionState } from 'react';
import { entrarFundac } from './actions';

export function Formulario({ volta }: { volta: string }) {
  const [estado, acao, enviando] = useActionState(entrarFundac, { erro: null });
  return (
    <form action={acao} className="fx-entrar-form">
      <input type="hidden" name="volta" value={volta} />
      <label htmlFor="fx-usuario">Usuário</label>
      <input id="fx-usuario" name="usuario" autoComplete="username" required autoFocus />
      <label htmlFor="fx-senha">Senha</label>
      <input id="fx-senha" name="senha" type="password" autoComplete="current-password" required />
      {estado.erro && <p className="erro" role="alert">{estado.erro}</p>}
      <button type="submit" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
    </form>
  );
}
