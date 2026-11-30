import { TituloPagina } from '@/components/shopping/Comum';
import { ConfigAvisos } from '@/components/shopping/seguranca/Avisos';
import { exigirAba } from '@/lib/sessaoServidor';
import { obterModulos } from '@/lib/shopping/modulos';
import { eventos } from '@/lib/shopping/segurancaDb';
import { horaBR, textoEvento } from '@/lib/shopping/serializar';

export default async function AvisosPage() {
  const eu = await exigirAba('seg-avisos');
  const [cfg, ev] = await Promise.all([obterModulos(eu.empresaId), eventos(eu.empresaId, { limite: 200 })]);
  return (
    <div>
      <TituloPagina
        titulo="Avisos e autoridades"
        descricao="Para cada tipo de alerta: quem recebe, por onde e em quanto tempo o aviso sobe para o próximo responsável se ninguém confirmar. Aqui ficam também os contatos das autoridades e da segurança parceira usados no botão Acionar autoridade, e o histórico de todos os avisos."
      />
      <ConfigAvisos
        responsaveis={cfg.responsaveis}
        regras={cfg.regras}
        autoridades={cfg.autoridades}
        limites={cfg.limites}
        historico={ev.map((e) => ({ id: e.id, quando: horaBR(e.criado_em, true), alerta: e.titulo ?? '—', texto: textoEvento(e), acao: e.acao }))}
      />
    </div>
  );
}
