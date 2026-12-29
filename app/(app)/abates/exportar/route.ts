import { exigir } from "@/lib/auth";
import { listarAbates, listarTitulos } from "@/lib/dados";
import { data, numero } from "@/lib/format";
import { veFinanceiro } from "@/lib/permissoes";
import { celulaCsv } from "@/lib/csv";

export async function GET(req: Request) {
  const p = await exigir("abates", "exportar");
  const fin = veFinanceiro(p);
  const lista = await listarAbates(Object.fromEntries(new URL(req.url).searchParams), fin);
  const falta = new Map((fin ? await listarTitulos() : []).map((t) => [t.id, Number(t.falta)]));
  const linhas = [
    ["Data", "Cliente", "Brinco", "Parte", "Peso kg", ...(fin ? ["Valor", "Recebido", "Conta"] : [])],
    ...lista.map((a) => [data(a.data), a.clientes?.nome, a.brinco, a.parte, numero(Number(a.peso_kg), 2),
      ...(fin ? [numero(Number(a.abate_valores?.valor ?? 0), 2), falta.get(a.id) ? "Não" : "Sim", a.abate_valores?.conta] : [])]),
  ];
  return new Response("﻿" + linhas.map((l) => l.map(celulaCsv).join(";")).join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="abates.csv"' },
  });
}
