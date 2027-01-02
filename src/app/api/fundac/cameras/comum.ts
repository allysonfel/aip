import 'server-only';
import { sql } from '@/lib/db';

// Campos que podem ir para a tela. O endereço (e a senha dentro dele) NUNCA vai: só "tem_endereco".
export async function listarCameras(teste: boolean, id?: number) {
  return sql`
    select c.id, c.nome, c.area, c.codigo_plano, c.fonte, (c.endereco_cifrado is not null) as tem_endereco,
      c.video_id, v.nome as video_nome, c.teste, c.ligada, c.status, c.status_em, c.fps, c.largura, c.altura, c.criado_em,
      c.leitura_placas, c.sentido_placas, c.deteccao_fogo, c.fogo_segundos, c.fogo_ignorar
    from fundac_cameras c left join fundac_videos v on v.id = c.video_id
    where c.teste = ${teste} and (${id ?? null}::int is null or c.id = ${id ?? null})
    order by c.nome`;
}

/** Vídeo de teste: só um ligado por vez. Ao ligar um, os outros desligam. */
export async function desligarOutrosTestes(manter: number) {
  return sql<{ id: number }[]>`update fundac_cameras set ligada = false, atualizado_em = now() where teste and ligada and id <> ${manter} returning id`;
}

export function enderecoValido(e: unknown): e is string {
  return typeof e === 'string' && /^rtsps?:\/\/\S{3,}$/i.test(e.trim()) && e.length < 500;
}
