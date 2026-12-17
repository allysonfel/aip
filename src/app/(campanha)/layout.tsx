import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import "../(site)/site-theme.css";

const barlow = Barlow({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-barlow", display: "swap" });
const barlowCondensed = Barlow_Condensed({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-barlow-condensed", display: "swap" });

// Páginas de campanha (landing /forms): <html> própria, mesma identidade do
// site (site-theme.css, Barlow), sem menu nem rodapé do site, fora do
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
    <html lang="pt-BR" data-scroll-behavior="smooth" className={`${barlow.variable} ${barlowCondensed.variable}`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
