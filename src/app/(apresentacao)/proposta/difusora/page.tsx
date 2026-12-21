import type { Metadata } from "next";
import { Geist_Mono, Inter_Tight } from "next/font/google";
import Apresentacao from "./Apresentacao";
import "./difusora.css";

// Página oculta: sem link no site, fora do sitemap e com noindex/nofollow
// (o layout do grupo já marca robots; repetido aqui por segurança).
// Identidade nova da AIP só nesta proposta: Inter Tight + Geist Mono.
const editorial = Inter_Tight({ subsets: ["latin"], weight: ["300", "400", "500"], display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], weight: ["400"], display: "swap" });

export const metadata: Metadata = {
  title: { absolute: "AIP | Shopping Difusora" },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function DifusoraProposta() {
  return (
    <>
      <style>{`html:has(.ap-difusora){--df-editorial:${editorial.style.fontFamily};--df-mono:${mono.style.fontFamily};--font-barlow:var(--df-editorial);--font-barlow-condensed:var(--df-editorial);}`}</style>
      <Apresentacao />
    </>
  );
}
