import { sql } from '@/lib/db';
import { areaDistante, type Escala, type Ponto } from '@/lib/fundac/cerca';
import { motor } from '@/lib/fundac/servidor';

export async function listarAreas(cameraId: number) {
  const linhas = await sql`
    select a.id, a.camera_id, a.nome, a.poligono, a.alvo, a.dias, to_char(a.hora_inicio, 'HH24:MI') as hora_inicio, to_char(a.hora_fim, 'HH24:MI') as hora_fim,
      a.tempo_min_s::float as tempo_min_s, a.ativa, a.distante, a.atualizado_em, u.nome as atualizado_por
    from fundac_areas a left join fundac_usuarios u on u.id = a.atualizado_por
    where a.camera_id = ${cameraId} order by a.id`;
  // garante a lista de pontos mesmo se o banco devolver texto
  return linhas.map((l) => ({ ...l, poligono: typeof l.poligono === 'string' ? JSON.parse(l.poligono) : l.poligono }));
}

export async function cameraDoModo(id: number, teste: boolean) {
  const r = await sql<{ id: number; nome: string }[]>`select id, nome from fundac_cameras where id = ${id} and teste = ${teste}`;
  return r[0] ?? null;
}

/** Usa a altura típica das pessoas que o motor já viu naquela parte da imagem. */
export async function calcularDistante(cameraId: number, poligono: Ponto[]): Promise<boolean> {
  let escala: Escala | null = null;
  try {
    const r = await motor(`/escala/${cameraId}`);
    if (r.ok) escala = (await r.json()) as Escala;
  } catch {
    /* motor fora do ar: usa a posição */
  }
  return areaDistante(poligono, escala).distante;
}

export const avisarAreas = (cameraId: number) => sql`select pg_notify('fundac_eventos', ${JSON.stringify({ tipo: 'areas', camera: cameraId })})`;
