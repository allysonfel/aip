import type { Metadata } from "next";
import { Geist_Mono, Inter_Tight } from "next/font/google";
import { notFound } from "next/navigation";
import Inicio from "../page";
import "./shield.css";

// Prévia da identidade "editorial técnica" (inspirada no guia Shield X-BAT)
// sobre a página inicial, com as cores da AIP. Página oculta: noindex, fora do
// sitemap, só em português. O CSS só vale quando .id-shield está na página.
const editorial = Inter_Tight({ subsets: ["latin"], weight: ["300", "400", "500"], display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], weight: ["400"], display: "swap" });

export const metadata: Metadata = {
  title: "Prévia de identidade",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default async function PreviaIdentidade({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (lang !== "pt") notFound();
  return (
    <div className="id-shield">
      <style>{`html:has(.id-shield){--shield-editorial:${editorial.style.fontFamily};--shield-mono:${mono.style.fontFamily};}`}</style>
      <Inicio />
    </div>
  );
}
