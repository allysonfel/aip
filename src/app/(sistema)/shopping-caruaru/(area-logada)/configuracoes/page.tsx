import { TituloPagina } from '@/components/shopping/Comum';
import { exigirAba } from '@/lib/sessaoServidor';
import { obterConfiguracoes } from '@/lib/shopping/configuracoes';
import { FormConfiguracoes } from './FormConfiguracoes';
import { MotorDemonstracao } from '@/components/shopping/MotorDemonstracao';
import { LojasLojistas } from '@/components/shopping/seguranca/LojasLojistas';
import { listarLojas, listarLojistas } from '@/lib/shopping/segurancaDb';
import Link from 'next/link';

export default async function ConfiguracoesPage() {
  const sessao = await exigirAba('configuracoes');
  const { empresa_id: _e, atualizado_em, ...campos } = await obterConfiguracoes(sessao.empresaId);
  const [lojas, lojistas] = await Promise.all([listarLojas(sessao.empresaId), listarLojistas(sessao.empresaId)]);
  return (
    <div>
      <TituloPagina titulo="Configurações" descricao={`Só o administrador geral vê esta tela. Última alteração: ${atualizado_em.toLocaleString('pt-BR', { timeZone: campos.fuso, dateStyle: 'short', timeStyle: 'short' })}.`} />
      <div className="mb-6">
        <MotorDemonstracao />
      </div>
      <div className="mb-6">
        <LojasLojistas lojas={lojas} lojistas={lojistas} />
      </div>
      <p className="mb-6 text-sm text-on-surface-variant">
        Placas de aviso para imprimir (entrada do shopping e do estacionamento):{' '}
        <Link href="/shopping-caruaru/placas-aviso" className="font-medium text-primary hover:underline">
          abrir modelos
        </Link>
      </p>
      <FormConfiguracoes inicial={{ ...campos, deteccao_confianca: Number(campos.deteccao_confianca), deteccao_fps: Number(campos.deteccao_fps) }} />
    </div>
  );
}
