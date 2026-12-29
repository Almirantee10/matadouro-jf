import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({ subsets: ["latin"] });
export const metadata: Metadata = { title: "Matadouro JF", description: "Gestão do matadouro — Grupo JF", robots: { index: false } };
export const viewport: Viewport = { themeColor: "#063D25" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR" className={geist.className}><body>{children}</body></html>;
}
