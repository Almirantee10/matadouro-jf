import { redirect } from "next/navigation";
import { exigir } from "@/lib/auth";
import { emAberto } from "@/lib/contas";
import { celulaCsv } from "@/lib/csv";
import { listarTitulos, nomesClientes } from "@/lib/dados";
import { data, numero } from "@/lib/format";
import { veFinanceiro } from "@/lib/permissoes";

export async function GET() {
  const p = await exigir("financeiro", "exportar");
  if (!veFinanceiro(p)) redirect("/");
  const [titulos, nomes] = await Promise.all([listarTitulos(), nomesClientes()]);
  const linhas = [["Cliente", "Origem", "Vencimento", "Valor", "Recebido", "Falta"],
    ...emAberto(titulos).map((g) => [nomes.get(g.cliente_id), g.origem, data(g.vencimento), numero(g.valor, 2), numero(g.pago, 2), numero(g.falta, 2)])];
  return new Response("﻿" + linhas.map((l) => l.map(celulaCsv).join(";")).join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="contas-a-receber.csv"' },
  });
}
