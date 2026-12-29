"use server";
import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/auth";
import type { Linha } from "@/lib/planilha";
import { servidor } from "@/lib/supabase";

export async function importarLote(linhas: Linha[]) {
  await exigirAdmin();
  const sb = await servidor();
  const { data, error } = await sb.rpc("importar_planilha", { p_linhas: linhas });
  if (error) return { erro: error.message };
  revalidatePath("/", "layout");
  return { novas: data as number };
}
