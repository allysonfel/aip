'use client';

import { useState, useTransition } from 'react';
import { Secao, Tabela } from '@/components/shopping/Comum';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { LojaDb, LojistaDb } from '@/lib/shopping/segurancaDb';
import { salvarLoja, salvarLojista } from '@/app/(sistema)/shopping-caruaru/(area-logada)/configuracoes/lojasAcoes';

const campo = 'h-10 w-full rounded-md border border-outline-variant bg-surface px-3 text-sm text-on-surface';

export function LojasLojistas({ lojas, lojistas }: { lojas: LojaDb[]; lojistas: LojistaDb[] }) {
  const [loja, setLoja] = useState<{ id?: number; nome: string; piso: string; luc: string; ativa: boolean } | null>(null);
  const [lojista, setLojista] = useState<{ id?: number; nome: string; username: string; senha: string; lojaId: number; ativo: boolean } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const rodar = (f: () => Promise<{ ok: boolean; erro?: string }>, fechar: () => void) =>
    iniciar(async () => {
      const r = await f();
      if (!r.ok) setErro(r.erro ?? 'Erro.');
      else {
        setErro(null);
        fechar();
      }
    });

  return (
    <Secao titulo="Lojas e lojistas (botão de furto)" descricao="Cada lojista entra em aipbrasil.com/shopping-caruaru/lojista com o próprio usuário e só vê o botão Avisar furto da sua loja.">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold text-on-surface">Lojas</p>
            <Button size="sm" variant="outline" onClick={() => setLoja({ nome: '', piso: 'T', luc: '', ativa: true })}>
              Nova loja
            </Button>
          </div>
          {loja && (
            <div className="mb-3 grid grid-cols-2 gap-2 rounded-md border border-outline-variant p-3">
              <input className={`${campo} col-span-2`} placeholder="Nome da loja" value={loja.nome} onChange={(e) => setLoja({ ...loja, nome: e.target.value })} />
              <select className={campo} value={loja.piso} onChange={(e) => setLoja({ ...loja, piso: e.target.value })}>
                <option value="T">Térreo</option>
                <option value="P1">Piso 1</option>
              </select>
              <input className={campo} placeholder="LUC (opcional)" value={loja.luc} onChange={(e) => setLoja({ ...loja, luc: e.target.value })} />
              {loja.id && (
                <label className="col-span-2 flex items-center gap-2 text-sm text-on-surface">
                  <input type="checkbox" checked={loja.ativa} onChange={(e) => setLoja({ ...loja, ativa: e.target.checked })} /> Ativa
                </label>
              )}
              <div className="col-span-2 flex gap-2">
                <Button size="sm" disabled={pendente} onClick={() => rodar(() => salvarLoja(loja), () => setLoja(null))}>
                  Salvar loja
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setLoja(null)}>
                  Cancelar
                </Button>
              </div>
            </div>
          )}
          <Tabela
            cabecalho={['Loja', 'Piso', 'Lojistas', '']}
            linhas={lojas.map((l) => [
              <span key="n" className={l.ativa ? '' : 'text-on-surface-variant line-through'}>{l.nome}</span>,
              l.piso === 'P1' ? 'Piso 1' : 'Térreo',
              String(l.lojistas),
              <button key="e" className="text-xs text-primary hover:underline" onClick={() => setLoja({ id: l.id, nome: l.nome, piso: l.piso, luc: l.luc ?? '', ativa: l.ativa })}>
                Editar
              </button>,
            ])}
          />
          {!lojas.length && <p className="mt-2 text-xs text-on-surface-variant">Nenhuma loja cadastrada.</p>}
        </div>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold text-on-surface">Lojistas</p>
            <Button size="sm" variant="outline" disabled={!lojas.length} onClick={() => setLojista({ nome: '', username: '', senha: '', lojaId: lojas.find((l) => l.ativa)?.id ?? 0, ativo: true })}>
              Novo lojista
            </Button>
          </div>
          {lojista && (
            <div className="mb-3 grid grid-cols-2 gap-2 rounded-md border border-outline-variant p-3">
              <input className={`${campo} col-span-2`} placeholder="Nome" value={lojista.nome} onChange={(e) => setLojista({ ...lojista, nome: e.target.value })} />
              <input className={campo} placeholder="Usuário" value={lojista.username} onChange={(e) => setLojista({ ...lojista, username: e.target.value })} />
              <input className={campo} type="password" placeholder={lojista.id ? 'Nova senha (opcional)' : 'Senha provisória'} value={lojista.senha} onChange={(e) => setLojista({ ...lojista, senha: e.target.value })} />
              <select className={`${campo} col-span-2`} value={lojista.lojaId} onChange={(e) => setLojista({ ...lojista, lojaId: Number(e.target.value) })}>
                {lojas.filter((l) => l.ativa || l.id === lojista.lojaId).map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nome}
                  </option>
                ))}
              </select>
              {lojista.id && (
                <label className="col-span-2 flex items-center gap-2 text-sm text-on-surface">
                  <input type="checkbox" checked={lojista.ativo} onChange={(e) => setLojista({ ...lojista, ativo: e.target.checked })} /> Ativo
                </label>
              )}
              <p className="col-span-2 text-[11px] text-on-surface-variant">No primeiro acesso o lojista troca a senha.</p>
              <div className="col-span-2 flex gap-2">
                <Button size="sm" disabled={pendente} onClick={() => rodar(() => salvarLojista({ ...lojista, senha: lojista.senha || undefined }), () => setLojista(null))}>
                  Salvar lojista
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setLojista(null)}>
                  Cancelar
                </Button>
              </div>
            </div>
          )}
          <Tabela
            cabecalho={['Nome', 'Usuário', 'Loja', '']}
            linhas={lojistas.map((u) => [
              <span key="n">
                {u.nome} {!u.ativo && <Badge variant="neutral">inativo</Badge>}
              </span>,
              u.username,
              u.loja ?? '—',
              <button key="e" className="text-xs text-primary hover:underline" onClick={() => setLojista({ id: u.id, nome: u.nome, username: u.username, senha: '', lojaId: u.loja_id ?? 0, ativo: u.ativo })}>
                Editar
              </button>,
            ])}
          />
          {!lojistas.length && <p className="mt-2 text-xs text-on-surface-variant">Nenhum lojista cadastrado.</p>}
        </div>
      </div>
      {erro && <p className="mt-3 text-sm text-error">{erro}</p>}
    </Secao>
  );
}
