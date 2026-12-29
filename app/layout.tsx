import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import "./globals.css";

const fonte = DM_Sans({ subsets: ["latin"] });
export const metadata: Metadata = { title: "Matadouro JF", description: "Gestão do matadouro — Grupo JF", robots: { index: false } };
export const viewport: Viewport = { themeColor: "#2E1419" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR" className={fonte.className}><body>{children}</body></html>;
}
