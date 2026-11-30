import { TituloPagina } from '@/components/shopping/Comum';
import { NotaLgpd } from '@/components/shopping/seguranca/Cena';
import { ListaFurtos, type FurtoTela } from '@/components/shopping/seguranca/Furtos';
import { exigirAba } from '@/lib/sessaoServidor';
import { eventos, listarFurtos } from '@/lib/shopping/segurancaDb';
import { horaBR, textoEvento } from '@/lib/shopping/serializar';

export default async function FurtosPage() {
  const eu = await exigirAba('seg-furtos');
  const [furtos, ev] = await Promise.all([listarFurtos(eu.empresaId, { dias: 30 }), eventos(eu.empresaId, { limite: 1500 })]);
  const reais: FurtoTela[] = furtos.map((f) => {
    const d = f.descricao as Record<string, string>;
    const texto = [d.genero, d.idade && `${d.idade} anos`, [d.cimaTipo, d.cimaCor].filter(Boolean).join(' '), [d.baixoTipo, d.baixoCor].filter(Boolean).join(' '), d.bone === 'sim' && 'boné', d.mochila === 'sim' && 'mochila', d.texto].filter(Boolean).join(', ');
    return {
      id: f.id,
      loja: f.loja ?? '—',
      oQue: f.o_que,
      quando: horaBR(f.criado_em, true),
      ocorrido: horaBR(f.ocorrido_em),
      descricao: texto,
      foto: f.foto,
      status: f.status,
      lojista: f.usuario_nome,
      atencaoAte: f.atencao_ate && f.atencao_ate.getTime() > Date.now() ? horaBR(f.atencao_ate) : null,
      linha: ev.filter((e) => e.alerta_id === f.alerta_id && f.alerta_id).reverse().map((e) => ({ quando: horaBR(e.criado_em), texto: textoEvento(e) })),
    };
  });
  return (
    <div>
      <TituloPagina
        titulo="Avisos de furto"
        descricao="Avisos enviados pelos lojistas pelo botão Avisar furto. A cada aviso, a Segurança recebe o alerta, o sistema procura a pessoa nas câmeras com a descrição do lojista e as câmeras das saídas ficam em atenção. O lojista acompanha a situação no celular."
      />
      <ListaFurtos reais={reais} />
      <p className="mt-6 text-xs text-on-surface-variant">Página do lojista: aipbrasil.com/shopping-caruaru/lojista · lojas e lojistas são cadastrados em Configurações.</p>
      <NotaLgpd className="mt-2" />
    </div>
  );
}
