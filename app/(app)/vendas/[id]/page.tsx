import { notFound, redirect } from "next/navigation";
import { exigir } from "@/lib/auth";
import type { VendaLista } from "@/lib/dados";
import { hoje } from "@/lib/format";
import { veFinanceiro } from "@/lib/permissoes";
import { servidor } from "@/lib/supabase";
import { clientesComCredito } from "../dados";
import { Venda } from "../Venda";

export default async function Editar({ params }: { params: Promise<{ id: string }> }) {
  const p = await exigir("vendas", "editar");
  if (!veFinanceiro(p)) redirect("/");
  const { id } = await params;
  const sb = await servidor();
  const [{ data }, clientes] = await Promise.all([
    sb.from("vendas").select("*, venda_itens(*)").eq("id", id).is("excluido_em", null).maybeSingle(), clientesComCredito(),
  ]);
  if (!data) notFound();
  const v = data as VendaLista;
  const br = (n: number) => String(Number(n)).replace(".", ",");
  if (!clientes.some((c) => c.id === v.cliente_id)) clientes.push({ id: v.cliente_id, nome: "Cliente excluído", prazo_dias: 0, inativo: false, credito: 0 });
  return <><h1>Editar venda</h1><Venda clientes={clientes.filter((c) => !c.inativo || c.id === v.cliente_id)} hoje={hoje()} inicial={{
    id: v.id, cliente: v.cliente_id, data: v.data, vencimento: v.vencimento, obs: v.observacao ?? "",
    itens: v.venda_itens.map((i) => ({ produto: i.produto, quantidade: br(i.quantidade), unidade: i.unidade, preco: br(i.preco) })),
  }} /></>;
}
