"use client";
import { Download } from "lucide-react";
import type { Planilha } from "@/lib/excel";

export function BaixarExcel({ arquivo, ...planilha }: Planilha & { arquivo: string }) {
  return <button type="button" className="claro" onClick={async () => (await import("@/lib/excel")).baixarExcel(arquivo, planilha)}><Download size={16} />Baixar em Excel</button>;
}
