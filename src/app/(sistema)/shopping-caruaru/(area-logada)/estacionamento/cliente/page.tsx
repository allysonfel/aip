import { TituloPagina } from '@/components/shopping/Comum';
import { NotaLgpd } from '@/components/shopping/seguranca/Cena';
import { exigirAba } from '@/lib/sessaoServidor';
import { obterModulos } from '@/lib/shopping/modulos';
import { dadosReais } from '@/lib/shopping/estacPagina';
import { Secao, Tabela } from '@/components/shopping/Comum';
import { ListaPlacas, TogglesCliente, VagasEspeciais } from '@/components/shopping/estacionamento/Formularios';
import { AlertasPorModo } from '@/components/shopping/seguranca/ListaModo';
import { placasTela } from '@/lib/shopping/estacPagina';
import { formatarPlaca } from '@/lib/shopping/placas';
import { acessosRecentes, listarAlertas } from '@/lib/shopping/segurancaDb';
import { horaBR, serializarAlertas } from '@/lib/shopping/serializar';

export default async function Pagina() {
  const eu = await exigirAba('est-cliente');
  const [cfg, liberados, acessos, alertas] = await Promise.all([obterModulos(eu.empresaId), placasTela(eu.empresaId, 'liberado'), acessosRecentes(eu.empresaId), listarAlertas(eu.empresaId, { dias: 7, tipos: ['vaga_especial'] })]);
  void dadosReais;
  return (
    <div className="flex flex-col gap-6">
      <TituloPagina titulo="Estacionamento · Experiência do cliente" descricao="Onde parei meu carro, painel de vagas na entrada, acesso por placa para lojistas, funcionários, fornecedores e VIP, e vagas PCD e idoso." />
      <Secao titulo="Páginas para o público">
        <TogglesCliente painel={cfg.estac.painelEntradaAtivo} ondeparei={cfg.estac.ondepareiAtivo} />
      </Secao>
      <Secao titulo="Acesso por placa" descricao="Veículos liberados, com validade e horário. Cada acesso fica registrado. A integração com a cancela está preparada, ainda não ligada.">
        <ListaPlacas lista="liberado" placas={liberados} />
        <p className="mb-2 mt-5 text-sm font-semibold text-on-surface">Últimos acessos</p>
        <Tabela cabecalho={['Quando', 'Placa', 'Cancela', 'Resultado']} linhas={acessos.map((a) => [horaBR(a.em, true), formatarPlaca(a.placa), a.cancela ?? '—', a.liberado ? 'Liberado' : `Negado${a.motivo ? `: ${a.motivo}` : ''}`])} />
        {!acessos.length && <p className="text-xs text-on-surface-variant">Nenhum acesso registrado (a cancela ainda não está ligada).</p>}
      </Secao>
      <Secao titulo="Vagas especiais (PCD e idoso)" descricao="Marcadas no mapa da Ocupação. Alerta quando ocupadas por veículo sem credencial PCD ou idoso cadastrada no acesso por placa.">
        <VagasEspeciais vagas={cfg.estac.vagasEspeciais} setores={cfg.estac.setores} />
      </Secao>
      <div>
        <h2 className="mb-3 text-lg font-bold text-on-surface">Alertas de vagas especiais</h2>
        <AlertasPorModo reais={await serializarAlertas(eu.empresaId, alertas)} autoridades={cfg.autoridades} grupos={['estacionamento']} vazioReal="Nenhum alerta de vaga especial nos últimos 7 dias." />
      </div>
      <NotaLgpd />
    </div>
  );
}
