import { notFound } from 'next/navigation';
import { TituloPagina } from '@/components/bonanza/Comum';
import { PlayerLoja } from '@/components/bonanza/PlayerLoja';
import { CAMERAS, base, dadosCamera } from '@/lib/bonanza/loja-prevencao';

export const dynamic = 'force-dynamic';

export default async function AoVivo() {
  const cam = CAMERAS[0];
  const dados = await dadosCamera(cam.id);
  if (!dados) notFound();
  return (
    <div>
      <TituloPagina
        titulo="Câmera ao vivo"
        descricao="O que o motor vê: as zonas, cada pessoa com o seu número, quem está no alto valor (postura em análise) e os alertas na hora em que disparam. Dê o play."
      />
      <PlayerLoja dados={dados} video={`${base(cam.id)}/video.mp4`} />
    </div>
  );
}
