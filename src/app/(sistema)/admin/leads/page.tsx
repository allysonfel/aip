import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { exigirAdminLeads } from "@/lib/leads/adminSessao";
import { campanhasExistentes, indicadores, lerFiltros, listarLeads, PERIODOS, SEM_CAMPANHA } from "@/lib/leads/db";
import { CARGOS, FAIXAS_CAMERAS, NOME_STATUS, SEGMENTOS, STATUS } from "@/lib/leads/opcoes";
import { mascaraWhatsapp } from "@/lib/leads/telefone";
import { acaoMarcarVistos } from "./acoes";
import { dataHora, duracao, origemCurta, SeloStatus } from "./comum";

const CAMPO = "h-9 w-full rounded-sm border border-outline-variant bg-surface px-2.5 text-sm text-on-surface focus:border-primary focus:outline-none";

function Barras({ titulo, itens, total }: { titulo: string; itens: { nome: string; n: number }[]; total: number }) {
  const max = Math.max(1, ...itens.map((i) => i.n));
  return (
    <Card className="p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">{titulo}</p>
      {itens.length === 0 ? (
        <p className="mt-4 text-sm text-on-surface-variant">Sem dados no filtro.</p>
      ) : (
        <ul className="mt-3 grid gap-2.5">
          {itens.map((i) => (
            <li key={i.nome}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate">{i.nome}</span>
                <span className="shrink-0 tabular-nums text-on-surface-variant">
                  {i.n} · {total ? Math.round((i.n / total) * 100) : 0}%
                </span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-surface-container">
                <div className="h-1.5 rounded-full bg-primary" style={{ width: `${(i.n / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Numero({ rotulo, valor, dica }: { rotulo: string; valor: string | number; dica?: string }) {
  return (
    <Card className="p-4">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">{rotulo}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{valor}</p>
      {dica && <p className="mt-0.5 text-xs text-on-surface-variant">{dica}</p>}
    </Card>
  );
}

export default async function PaginaLeads({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await exigirAdminLeads();
  const params = await searchParams;
  const f = lerFiltros(params);
  const [leads, ind, campanhas] = await Promise.all([listarLeads(f), indicadores(f), campanhasExistentes()]);
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]).toString();
  const temFiltro = Object.entries(f).some(([k, v]) => v && !(k === "periodo" && v === "tudo"));
  const novos = leads.filter((l) => !l.visto_em).length;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Leads da landing</h1>
          <p className="text-sm text-on-surface-variant">
            Respostas do formulário em{" "}
            <a href="/forms" target="_blank" className="text-primary hover:underline">
              aipbrasil.com/forms
            </a>
            , mais recentes primeiro.
          </p>
        </div>
        <div className="flex gap-2">
          {novos > 0 && (
            <form action={acaoMarcarVistos}>
              <button className="h-9 rounded-sm border border-outline-variant bg-surface px-3 text-sm font-semibold hover:bg-surface-container-low">Marcar todos como vistos</button>
            </form>
          )}
          <a href={`/admin/leads/exportar${qs ? `?${qs}` : ""}`} className="flex h-9 items-center rounded-sm bg-primary px-3 text-sm font-semibold text-on-primary hover:bg-[var(--color-primary-hover)]">
            Exportar CSV
          </a>
        </div>
      </div>

      {/* Indicadores */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        <Numero rotulo="Hoje" valor={ind.hoje} />
        <Numero rotulo="Últimos 7 dias" valor={ind.semana} />
        <Numero rotulo="Este mês" valor={ind.mes} />
        <Numero rotulo="Contatados" valor={`${ind.pctContatados}%`} dica={`de ${ind.total} no filtro`} />
        <Numero rotulo="Responderam" valor={`${ind.pctResponderam}%`} />
        <Numero rotulo="Com reunião" valor={`${ind.pctReuniao}%`} />
        <Numero rotulo="1º contato (média)" valor={duracao(ind.minutosAtePrimeiroContato)} dica="do envio até sair de Novo" />
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Barras titulo="Por segmento" itens={ind.porSegmento} total={ind.total} />
        <Barras titulo="Por faixa de câmeras" itens={ind.porFaixa} total={ind.total} />
        <Barras titulo="Por campanha (utm_campaign)" itens={ind.porCampanha} total={ind.total} />
      </div>

      {/* Filtros */}
      <Card className="p-4">
        <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_repeat(4,1fr)]">
          <label className="block sm:col-span-2 lg:col-span-1">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">Busca</span>
            <input name="q" defaultValue={f.q} placeholder="Nome ou telefone" className={CAMPO} />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">Período</span>
            <select name="periodo" defaultValue={f.periodo} className={CAMPO}>
              {Object.entries(PERIODOS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">De</span>
            <input type="date" name="de" defaultValue={f.de} className={CAMPO} />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">Até</span>
            <input type="date" name="ate" defaultValue={f.ate} className={CAMPO} />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">Status</span>
            <select name="status" defaultValue={f.status ?? ""} className={CAMPO}>
              <option value="">Todos</option>
              {STATUS.map((s) => (
                <option key={s} value={s}>
                  {NOME_STATUS[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">Segmento</span>
            <select name="segmento" defaultValue={f.segmento ?? ""} className={CAMPO}>
              <option value="">Todos</option>
              {SEGMENTOS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">Câmeras</span>
            <select name="faixa" defaultValue={f.faixa ?? ""} className={CAMPO}>
              <option value="">Todas</option>
              {FAIXAS_CAMERAS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">Cargo</span>
            <select name="cargo" defaultValue={f.cargo ?? ""} className={CAMPO}>
              <option value="">Todos</option>
              {CARGOS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">Campanha</span>
            <select name="campanha" defaultValue={f.campanha ?? ""} className={CAMPO}>
              <option value="">Todas</option>
              <option value={SEM_CAMPANHA}>(sem campanha)</option>
              {campanhas.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <div className="flex items-end gap-2">
            <button className="h-9 flex-1 rounded-sm bg-primary px-3 text-sm font-semibold text-on-primary hover:bg-[var(--color-primary-hover)]">Filtrar</button>
            {temFiltro && (
              <Link href="/admin/leads" className="flex h-9 items-center rounded-sm px-3 text-sm text-on-surface-variant hover:bg-surface-container-low">
                Limpar
              </Link>
            )}
          </div>
        </form>
      </Card>

      {/* Lista */}
      <Card className="overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-outline-variant px-4 py-3 text-sm">
          <span className="font-semibold">
            {leads.length} {leads.length === 1 ? "lead" : "leads"}
            {leads.length >= 500 ? " (mostrando os 500 mais recentes; use o CSV para todos)" : ""}
          </span>
        </div>
        {leads.length === 0 ? (
          <p className="px-4 py-12 text-center text-sm text-on-surface-variant">{temFiltro ? "Nenhum lead com esses filtros." : "Nenhum lead ainda. Eles aparecem aqui assim que alguém enviar o formulário."}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-sm">
              <thead className="bg-surface-container-low text-left text-[11px] uppercase tracking-wide text-on-surface-variant">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Nome</th>
                  <th className="px-4 py-2.5 font-semibold">WhatsApp</th>
                  <th className="px-4 py-2.5 font-semibold">Segmento</th>
                  <th className="px-4 py-2.5 font-semibold">Cargo</th>
                  <th className="px-4 py-2.5 font-semibold">Câmeras</th>
                  <th className="px-4 py-2.5 font-semibold">Data/hora</th>
                  <th className="px-4 py-2.5 font-semibold">Origem</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((l) => (
                  <tr key={l.id} className="border-t border-outline-variant/70 hover:bg-surface-container-lowest">
                    <td className="px-4 py-3">
                      <Link href={`/admin/leads/${l.id}`} className="flex items-center gap-2 font-semibold hover:text-primary">
                        {!l.visto_em && <span className="h-2 w-2 shrink-0 rounded-full bg-primary" title="Ainda não aberto" />}
                        {l.nome}
                      </Link>
                      {l.duplicado_de && <span className="mt-0.5 block text-xs text-[var(--color-on-warning-container)]">Duplicado (mesmo WhatsApp do #{l.duplicado_de})</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums">{mascaraWhatsapp(l.whatsapp)}</td>
                    <td className="px-4 py-3">{l.segmento}</td>
                    <td className="px-4 py-3">{l.cargo}</td>
                    <td className="whitespace-nowrap px-4 py-3">{l.faixa_cameras}</td>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums text-on-surface-variant">{dataHora(l.criado_em)}</td>
                    <td className="max-w-[12rem] truncate px-4 py-3 text-on-surface-variant" title={origemCurta(l)}>
                      {origemCurta(l)}
                    </td>
                    <td className="px-4 py-3">
                      <SeloStatus status={l.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
