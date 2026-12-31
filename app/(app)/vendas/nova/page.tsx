import { redirect } from "next/navigation";
import { exigir } from "@/lib/auth";
import { listarProdutos } from "@/lib/dados";
import { hoje } from "@/lib/format";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { clientesComCredito } from "../dados";
import { Venda } from "../Venda";

export default async function Nova() {
  const p = await exigir("vendas", "criar");
  if (!veFinanceiro(p)) redirect("/");
  const [clientes, produtos] = await Promise.all([clientesComCredito(), listarProdutos()]);
  return <><h1>Lançar subprodutos</h1><Venda clientes={clientes.filter((c) => !c.inativo)} hoje={hoje()}
    criaCliente={pode(p, "clientes", "criar")} produtos={produtos.filter((x) => x.tipo === "subproduto" && x.ativo)} /></>;
}
