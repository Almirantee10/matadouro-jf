import { exigir } from "@/lib/auth";
import { listarClientes } from "@/lib/dados";
import { hoje } from "@/lib/format";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { servidor } from "@/lib/supabase";
import { Lote, type Preco } from "./Lote";

export default async function Novo() {
  const p = await exigir("abates", "criar");
  const fin = veFinanceiro(p);
  const clientes = (await listarClientes()).filter((c) => !c.inativo);
  const precos: Record<string, Preco> = {};
  if (fin) {
    const sb = await servidor();
    await Promise.all(clientes.map(async (c) => {
      const { data } = await sb.from("abates").select("abate_valores(unidade,preco_cliente,preco_agro)")
        .eq("cliente_id", c.id).is("excluido_em", null).order("data", { ascending: false }).order("criado_em", { ascending: false }).limit(1);
      const v = (data?.[0] as unknown as { abate_valores: { unidade: string; preco_cliente: number | null; preco_agro: number | null } | null })?.abate_valores;
      const br = (n: number | null) => (n == null ? "" : String(n).replace(".", ","));
      if (v) precos[c.id] = { unidade: v.unidade, preco: br(v.preco_cliente), precoAgro: br(v.preco_agro) };
    }));
  }
  return <><h1>Lançar abates</h1><Lote clientes={clientes} precos={precos} fin={fin} hoje={hoje()} criaCliente={pode(p, "clientes", "criar")} /></>;
}
