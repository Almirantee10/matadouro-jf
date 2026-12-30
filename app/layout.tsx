import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import { Protecao } from "@/components/Protecao";
import "./globals.css";

const fonte = DM_Sans({ subsets: ["latin"] });
const descricao = "Gestão de abates, vendas e recebimentos do Grupo JF.";
export const metadata: Metadata = {
  metadataBase: new URL("https://matadouro-jf.vercel.app"),
  title: "Matadouro JF", description: descricao, robots: { index: false, follow: false },
  // Como o link aparece quando é enviado no WhatsApp.
  openGraph: { type: "website", locale: "pt_BR", siteName: "Matadouro JF", title: "Matadouro JF", description: descricao },
  twitter: { card: "summary_large_image", title: "Matadouro JF", description: descricao },
};
export const viewport: Viewport = { themeColor: "#2E1419" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR" className={fonte.className}><body>{children}<Protecao /></body></html>;
}
