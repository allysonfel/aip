import { TituloPagina } from '@/components/shopping/Comum';
import { BuscaPessoas } from '@/components/shopping/busca/BuscaPessoas';
import { NotaLgpd } from '@/components/shopping/seguranca/Cena';
import { URL_MOTOR } from '@/lib/shopping/casos';
import { exigirAba } from '@/lib/sessaoServidor';

export default async function BuscaPessoasPage({ searchParams }: { searchParams: Promise<{ texto?: string; tipo?: string }> }) {
  const sp = await searchParams;
  const sessao = await exigirAba('busca-pessoas');
  return (
    <div>
      <TituloPagina
        titulo="Busca de pessoas"
        descricao="Criança perdida ou adulto procurado: descreva a roupa, o boné, a mochila, a idade, o gênero e a altura aproximada, ou envie uma foto. Em minutos o sistema mostra os candidatos mais parecidos, com câmera, horário e os últimos lugares onde a pessoa foi vista."
      />
      <BuscaPessoas urlMotor={URL_MOTOR} usuario={sessao.nome} textoInicial={(sp.texto ?? '').slice(0, 300)} adultoInicial={sp.tipo === 'adulto'} />
      <NotaLgpd className="mt-6" />
    </div>
  );
}
