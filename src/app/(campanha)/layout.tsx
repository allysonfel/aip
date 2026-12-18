import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter_Tight } from "next/font/google";
import "../(site)/site-theme.css";
import "../(site)/identidade.css";

const editorial = Inter_Tight({ subsets: ["latin"], weight: ["300", "400", "500", "600"], variable: "--shield-editorial", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], weight: ["400"], variable: "--shield-mono", display: "swap" });

// Páginas de campanha (landing /forms): <html> própria, mesma identidade do
// site (site-theme.css + identidade.css), sem menu nem rodapé do site, fora do
// sitemap e com noindex/nofollow.
export const metadata: Metadata = {
  metadataBase: new URL("https://aipbrasil.com"),
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  icons: {
    icon: [
      { url: "/site/aip-icone-48.png", sizes: "48x48", type: "image/png" },
      { url: "/site/aip-icone-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/site/aip-icone-apple.png",
  },
};

export const viewport: Viewport = { themeColor: "#000000" };

export default function CampanhaLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" data-scroll-behavior="smooth" className={`id-shield ${editorial.variable} ${mono.variable}`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
