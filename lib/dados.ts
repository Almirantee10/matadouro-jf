import "server-only";
import { servidor } from "./supabase";
import type { Recebimento, Titulo } from "./contas";

export type Abate = {
  id: string; data: string; cliente_id: string; brinco: string | null; sexo: string | null; parte: "inteiro" | "banda";
  peso_kg: number; vencimento?: string | null; criado_em: string; observacao: string | null; excluido_em: string | null;
  clientes: { nome: string } | null;
  abate_valores: { unidade: string; preco_cliente: number | null; preco_agro: number | null; valor: number; recebido: boolean; recebido_em?: string | null; conta: string | null; valor_agro: number } | null;
};
export type Filtro = { de?: string; ate?: string; cliente?: string; brinco?: string; excluidos?: boolean };

/** Traz todas as linhas do filtro, em páginas de 1000 (limite do Supabase). */
export async function listarAbates(f: Filtro, financeiro: boolean) {
  const sb = await servidor();
  const todos: Abate[] = [];
  const campos = `id,data,cliente_id,brinco,sexo,parte,peso_kg,observacao,excluido_em,clientes(nome)${financeiro ? ",abate_valores(unidade,preco_cliente,preco_agro,valor,valor_agro,recebido,conta)" : ""}`;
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
  return data as { id: string; nome: string; tipo: string | null; telefone: string | null; documento: string | null; prazo_dias: number; observacao: string | null; inativo: boolean; usa_preco_agro: boolean }[];
}

/** Busca tudo em páginas de 1000. */
async function tudo<T>(consulta: (de: number, ate: number) => PromiseLike<{ data: unknown; error: unknown }>, nome: string) {
  const todos: T[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await consulta(i, i + 999);
    if (error) throw new Error(`Não foi possível carregar ${nome}`);
    todos.push(...(data as T[]));
    if ((data as T[]).length < 1000) return todos;
  }
}

export async function listarTitulos(cliente?: string) {
  const sb = await servidor();
  return tudo<Titulo>((de, ate) => {
    const q = sb.from("titulos").select("*").order("data").order("id").range(de, ate);
    return cliente ? q.eq("cliente_id", cliente) : q;
  }, "as contas");
}

export async function listarRecebimentos(cliente?: string) {
  const sb = await servidor();
  return tudo<Recebimento>((de, ate) => {
    const q = sb.from("recebimentos").select("*").is("excluido_em", null).order("data", { ascending: false }).order("id").range(de, ate);
    return cliente ? q.eq("cliente_id", cliente) : q;
  }, "os recebimentos");
}

export type VendaLista = {
  id: string; cliente_id: string; data: string; vencimento: string; observacao: string | null; quitado: boolean;
  clientes: { nome: string } | null;
  venda_itens: { id: string; produto: string; quantidade: number; unidade: string; preco: number; total: number }[];
};
export async function listarVendas(f: { de?: string; ate?: string; cliente?: string; excluidos?: boolean }) {
  const sb = await servidor();
  return tudo<VendaLista>((de, ate) => {
    let q = sb.from("vendas").select("id,cliente_id,data,vencimento,observacao,clientes(nome),quitado,venda_itens(id,produto,quantidade,unidade,preco,total)")
      .order("data", { ascending: false }).order("id").range(de, ate);
    q = f.excluidos ? q.not("excluido_em", "is", null) : q.is("excluido_em", null);
    if (f.de) q = q.gte("data", f.de);
    if (f.ate) q = q.lte("data", f.ate);
    if (f.cliente) q = q.eq("cliente_id", f.cliente);
    return q;
  }, "as vendas");
}

/** Contas de recebimento cadastradas. */
export async function listarContas() {
  const sb = await servidor();
  const { data } = await sb.from("contas").select("id,nome,ativa").order("nome");
  return (data ?? []) as { id: string; nome: string; ativa: boolean }[];
}

export type Produto = { id: string; nome: string; tipo: "arroba" | "subproduto"; unidade: string; preco: number; ativo: boolean };

/** Cadastro de produtos: preço padrão da arroba e dos subprodutos. */
export async function listarProdutos() {
  const sb = await servidor();
  const { data } = await sb.from("produtos").select("id,nome,tipo,unidade,preco,ativo").order("tipo").order("nome");
  return (data ?? []).map((p) => ({ ...p, preco: Number(p.preco) })) as Produto[];
}

/** Nomes de todos os clientes, inclusive excluídos (contas antigas continuam aparecendo). */
export async function nomesClientes() {
  const sb = await servidor();
  const { data } = await sb.from("clientes").select("id,nome").is("unificado_em", null);
  return new Map((data ?? []).map((c) => [c.id as string, c.nome as string]));
}
