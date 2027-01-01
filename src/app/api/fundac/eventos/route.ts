// Eventos ao vivo (Server-Sent Events) do modo Real/Teste. O motor avisa pelo banco
// (pg_notify 'fundac_eventos'); aqui cada aviso é filtrado pelo modo de quem está vendo.
import { sql } from '@/lib/db';
import { exigir } from '@/lib/fundac/servidor';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(req: Request) {
  const acesso = await exigir();
  if (acesso instanceof Response) return acesso;
  const teste = acesso.ambiente === 'teste';
  const codificar = new TextEncoder();
  let fechar: () => void = () => {};
  const corpo = new ReadableStream({
    async start(ctrl) {
      const enviar = (dados: unknown) => {
        try {
          ctrl.enqueue(codificar.encode(`data: ${JSON.stringify(dados)}\n\n`));
        } catch {
          fechar();
        }
      };
      enviar({ tipo: 'conectado' });
      const camerasDoModo = new Set<number>();
      const carregarCameras = async () => {
        const r = await sql<{ id: number }[]>`select id from fundac_cameras where teste = ${teste}`;
        camerasDoModo.clear();
        r.forEach((c) => camerasDoModo.add(c.id));
      };
      await carregarCameras();
      const escuta = await sql.listen('fundac_eventos', (texto) => {
        try {
          const e = JSON.parse(texto) as { tipo: string; teste?: boolean; id?: number };
          if ((e.tipo === 'alerta' || e.tipo === 'alerta_atualizado' || e.tipo === 'ocorrencia' || e.tipo === 'veiculo') && e.teste !== teste) return;
          if (e.tipo === 'camera' || e.tipo === 'areas') {
            if (e.tipo === 'areas') (e as { id?: number }).id = (e as unknown as { camera: number }).camera;
            if (!camerasDoModo.has(Number(e.id))) { void carregarCameras().then(() => { if (camerasDoModo.has(Number(e.id))) enviar(e); }); return; }
          }
          enviar(e);
        } catch {
          /* ignora aviso malformado */
        }
      });
      const pulso = setInterval(() => {
        try {
          ctrl.enqueue(codificar.encode(': pulso\n\n'));
        } catch {
          fechar();
        }
      }, 25_000);
      fechar = () => {
        clearInterval(pulso);
        void escuta.unlisten().catch(() => {});
        try { ctrl.close(); } catch { /* já fechado */ }
      };
      req.signal.addEventListener('abort', () => fechar());
    },
    cancel() {
      fechar();
    },
  });
  return new Response(corpo, {
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' },
  });
}
