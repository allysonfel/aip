// Alertas do modo atual (Real ou Teste; nunca os dois).
import { sql } from '@/lib/db';
import { exigir } from '@/lib/fundac/servidor';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const acesso = await exigir('ver_alertas');
  if (acesso instanceof Response) return acesso;
  const u = new URL(req.url);
  const limite = Math.min(500, Math.max(1, Number(u.searchParams.get('limite')) || 100));
  const status = u.searchParams.get('status') || null;
  const camera = Number(u.searchParams.get('camera')) || null;
  const area = Number(u.searchParams.get('area')) || null;
  const teste = acesso.ambiente === 'teste';
  const alertas = await sql`
    select a.id, a.tipo, a.gravidade, a.descricao, a.status, a.camera_id, coalesce(c.nome, a.camera_nome) as camera, a.area_id, coalesce(ar.nome, a.area_nome) as area,
      a.criado_em, a.atualizado_em, a.objeto, a.teste, a.entrou_em, a.saiu_em, a.duracao_s::float as duracao_s, a.ocorrencia_id,
      round(extract(epoch from (a.criado_em - a.entrou_em))::numeric, 1)::float as espera_s,
      (select json_build_object('resultado', m.resultado, 'motivo', m.motivo, 'por', us.nome, 'em', m.criado_em) from fundac_marcacoes m
         left join fundac_usuarios us on us.id = m.usuario_id where m.alerta_id = a.id order by m.criado_em desc limit 1) as marcacao,
      exists (select 1 from fundac_fotos f where f.alerta_id = a.id) as tem_foto,
      exists (select 1 from fundac_fogo_clipes v where v.alerta_id = a.id) as tem_clipe
    from fundac_alertas a
    left join fundac_cameras c on c.id = a.camera_id
    left join fundac_areas ar on ar.id = a.area_id
    where a.teste = ${teste}
      and (${status}::text is null or a.status = ${status})
      and (${camera}::int is null or a.camera_id = ${camera})
      and (${area}::int is null or a.area_id = ${area})
    order by (a.status = 'aberto' and a.gravidade = 'critico') desc, a.criado_em desc limit ${limite}`; // fumaça e fogo aberto (crítico): sempre no topo
  return Response.json({ alertas });
}
