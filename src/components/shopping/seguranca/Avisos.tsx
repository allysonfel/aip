'use client';

import { useState, useTransition } from 'react';
import { Secao, Tabela } from '@/components/shopping/Comum';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import type { Autoridade, LimitesSeguranca, RegraAviso, Responsavel } from '@/lib/shopping/modulosTipos';
import { CANAIS_ATIVOS, NOME_CANAL, NOME_GRUPO, TIPOS_ALERTA, TIPOS_IDS, type Canal, type TipoAlerta } from '@/lib/shopping/tiposAlerta';
import { enviarAlertaTeste, salvarAvisos, salvarLimitesSeguranca } from '@/app/(sistema)/shopping-caruaru/(area-logada)/seguranca/acoes';

const campo = 'h-9 w-full rounded-md border border-outline-variant bg-surface px-2 text-sm text-on-surface';
const CANAIS: Canal[] = ['painel', 'celular', 'whatsapp', 'email', 'sms'];

export function ConfigAvisos({ responsaveis: r0, regras: g0, autoridades: a0, limites: l0, historico }: { responsaveis: Responsavel[]; regras: Record<TipoAlerta, RegraAviso>; autoridades: Autoridade[]; limites: LimitesSeguranca; historico: { id: number; quando: string; alerta: string; texto: string; acao: string }[] }) {
  const [resp, setResp] = useState(r0);
  const [regras, setRegras] = useState(g0);
  const [aut, setAut] = useState(a0);
  const [lim, setLim] = useState(l0);
  const [msg, setMsg] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const [teste, setTeste] = useState<TipoAlerta>('briga');
  const mr = (t: TipoAlerta, p: Partial<RegraAviso>) => setRegras((g) => ({ ...g, [t]: { ...g[t], ...p } }));
  const grupos = [...new Set(TIPOS_IDS.map((t) => TIPOS_ALERTA[t].grupo))];

  return (
    <div className="flex flex-col gap-6">
      <Secao titulo="Responsáveis" descricao="A ordem da regra define a escada de escalonamento." acao={<Button size="sm" variant="outline" onClick={() => setResp((l) => [...l, { id: `r${Date.now().toString(36)}`, nome: 'Novo responsável', cargo: '', telefone: '', whatsapp: '', email: '' }])}>Novo responsável</Button>}>
        <div className="flex flex-col gap-2">
          {resp.map((x) => {
            const m = (p: Partial<Responsavel>) => setResp((l) => l.map((y) => (y.id === x.id ? { ...y, ...p } : y)));
            return (
              <div key={x.id} className="grid grid-cols-2 gap-2 md:grid-cols-6">
                <input className={campo} value={x.nome} onChange={(e) => m({ nome: e.target.value })} placeholder="Nome" aria-label="Nome" />
                <input className={campo} value={x.cargo} onChange={(e) => m({ cargo: e.target.value })} placeholder="Cargo" aria-label="Cargo" />
                <input className={campo} value={x.telefone} onChange={(e) => m({ telefone: e.target.value })} placeholder="Telefone" aria-label="Telefone" />
                <input className={campo} value={x.whatsapp} onChange={(e) => m({ whatsapp: e.target.value })} placeholder="WhatsApp" aria-label="WhatsApp" />
                <input className={campo} value={x.email} onChange={(e) => m({ email: e.target.value })} placeholder="E-mail" aria-label="E-mail" />
                <button className="text-left text-xs text-error hover:underline" onClick={() => setResp((l) => l.filter((y) => y.id !== x.id))}>Excluir</button>
              </div>
            );
          })}
        </div>
      </Secao>

      <Secao titulo="Quem recebe cada alerta" descricao={`Ligados hoje: ${CANAIS_ATIVOS.map((c) => NOME_CANAL[c]).join(' e ')} (painel aberto, com som e notificação do navegador). WhatsApp, e-mail e SMS ficam preparados: o aviso é registrado e sai assim que a integração for ligada.`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="text-xs text-on-surface-variant">
              <tr>
                <th className="py-2 font-medium">Alerta</th>
                <th className="py-2 font-medium">Canais</th>
                <th className="py-2 font-medium">1º</th>
                <th className="py-2 font-medium">2º (se ninguém confirmar)</th>
                <th className="py-2 font-medium">3º</th>
                <th className="py-2 font-medium">Escalonar em</th>
              </tr>
            </thead>
            {grupos.map((g) => (
              <tbody key={g}>
                <tr><td colSpan={6} className="pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">{NOME_GRUPO[g]}</td></tr>
                {TIPOS_IDS.filter((t) => TIPOS_ALERTA[t].grupo === g).map((t) => {
                  const r = regras[t];
                  return (
                    <tr key={t} className="border-t border-outline-variant/50">
                      <td className="py-1.5 pr-2">
                        <label className="flex items-center gap-2"><input type="checkbox" checked={r.ativo} onChange={(e) => mr(t, { ativo: e.target.checked })} /> {TIPOS_ALERTA[t].nome}</label>
                      </td>
                      <td className="py-1.5 pr-2">
                        <div className="flex flex-wrap gap-1">
                          {CANAIS.map((c) => (
                            <button key={c} onClick={() => mr(t, { canais: r.canais.includes(c) ? r.canais.filter((x) => x !== c) : [...r.canais, c] })} className={cn('rounded-sm px-1.5 py-0.5 text-[11px]', r.canais.includes(c) ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface-variant')} title={CANAIS_ATIVOS.includes(c) ? 'ligado' : 'preparado'}>
                              {NOME_CANAL[c].replace('Notificação no celular', 'Celular')}
                            </button>
                          ))}
                        </div>
                      </td>
                      {[0, 1, 2].map((n) => (
                        <td key={n} className="py-1.5 pr-2">
                          <select className={campo} value={r.destinatarios[n] ?? ''} onChange={(e) => { const d = [...r.destinatarios]; d[n] = e.target.value; mr(t, { destinatarios: d.filter(Boolean) }); }} aria-label={`${n + 1}º responsável`}>
                            <option value="">—</option>
                            {resp.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
                          </select>
                        </td>
                      ))}
                      <td className="py-1.5">
                        <div className="flex items-center gap-1"><input type="number" min={1} max={120} className={`${campo} w-16`} value={r.escalonarMin} onChange={(e) => mr(t, { escalonarMin: Number(e.target.value) })} aria-label="Minutos" /> min</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            ))}
          </table>
        </div>
      </Secao>

      <Secao titulo="Autoridades e segurança parceira" descricao="Usados no botão Acionar autoridade de cada alerta. O telefone de emergência 190 aparece sempre." acao={<Button size="sm" variant="outline" onClick={() => setAut((l) => [...l, { id: `a${Date.now().toString(36)}`, nome: 'Novo contato', telefone: '', whatsapp: '', email: '' }])}>Novo contato</Button>}>
        <div className="flex flex-col gap-2">
          {aut.map((x) => {
            const m = (p: Partial<Autoridade>) => setAut((l) => l.map((y) => (y.id === x.id ? { ...y, ...p } : y)));
            return (
              <div key={x.id} className="grid grid-cols-2 gap-2 md:grid-cols-5">
                <input className={campo} value={x.nome} onChange={(e) => m({ nome: e.target.value })} placeholder="Nome" aria-label="Nome" />
                <input className={campo} value={x.telefone} onChange={(e) => m({ telefone: e.target.value })} placeholder="Telefone" aria-label="Telefone" />
                <input className={campo} value={x.whatsapp} onChange={(e) => m({ whatsapp: e.target.value })} placeholder="WhatsApp" aria-label="WhatsApp" />
                <input className={campo} value={x.email} onChange={(e) => m({ email: e.target.value })} placeholder="E-mail" aria-label="E-mail" />
                <button className="text-left text-xs text-error hover:underline" onClick={() => setAut((l) => l.filter((y) => y.id !== x.id))}>Excluir</button>
              </div>
            );
          })}
        </div>
      </Secao>

      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={pendente} onClick={() => iniciar(async () => { const r = await salvarAvisos(resp, regras, aut); setMsg(r.ok ? 'Regras de aviso salvas.' : r.erro); })}>Salvar responsáveis, regras e contatos</Button>
        {msg && <Badge variant={msg.endsWith('salvas.') || msg.endsWith('salvos.') || msg.startsWith('Alerta de teste') ? 'success' : 'error'}>{msg}</Badge>}
      </div>

      <Secao titulo="Limites dos alertas de segurança" descricao="Quando o motor gera cada alerta.">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Num r="Ronda: voltas ao mesmo ponto" v={lim.rondaVoltas} on={(v) => setLim({ ...lim, rondaVoltas: v })} />
          <Num r="Ronda: dentro de (min)" v={lim.rondaJanelaMin} on={(v) => setLim({ ...lim, rondaJanelaMin: v })} />
          <Num r="Parado em corredor de serviço (min)" v={lim.permanenciaMin.servico} on={(v) => setLim({ ...lim, permanenciaMin: { ...lim.permanenciaMin, servico: v } })} />
          <Num r="Parado em saída de emergência (min)" v={lim.permanenciaMin.emergencia} on={(v) => setLim({ ...lim, permanenciaMin: { ...lim.permanenciaMin, emergencia: v } })} />
          <Num r="Parado no estacionamento (min)" v={lim.permanenciaMin.estacionamento} on={(v) => setLim({ ...lim, permanenciaMin: { ...lim.permanenciaMin, estacionamento: v } })} />
          <Num r="Parado na entrada de loja (min)" v={lim.permanenciaMin.loja} on={(v) => setLim({ ...lim, permanenciaMin: { ...lim.permanenciaMin, loja: v } })} />
          <Num r="Correria: pessoas correndo" v={lim.correriaPessoas} on={(v) => setLim({ ...lim, correriaPessoas: v })} />
          <Num r="Aglomeração: pessoas por m²" v={lim.aglomeracaoPessoasM2} passo={0.1} on={(v) => setLim({ ...lim, aglomeracaoPessoasM2: v })} />
          <Num r="Furto: saídas em atenção (min)" v={lim.furtoAtencaoMin} on={(v) => setLim({ ...lim, furtoAtencaoMin: v })} />
          <Num r="Furto: busca nos últimos (min)" v={lim.furtoJanelaMin} on={(v) => setLim({ ...lim, furtoJanelaMin: v })} />
          <Num r="Restrição: semelhança mínima (%)" v={lim.restricaoSemelhancaMin} on={(v) => setLim({ ...lim, restricaoSemelhancaMin: v })} />
          <Num r="Restrição: validade padrão (meses)" v={lim.restricaoValidadeMeses} on={(v) => setLim({ ...lim, restricaoValidadeMeses: v })} />
        </div>
        <Button className="mt-3" size="sm" disabled={pendente} onClick={() => iniciar(async () => { const r = await salvarLimitesSeguranca(lim); setMsg(r.ok ? 'Limites salvos.' : r.erro); })}>Salvar limites</Button>
      </Secao>

      <Secao titulo="Teste dos avisos" descricao="Cria um alerta de teste real na Central: confira se o painel e o celular avisam e se o escalonamento funciona.">
        <div className="flex flex-wrap items-center gap-2">
          <select className={`${campo} w-64`} value={teste} onChange={(e) => setTeste(e.target.value as TipoAlerta)} aria-label="Tipo do teste">
            {TIPOS_IDS.map((t) => <option key={t} value={t}>{TIPOS_ALERTA[t].nome}</option>)}
          </select>
          <Button size="sm" variant="outline" disabled={pendente} onClick={() => iniciar(async () => { const r = await enviarAlertaTeste(teste); setMsg(r.ok ? 'Alerta de teste criado na Central.' : r.erro); })}>Enviar alerta de teste</Button>
        </div>
      </Secao>

      <Secao titulo="Histórico de avisos" descricao="Todos os avisos enviados, escalonamentos, confirmações e acionamentos de autoridade (últimos 200).">
        <Tabela cabecalho={['Quando', 'Alerta', 'O que aconteceu']} linhas={historico.map((h) => [h.quando, h.alerta, h.texto])} />
        {!historico.length && <p className="text-sm text-on-surface-variant">Nada ainda.</p>}
      </Secao>
    </div>
  );
}

function Num({ r, v, on, passo = 1 }: { r: string; v: number; on: (v: number) => void; passo?: number }) {
  return (
    <label className="block text-xs text-on-surface-variant">
      {r}
      <input type="number" step={passo} value={v} onChange={(e) => on(Number(e.target.value))} className={campo} />
    </label>
  );
}
