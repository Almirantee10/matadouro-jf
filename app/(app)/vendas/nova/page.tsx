import { redirect } from "next/navigation";
import { exigir } from "@/lib/auth";
import { hoje } from "@/lib/format";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { clientesComCredito } from "../dados";
import { Venda } from "../Venda";

export default async function Nova() {
  const p = await exigir("vendas", "criar");
  if (!veFinanceiro(p)) redirect("/");
  return <><h1>Lançar subprodutos</h1><Venda clientes={(await clientesComCredito()).filter((c) => !c.inativo)} hoje={hoje()} criaCliente={pode(p, "clientes", "criar")} /></>;
}
