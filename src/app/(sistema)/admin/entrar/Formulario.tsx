"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { entrar, type EstadoEntrar } from "./acoes";

export default function Formulario({ volta }: { volta: string }) {
  const [estado, acao, pendente] = useActionState<EstadoEntrar, FormData>(entrar, {});
  // Controlados: o React limpa o formulário depois da ação, e o usuário sumia a cada senha errada.
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  return (
    <form action={acao} className="grid gap-4">
      <input type="hidden" name="volta" value={volta} />
      <Field label="Usuário" name="usuario" autoComplete="username" required autoFocus value={usuario} onChange={(e) => setUsuario(e.target.value)} />
      <Field label="Senha" name="senha" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} />
      {estado.erro ? (
        <p role="alert" className="rounded-sm bg-error-container px-3 py-2 text-sm text-on-error-container">
          {estado.erro}
        </p>
      ) : null}
      <Button type="submit" disabled={pendente} fullWidth>
        {pendente ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
