import { redirect } from "next/navigation";
import { exigir } from "@/lib/auth";
import { listarAbates, listarRecebimentos, listarTitulos, listarVendas, nomesClientes } from "@/lib/dados";
import { hoje } from "@/lib/format";
import { paginaInicial, pode, veFinanceiro } from "@/lib/permissoes";
import { Analise } from "./Analise";

export default async function Graficos() {
  const p = await exigir();
  if (!pode(p, "painel", "ver")) redirect(paginaInicial(p));
  const fin = veFinanceiro(p);
  // Quem não vê financeiro não recebe nenhum valor, nem escondido na página.
  const [abates, vendas, titulos, recebimentos, nomes] = await Promise.all([
    listarAbates({}, fin), fin ? listarVendas({}) : [], fin ? listarTitulos() : [], fin ? listarRecebimentos() : [], nomesClientes(),
  ]);
  return (
    <Analise
      financeiro={fin} exportar={pode(p, "painel", "exportar")} hoje={hoje()} nomes={[...nomes]}
      abates={abates.map((a) => ({
        d: a.data, c: a.cliente_id, p: Number(a.peso_kg), banda: a.parte === "banda", sexo: a.sexo,
        v: Number(a.abate_valores?.valor ?? 0), va: Number(a.abate_valores?.valor_agro ?? 0),
        pc: a.abate_valores?.preco_cliente == null ? null : Number(a.abate_valores.preco_cliente),
        pa: a.abate_valores?.preco_agro == null ? null : Number(a.abate_valores.preco_agro),
        porArroba: a.abate_valores?.unidade === "arroba",
      }))}
      itens={vendas.flatMap((v) => v.venda_itens.map((i) => ({ d: v.data, c: v.cliente_id, produto: i.produto, q: Number(i.quantidade), total: Number(i.total) })))}
      titulos={titulos.map((t) => ({ ...t, valor: Number(t.valor), pago: Number(t.pago), falta: Number(t.falta) }))}
      entradas={[
        ...recebimentos.map((r) => ({ d: r.data, valor: Number(r.valor), conta: r.conta ?? "Sem conta", adiantamento: r.tipo === "adiantamento" })),
        ...abates.filter((a) => a.abate_valores?.recebido && a.abate_valores.conta).map((a) => ({ d: a.data, valor: Number(a.abate_valores!.valor), conta: a.abate_valores!.conta!, adiantamento: false })),
      ]}
    />
  );
}
