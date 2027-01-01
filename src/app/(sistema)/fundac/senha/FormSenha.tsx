'use client';

import { useActionState } from 'react';
import { trocarSenha } from '../entrar/actions';

export function FormSenha() {
  const [estado, acao, enviando] = useActionState(trocarSenha, { erro: null });
  return (
    <form action={acao} className="fx-entrar-form">
      <label htmlFor="fx-atual">Senha atual</label>
      <input id="fx-atual" name="atual" type="password" autoComplete="current-password" required autoFocus />
      <label htmlFor="fx-nova">Senha nova (10 ou mais caracteres, com letras e números)</label>
      <input id="fx-nova" name="nova" type="password" autoComplete="new-password" required minLength={10} />
      <label htmlFor="fx-repetir">Repita a senha nova</label>
      <input id="fx-repetir" name="repetir" type="password" autoComplete="new-password" required minLength={10} />
      {estado.erro && <p className="erro" role="alert">{estado.erro}</p>}
      <button type="submit" disabled={enviando}>{enviando ? 'Salvando…' : 'Salvar senha'}</button>
    </form>
  );
}
