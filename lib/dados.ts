import "server-only";
import { servidor } from "./supabase";

export type Abate = {
  id: string; data: string; cliente_id: string; brinco: string | null; sexo: string | null; parte: "inteiro" | "banda";
  peso_kg: number; observacao: string | null; excluido_em: string | null;
  clientes: { nome: string } | null;
  abate_valores: { unidade: string; preco_cliente: number | null; preco_agro: number | null; valor: number; recebido: boolean; conta: string | null } | null;
};
export type Filtro = { de?: string; ate?: string; cliente?: string; brinco?: string; excluidos?: boolean };

/** Traz todas as linhas do filtro, em páginas de 1000 (limite do Supabase). */
export async function listarAbates(f: Filtro, financeiro: boolean) {
  const sb = await servidor();
  const todos: Abate[] = [];
  const campos = `id,data,cliente_id,brinco,sexo,parte,peso_kg,observacao,excluido_em,clientes(nome)${financeiro ? ",abate_valores(unidade,preco_cliente,preco_agro,valor,recebido,conta)" : ""}`;
  for (let i = 0; ; i += 1000) {
    let q = sb.from("abates").select(campos).order("data", { ascending: false }).order("criado_em", { ascending: false }).order("id").range(i, i + 999);
    q = f.excluidos ? q.not("excluido_em", "is", null) : q.is("excluido_em", null);
    if (f.de) q = q.gte("data", f.de);
    if (f.ate) q = q.lte("data", f.ate);
    if (f.cliente) q = q.eq("cliente_id", f.cliente);
    if (f.brinco) q = q.eq("brinco", f.brinco);
    const { data, error } = await q;
    if (error) throw new Error("Não foi possível carregar os abates");
    todos.push(...(data as unknown as Abate[]));
    if (data.length < 1000) return todos;
  }
}

export async function listarClientes(excluidos = false) {
  const sb = await servidor();
  let q = sb.from("clientes").select("*").order("nome");
  q = excluidos ? q.not("excluido_em", "is", null) : q.is("excluido_em", null);
  const { data, error } = await q;
  if (error) throw new Error("Não foi possível carregar os clientes");
  return data as { id: string; nome: string; tipo: string | null; telefone: string | null; documento: string | null; prazo_dias: number; observacao: string | null }[];
}
