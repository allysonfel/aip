import Script from "next/script";
import { bootstrapPixel } from "@/lib/leads/pixel";

/** Pixel da AIP: PageView ao abrir. Sem id configurado, não carrega nada. */
export default function PixelAip({ pixelId }: { pixelId: string }) {
  if (!pixelId) return null;
  return (
    <>
      <Script id="pixel-aip" strategy="afterInteractive">
        {bootstrapPixel(pixelId)}
      </Script>
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img height={1} width={1} alt="" style={{ display: "none" }} src={`https://www.facebook.com/tr?id=${pixelId}&ev=PageView&noscript=1`} />
      </noscript>
    </>
  );
}
