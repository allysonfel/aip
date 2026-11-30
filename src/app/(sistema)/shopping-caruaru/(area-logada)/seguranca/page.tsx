import { TituloPagina } from '@/components/shopping/Comum';
import { NotaLgpd } from '@/components/shopping/seguranca/Cena';
import { AlertasPorModo } from '@/components/shopping/seguranca/ListaModo';
import { exigirAba } from '@/lib/sessaoServidor';
import { obterModulos } from '@/lib/shopping/modulos';
import { listarAlertas } from '@/lib/shopping/segurancaDb';
import { serializarAlertas } from '@/lib/shopping/serializar';

export default async function CentralAlertasPage() {
  const eu = await exigirAba('seg-alertas');
  const [cfg, lista] = await Promise.all([obterModulos(eu.empresaId), listarAlertas(eu.empresaId, { dias: 7 })]);
  const reais = await serializarAlertas(eu.empresaId, lista);
  return (
    <div>
      <TituloPagina
        titulo="Central de alertas"
        descricao="Tudo o que pede atenção da Segurança: movimentação suspeita, permanência fora do comum, briga, correria, aglomeração, furtos avisados pelos lojistas, lista de restrição, cerca digital e estacionamento. Cada alerta traz imagem, câmera, local na planta e o histórico de avisos. Ninguém é abordado automaticamente: a equipe confirma ou descarta."
      />
      <AlertasPorModo reais={reais} autoridades={cfg.autoridades} />
      <NotaLgpd className="mt-6" />
    </div>
  );
}
