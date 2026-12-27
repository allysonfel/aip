"use client";

import { useState, type FormEvent } from "react";
import Link from "../../_i18n/LinkI";
import { SetaBotao } from "../Base";

/*
 * Formulário curto do Fortaleza 360. Não envia nada para o servidor: ao
 * enviar, abre o WhatsApp da AIP com a mensagem preenchida com os dados.
 */

type Textos = {
  nome: string;
  telefone: string;
  cidade: string;
  tipo: string;
  tipos: string[];
  cameras: string;
  faixas: string[];
  escolha: string;
  botao: string;
  avisoAntes: string;
  avisoLink: string;
  obrigatorio: string;
  telefoneInvalido: string;
  mensagem: { intro: string; nome: string; telefone: string; cidade: string; tipo: string; cameras: string };
};

type Campo = "nome" | "telefone" | "cidade" | "tipo" | "cameras";

export default function FormProjeto({ t, whatsapp }: { t: Textos; whatsapp: string }) {
  const [erros, setErros] = useState<Partial<Record<Campo, string>>>({});

  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const dados = new FormData(e.currentTarget);
    const v = (k: Campo) => String(dados.get(k) ?? "").trim();
    const novo: Partial<Record<Campo, string>> = {};
    (["nome", "telefone", "cidade", "tipo", "cameras"] as Campo[]).forEach((k) => {
      if (!v(k)) novo[k] = t.obrigatorio;
    });
    if (v("telefone") && v("telefone").replace(/\D/g, "").length < 10) novo.telefone = t.telefoneInvalido;
    setErros(novo);
    if (Object.keys(novo).length) {
      const primeiro = (["nome", "telefone", "cidade", "tipo", "cameras"] as Campo[]).find((k) => novo[k]);
      e.currentTarget.querySelector<HTMLElement>(`[name="${primeiro}"]`)?.focus();
      return;
    }
    const m = t.mensagem;
    const texto = [m.intro, "", `${m.nome}: ${v("nome")}`, `${m.telefone}: ${v("telefone")}`, `${m.cidade}: ${v("cidade")}`, `${m.tipo}: ${v("tipo")}`, `${m.cameras}: ${v("cameras")}`].join("\n");
    const url = `https://wa.me/${whatsapp}?text=${encodeURIComponent(texto)}`;
    const janela = window.open(url, "_blank", "noopener,noreferrer");
    if (!janela) window.location.href = url;
  };

  const erro = (k: Campo) =>
    erros[k] ? (
      <p id={`f3-${k}-erro`} className="mt-1.5 text-sm text-[#f5b544]">
        {erros[k]}
      </p>
    ) : null;
  const aria = (k: Campo) => ({ "aria-invalid": erros[k] ? true : undefined, "aria-describedby": erros[k] ? `f3-${k}-erro` : undefined });

  return (
    <form onSubmit={enviar} noValidate className="grid gap-5 sm:grid-cols-2">
      <div>
        <label htmlFor="f3-nome" className="mb-2 block text-sm text-white/85">{t.nome}</label>
        <input id="f3-nome" name="nome" autoComplete="name" required className="f3-campo" {...aria("nome")} />
        {erro("nome")}
      </div>
      <div>
        <label htmlFor="f3-telefone" className="mb-2 block text-sm text-white/85">{t.telefone}</label>
        <input id="f3-telefone" name="telefone" type="tel" inputMode="tel" autoComplete="tel" required className="f3-campo" {...aria("telefone")} />
        {erro("telefone")}
      </div>
      <div>
        <label htmlFor="f3-cidade" className="mb-2 block text-sm text-white/85">{t.cidade}</label>
        <input id="f3-cidade" name="cidade" autoComplete="address-level2" required className="f3-campo" {...aria("cidade")} />
        {erro("cidade")}
      </div>
      <div>
        <label htmlFor="f3-cameras" className="mb-2 block text-sm text-white/85">{t.cameras}</label>
        <select id="f3-cameras" name="cameras" required defaultValue="" className="f3-campo" {...aria("cameras")}>
          <option value="" disabled>
            {t.escolha}
          </option>
          {t.faixas.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
        {erro("cameras")}
      </div>
      <fieldset className="sm:col-span-2" {...aria("tipo")}>
        <legend className="mb-2 block text-sm text-white/85">{t.tipo}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {t.tipos.map((tipo) => (
            <label key={tipo} className="relative">
              <input type="radio" name="tipo" value={tipo} className="peer sr-only" />
              <span className="f3-chip">{tipo}</span>
            </label>
          ))}
        </div>
        {erro("tipo")}
      </fieldset>
      <div className="sm:col-span-2">
        <button type="submit" className="botao botao-claro w-full sm:w-auto">
          {t.botao}
          <SetaBotao />
        </button>
        <p className="mt-4 max-w-[34rem] text-sm leading-relaxed text-white/50">
          {t.avisoAntes}{" "}
          <Link href="/privacidade" className="text-white/80 underline underline-offset-4 hover:text-white">
            {t.avisoLink}
          </Link>
          .
        </p>
      </div>
    </form>
  );
}
