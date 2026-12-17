import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import { exigirAdminLeads } from "@/lib/leads/adminSessao";
import { historicoDoLead, marcarVisto, mescladosNeste, mesmoWhatsapp, notasDoLead, obterLead } from "@/lib/leads/db";
import { NOME_STATUS, STATUS, ehStatus } from "@/lib/leads/opcoes";
import { mascaraWhatsapp, whatsappInternacional } from "@/lib/leads/telefone";
import AbrirWhatsapp from "../AbrirWhatsapp";
import BotaoConfirmar from "../BotaoConfirmar";
import { acaoMesclar, acaoNota, acaoStatus } from "../acoes";
import { dataHora, origemCurta, SeloStatus } from "../comum";

function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-3 border-b border-outline-variant/60 py-2.5 text-sm last:border-0">
      <dt className="text-on-surface-variant">{rotulo}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

function Titulo({ children }: { children: ReactNode }) {
  return <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-on-surface-variant">{children}</h2>;
}

export default async function FichaLead({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erro?: string; mesclado?: string }> }) {
  const { id: idTexto } = await params;
  const id = Number(idTexto);
  await exigirAdminLeads(`/admin/leads/${idTexto}`);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const lead = await obterLead(id);
  if (!lead) notFound();
  const { erro, mesclado } = await searchParams;
  await marcarVisto(id);
  const [historico, notas, iguais, mesclados] = await Promise.all([historicoDoLead(id), notasDoLead(id), mesmoWhatsapp(lead), mescladosNeste(id)]);
  const primeiroNome = lead.nome.split(/\s+/)[0];

  return (
    <div className="grid gap-5">
      <Link href="/admin/leads" className="w-fit text-sm text-on-surface-variant hover:text-on-surface">
        ← Voltar para a lista
      </Link>

      {lead.mesclado_em_id && (
        <p className="rounded-sm bg-warning-container px-4 py-3 text-sm text-on-warning-container">
          Este lead foi mesclado no{" "}
          <Link href={`/admin/leads/${lead.mesclado_em_id}`} className="font-semibold underline">
            lead #{lead.mesclado_em_id}
          </Link>{" "}
          em {dataHora(lead.mesclado_em)} e não aparece mais na lista.
        </p>
      )}
      {erro && <p className="rounded-sm bg-error-container px-4 py-3 text-sm text-on-error-container">{erro}</p>}
      {mesclado && <p className="rounded-sm bg-success-container px-4 py-3 text-sm text-on-success-container">Leads mesclados. As respostas do outro envio estão nas anotações.</p>}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-on-surface-variant">Lead #{lead.id} · enviado em {dataHora(lead.criado_em)}</p>
          <h1 className="mt-1 text-2xl font-semibold">{lead.nome}</h1>
          <p className="mt-1 text-sm text-on-surface-variant">
            {mascaraWhatsapp(lead.whatsapp)} · {lead.segmento} · {lead.faixa_cameras} câmeras
          </p>
        </div>
        <SeloStatus status={lead.status} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-5">
          <Card className="p-5">
            <Titulo>Respostas do formulário</Titulo>
            <dl>
              <Linha rotulo="Nome">{lead.nome}</Linha>
              <Linha rotulo="WhatsApp">{mascaraWhatsapp(lead.whatsapp)}</Linha>
              <Linha rotulo="Segmento">{lead.segmento}</Linha>
              <Linha rotulo="Cargo">{lead.cargo}</Linha>
              <Linha rotulo="Câmeras hoje">{lead.faixa_cameras}</Linha>
              <Linha rotulo="Autorização">{lead.consentimento_em ? `Autorizou contato pelo WhatsApp em ${dataHora(lead.consentimento_em)}` : "-"}</Linha>
            </dl>
          </Card>

          <Card className="p-5">
            <Titulo>Origem e campanha</Titulo>
            <dl>
              <Linha rotulo="Resumo">{origemCurta(lead)}</Linha>
              {(["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid", "gclid"] as const).map((k) => (
                <Linha key={k} rotulo={k}>
                  {lead[k] ?? <span className="text-on-surface-variant">-</span>}
                </Linha>
              ))}
              <Linha rotulo="Página">{lead.pagina ?? "-"}</Linha>
              <Linha rotulo="Veio de">{lead.referencia ?? "-"}</Linha>
              <Linha rotulo="Dispositivo">{lead.dispositivo ?? "-"}</Linha>
              <Linha rotulo="Navegador">
                <span className="text-xs text-on-surface-variant">{lead.user_agent ?? "-"}</span>
              </Linha>
            </dl>
          </Card>

          {(iguais.length > 0 || mesclados.length > 0) && (
            <Card className="p-5">
              <Titulo>Mesmo WhatsApp</Titulo>
              {iguais.length > 0 && (
                <ul className="grid gap-2">
                  {iguais.map((o) => (
                    <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-outline-variant px-3 py-2.5 text-sm">
                      <span>
                        <Link href={`/admin/leads/${o.id}`} className="font-semibold hover:text-primary">
                          #{o.id} {o.nome}
                        </Link>{" "}
                        <span className="text-on-surface-variant">
                          · {dataHora(o.criado_em)} · {NOME_STATUS[o.status]}
                        </span>
                      </span>
                      {!lead.mesclado_em_id && (
                        <form action={acaoMesclar}>
                          <input type="hidden" name="destino" value={lead.id} />
                          <input type="hidden" name="origem" value={o.id} />
                          <BotaoConfirmar
                            pergunta={`Mesclar o lead #${o.id} neste (#${lead.id})? As anotações e o histórico dele passam para cá e ele sai da lista. Nada é apagado.`}
                            className="h-8 rounded-sm border border-outline-variant px-3 text-xs font-semibold hover:bg-surface-container-low"
                          >
                            Mesclar neste
                          </BotaoConfirmar>
                        </form>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {mesclados.length > 0 && (
                <p className={`text-sm text-on-surface-variant ${iguais.length ? "mt-3" : ""}`}>
                  Já mesclados aqui:{" "}
                  {mesclados.map((m, i) => (
                    <span key={m.id}>
                      {i > 0 && ", "}
                      <Link href={`/admin/leads/${m.id}`} className="underline">
                        #{m.id}
                      </Link>
                    </span>
                  ))}
                </p>
              )}
            </Card>
          )}
        </div>

        <div className="grid content-start gap-5">
          <Card className="p-5">
            <Titulo>Contato</Titulo>
            <AbrirWhatsapp numero={whatsappInternacional(lead.whatsapp)} primeiroNome={primeiroNome} />
          </Card>

          <Card className="p-5">
            <Titulo>Status do contato</Titulo>
            <form key={lead.status} action={acaoStatus} className="flex gap-2">
              <input type="hidden" name="id" value={lead.id} />
              <select name="status" defaultValue={ehStatus(lead.status) ? lead.status : "novo"} className="h-10 flex-1 rounded-sm border border-outline-variant bg-surface px-2.5 text-sm text-on-surface focus:border-primary focus:outline-none">
                {STATUS.map((s) => (
                  <option key={s} value={s}>
                    {NOME_STATUS[s]}
                  </option>
                ))}
              </select>
              <button className="h-10 rounded-sm bg-primary px-4 text-sm font-semibold text-on-primary hover:bg-[var(--color-primary-hover)]">Salvar</button>
            </form>
            <p className="mt-2 text-xs text-on-surface-variant">Novo → Contatado → Respondeu → Reunião marcada → Proposta enviada → Fechado / Perdido</p>
            {lead.primeiro_contato_em && <p className="mt-2 text-xs text-on-surface-variant">Primeiro contato registrado em {dataHora(lead.primeiro_contato_em)}.</p>}
            <h3 className="mb-2 mt-5 text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">Histórico</h3>
            <ol className="grid gap-2 border-l border-outline-variant pl-4">
              {historico.map((h) => (
                <li key={h.id} className="text-sm">
                  <span className="font-medium">{h.de ? `${NOME_STATUS[h.de as keyof typeof NOME_STATUS] ?? h.de} → ` : ""}{NOME_STATUS[h.para as keyof typeof NOME_STATUS] ?? h.para}</span>
                  <span className="block text-xs text-on-surface-variant">
                    {dataHora(h.criado_em)} · {h.por}
                  </span>
                </li>
              ))}
            </ol>
          </Card>

          <Card className="p-5">
            <Titulo>Anotações</Titulo>
            <form action={acaoNota} className="grid gap-2">
              <input type="hidden" name="id" value={lead.id} />
              <textarea
                name="texto"
                required
                rows={3}
                maxLength={4000}
                placeholder="Ex.: pediu para ligar depois das 14h; tem 12 câmeras Intelbras."
                className="w-full rounded-sm border border-outline-variant bg-surface px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none"
              />
              <button className="h-9 w-fit rounded-sm border border-outline-variant bg-surface px-4 text-sm font-semibold hover:bg-surface-container-low">Adicionar anotação</button>
            </form>
            {notas.length > 0 && (
              <ul className="mt-4 grid gap-3">
                {notas.map((n) => (
                  <li key={n.id} className="rounded-sm bg-surface-container-low px-3 py-2.5">
                    <p className="whitespace-pre-wrap text-sm">{n.texto}</p>
                    <p className="mt-1 text-xs text-on-surface-variant">
                      {dataHora(n.criado_em)} · {n.por}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
