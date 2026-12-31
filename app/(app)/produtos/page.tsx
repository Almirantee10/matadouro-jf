import { redirect } from "next/navigation";
import { exigir } from "@/lib/auth";
import { listarProdutos } from "@/lib/dados";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { ListaProdutos } from "./ListaProdutos";

export default async function Produtos() {
  const p = await exigir("financeiro");
  if (!veFinanceiro(p)) redirect("/");
  const produtos = await listarProdutos();
  return (
    <>
      <h1>Cadastro de produtos</h1>
      <p className="nota">Preço padrão da arroba e dos subprodutos (couro, buchada, banha…). Esse preço vem pronto no lançamento, mas pode ser trocado por um valor diferente na hora.</p>
      <ListaProdutos produtos={produtos} cria={pode(p, "financeiro", "criar")} />
    </>
  );
}
