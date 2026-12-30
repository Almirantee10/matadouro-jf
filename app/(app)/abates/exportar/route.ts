import { exigir } from "@/lib/auth";
import { listarAbates, listarTitulos } from "@/lib/dados";
import { excel } from "@/lib/excel";
import { veFinanceiro } from "@/lib/permissoes";

export async function GET(req: Request) {
  const p = await exigir("abates", "exportar");
  const fin = veFinanceiro(p);
  const lista = await listarAbates(Object.fromEntries(new URL(req.url).searchParams), fin);
  const falta = new Map((fin ? await listarTitulos() : []).map((t) => [t.id, Number(t.falta)]));
  const arquivo = await excel({
    titulo: "Lançamentos de abates", nota: `${lista.length} lançamentos`,
    colunas: ["Data", "Cliente", "Brinco", "Parte", "Peso (kg)", ...(fin ? ["Valor", "Recebido", "Conta"] : [])],
    formatos: ["data", "texto", "texto", "texto", "numero", ...(fin ? ["reais", "texto", "texto"] as const : [])],
    linhas: lista.map((a) => [a.data, a.clientes?.nome, a.brinco, a.parte === "banda" ? "Banda" : "Inteiro", Number(a.peso_kg),
      ...(fin ? [Number(a.abate_valores?.valor ?? 0), falta.get(a.id) ? "Não" : "Sim", a.abate_valores?.conta] : [])]),
  });
  return new Response(arquivo, {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": 'attachment; filename="abates.xlsx"' },
  });
}
