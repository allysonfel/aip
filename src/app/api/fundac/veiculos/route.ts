// Leitura de placas (etapa 4): busca das passagens de veículos por placa inteira ou parte, câmera, dia e horário.
// Só perfis autorizados; cada busca vai para o histórico (quem buscou, o quê e quando).
// A placa serve só para a segurança da feira: nada de consulta de dono, endereço ou serviço externo.
import { sql } from '@/lib/db';
import { camerasDoModo, guardarBusca } from '@/lib/fundac/buscaServidor';
import { combina, limparPlaca } from '@/lib/fundac/placas';
import { exigir, inteiro } from '@/lib/fundac/servidor';

export const dynamic = 'force-dynamic';

const MAX = 300;

type Linha = {
  id: number; camera_id: number; camera: string | null; passou_em: string; tipo: string; placa_lida: string; placa_corrigida: string | null;
  estado: string; padrao: string | null; conf: number | null; leituras: number; trocas: number[]; largura_placa_px: number | null; sentido: string | null;
  corrigido_por: string | null; corrigido_em: string | null; ocorrencia_id: number | null; tem_foto: boolean; tem_placa: boolean;
  alerta: { id: number; status: string; resultado: string } | null;
};

export async function GET() {
  const acesso = await exigir('buscar_placas');
  if (acesso instanceof Response) return acesso;
  const teste = acesso.ambiente === 'teste';
  const cameras = (await camerasDoModo(teste));
  const placas = await sql<{ id: number }[]>`select id from fundac_cameras where teste = ${teste} and leitura_placas`;
  const r = await sql<{ n: number; hoje: number; lidas: number; nl: number; de: string | null; ate: string | null }[]>`
    select count(*)::int as n,
      count(*) filter (where passou_em >= date_trunc('day', now() at time zone 'America/Recife') at time zone 'America/Recife')::int as hoje,
      count(*) filter (where estado = 'lida')::int as lidas, count(*) filter (where estado = 'nao_legivel')::int as nl,
      min(passou_em) as de, max(passou_em) as ate
    from fundac_veiculos where teste = ${teste}`;
  return Response.json({ cameras: cameras.map((c) => ({ ...c, placas: placas.some((p) => p.id === c.id) })), resumo: r[0] });
}

export async function POST(req: Request) {
  const acesso = await exigir('buscar_placas');
  if (acesso instanceof Response) return acesso;
  const teste = acesso.ambiente === 'teste';
  const b = (await req.json().catch(() => ({}))) as { placa?: string; cameras?: number[]; de?: string; ate?: string; estado?: string };
  const placa = limparPlaca(b.placa);
  const cams = Array.isArray(b.cameras) ? b.cameras.map(inteiro).filter((x): x is number => x != null) : [];
  const data = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);
  const de = data(b.de), ate = data(b.ate);
  const estado = ['lida', 'possivel', 'parcial', 'nao_legivel'].includes(String(b.estado)) ? String(b.estado) : null;
  const linhas = await sql<Linha[]>`
    select v.id, v.camera_id, coalesce(c.nome, v.camera_nome) as camera, v.passou_em, v.tipo, v.placa_lida, v.placa_corrigida, v.estado, v.padrao, v.conf,
      v.leituras, v.trocas, v.largura_placa_px, v.sentido, u.nome as corrigido_por, v.corrigido_em, v.ocorrencia_id,
      exists (select 1 from fundac_veiculo_fotos f where f.veiculo_id = v.id and f.tipo = 'veiculo') as tem_foto,
      exists (select 1 from fundac_veiculo_fotos f where f.veiculo_id = v.id and f.tipo = 'placa') as tem_placa,
      (select json_build_object('id', a.id, 'status', a.status, 'resultado', a.objeto->>'resultado') from fundac_alertas a where a.veiculo_id = v.id limit 1) as alerta
    from fundac_veiculos v
    left join fundac_cameras c on c.id = v.camera_id
    left join fundac_usuarios u on u.id = v.corrigido_por
    where v.teste = ${teste}
      and (${cams.length ? cams : null}::int[] is null or v.camera_id = any(${cams.length ? cams : null}::int[]))
      and (${de}::timestamptz is null or v.passou_em >= ${de}::timestamptz)
      and (${ate}::timestamptz is null or v.passou_em <= ${ate}::timestamptz)
      and (${estado}::text is null or v.estado = ${estado})
    order by v.passou_em desc limit 5000`;
  const achados = [];
  for (const l of linhas) {
    const efetiva = l.placa_corrigida ?? l.placa_lida;
    // a correção e a leitura original contam; a correção vale mais
    const c = combina(efetiva, placa) ?? (l.placa_corrigida ? (combina(l.placa_lida, placa) === 'exata' ? 'possivel' : null) : null);
    if (!c) continue;
    achados.push({ ...l, placa: efetiva, combina: c });
    if (achados.length >= MAX) break;
  }
  achados.reverse(); // em ordem no tempo
  await guardarBusca(acesso.usuario.id, teste, 'placa', { placa: placa || null, cameras: cams, de, ate, estado }, achados.length);
  return Response.json({ resultados: achados, limite: achados.length >= MAX });
}
