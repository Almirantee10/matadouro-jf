"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Estado } from "@/components/Formulario";
import { exigir } from "@/lib/auth";
import { lerNumero } from "@/lib/format";
import { veFinanceiro } from "@/lib/permissoes";
import { servidor } from "@/lib/supabase";

export type ItemVenda = { produto: string; quantidade: string; unidade: string; preco: string };

export async function salvarVenda(v: { id: string | null; cliente: string; data: string; vencimento: string; obs: string; itens: ItemVenda[] }, outra = false): Promise<Estado> {
  const p = await exigir("vendas", v.id ? "editar" : "criar");
  if (!veFinanceiro(p)) return { erro: "Sem permissão." };
  if (!v.cliente || !v.data || !v.vencimento) return { erro: "Preencha cliente, data e vencimento." };
  const itens = v.itens.filter((i) => i.produto.trim()).map((i) => ({ ...i, quantidade: lerNumero(i.quantidade), preco: lerNumero(i.preco) }));
  if (!itens.length || itens.some((i) => !i.quantidade || i.quantidade <= 0 || i.preco == null || i.preco < 0)) return { erro: "Confira produto, quantidade e preço dos itens." };
  const sb = await servidor();
  const { error } = await sb.rpc("salvar_venda", { p_id: v.id, p_cliente: v.cliente, p_data: v.data, p_vencimento: v.vencimento, p_obs: v.obs.trim() || null, p_itens: itens });
  if (error) return { erro: "Não foi possível salvar. Confira os dados e sua permissão." };
  revalidatePath("/", "layout");
  if (outra) return { ok: "Venda salva." };
  redirect("/planilha?aba=vendas&ok=Venda salva.");
}

async function marcar(id: string, excluido_em: string | null) {
  await exigir("vendas", "excluir");
  const sb = await servidor();
  const { error } = await sb.from("vendas").update({ excluido_em }).eq("id", id);
  if (error) throw new Error("Sem permissão");
  revalidatePath("/", "layout");
}
export async function excluirVenda(id: string) { await marcar(id, new Date().toISOString()); }
export async function restaurarVenda(id: string) { await marcar(id, null); }
