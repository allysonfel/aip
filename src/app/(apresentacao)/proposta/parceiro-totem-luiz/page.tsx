import type { Metadata } from "next";
import Proposta from "./Proposta";

// Página oculta: sem link no site, fora do sitemap e com noindex/nofollow
// (o layout do grupo já marca robots; repetido aqui por segurança).
export const metadata: Metadata = {
  title: { absolute: "AIP | Parceria em Totens" },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function PropostaParceiroTotemLuiz() {
  return <Proposta />;
}
