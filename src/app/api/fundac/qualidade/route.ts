// Qualidade da cerca digital, por câmera e por área: certos, errados (e motivo), entradas perdidas
// e o tempo entre a pessoa entrar e o aviso aparecer (meta: até 5 s, contando os 2 s mínimos).
import { sql } from '@/lib/db';
import { exigir } from '@/lib/fundac/servidor';

export const dynamic = 'force-dynamic';

export async function GET() {
  const acesso = await exigir('ver_alertas');
  if (acesso instanceof Response) return acesso;
  const teste = acesso.ambiente === 'teste';
  const linhas = await sql`
    with al as (
      select a.*, (select m.motivo from fundac_marcacoes m where m.alerta_id = a.id order by m.criado_em desc limit 1) as motivo,
        extract(epoch from (a.criado_em - a.entrou_em)) as espera
      from fundac_alertas a where a.teste = ${teste} and a.tipo = 'Cerca digital'
    )
    select coalesce(c.nome, al.camera_nome, 'Câmera apagada') as camera, al.camera_id, al.area_id, coalesce(ar.nome, al.area_nome, 'Área apagada') as area,
      count(*)::int as alertas,
      count(*) filter (where al.status = 'confirmado')::int as certos,
      count(*) filter (where al.status = 'descartado')::int as errados,
      count(*) filter (where al.status = 'aberto')::int as abertos,
      round(avg(al.espera)::numeric, 1)::float as espera_media,
      round(max(al.espera)::numeric, 1)::float as espera_max,
      count(*) filter (where al.espera <= 5)::int as dentro_meta,
      (select count(*)::int from fundac_perdidas p where p.area_id = al.area_id and p.teste = ${teste}) as perdidas
    from al left join fundac_cameras c on c.id = al.camera_id left join fundac_areas ar on ar.id = al.area_id
    group by 1, 2, 3, 4 order by 1, 4`;
  const motivos = await sql`
    select a.area_id, m.motivo, count(*)::int as n from fundac_marcacoes m join fundac_alertas a on a.id = m.alerta_id
    where a.teste = ${teste} and m.motivo is not null and m.id in (select max(id) from fundac_marcacoes group by alerta_id)
    group by 1, 2`;
  return Response.json({ linhas, motivos });
}
