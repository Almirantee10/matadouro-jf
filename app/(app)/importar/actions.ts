"use server";
import { revalidatePath } from "next/cache";
import { exigirAdmin, exigirAssinatura } from "@/lib/auth";
import type { Linha } from "@/lib/planilha";
import type { Venda } from "@/lib/planilha-vendas";
import { servidor } from "@/lib/supabase";

export async function importarLote(linhas: Linha[]) {
  await exigirAdmin();
  await exigirAssinatura();
  const sb = await servidor();
  const { data, error } = await sb.rpc("importar_planilha", { p_linhas: linhas });
  if (error) return { erro: error.message };
  revalidatePath("/", "layout");
  return { novas: data as number };
}

export async function importarLoteVendas(vendas: Venda[]) {
  await exigirAdmin();
  await exigirAssinatura();
  const sb = await servidor();
  const { data, error } = await sb.rpc("importar_vendas", { p_linhas: vendas });
  if (error) return { erro: error.message };
  revalidatePath("/", "layout");
  return { novas: data as number };
}
