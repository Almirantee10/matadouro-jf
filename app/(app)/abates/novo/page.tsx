import { exigir } from "@/lib/auth";
import { listarClientes } from "@/lib/dados";
import { hoje } from "@/lib/format";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { servidor } from "@/lib/supabase";
import { Lote } from "./Lote";

export default async function Novo() {
  const p = await exigir("abates", "criar");
  const fin = veFinanceiro(p);
  const clientes = (await listarClientes()).filter((c) => !c.inativo);
  return <><h1>Lançar abate e venda</h1><Lote clientes={clientes} fin={fin} hoje={hoje()} criaCliente={pode(p, "clientes", "criar")} vende={fin && pode(p, "vendas", "criar")} /></>;
}
