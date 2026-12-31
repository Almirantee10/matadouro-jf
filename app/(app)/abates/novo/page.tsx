import { exigir } from "@/lib/auth";
import { listarClientes, listarProdutos } from "@/lib/dados";
import { hoje } from "@/lib/format";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { servidor } from "@/lib/supabase";
import { Lote } from "./Lote";

export default async function Novo() {
  const p = await exigir("abates", "criar");
  const fin = veFinanceiro(p);
  const [clientes, produtos] = await Promise.all([
    listarClientes().then((l) => l.filter((c) => !c.inativo)),
    fin ? listarProdutos() : Promise.resolve([]),
  ]);
  const vende = fin && pode(p, "vendas", "criar");
  return <><h1>Lançar abate e venda</h1><Lote clientes={clientes} fin={fin} hoje={hoje()} criaCliente={pode(p, "clientes", "criar")} vende={vende}
    arroba={produtos.find((x) => x.tipo === "arroba" && x.ativo)?.preco ?? null} produtos={produtos.filter((x) => x.tipo === "subproduto" && x.ativo)} /></>;
}
