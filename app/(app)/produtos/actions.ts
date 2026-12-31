"use server";
import { revalidatePath } from "next/cache";
import type { Estado } from "@/components/Formulario";
import { exigir } from "@/lib/auth";
import { lerNumero } from "@/lib/format";
import { servidor } from "@/lib/supabase";

export async function criarProduto(_: Estado, f: FormData): Promise<Estado> {
  await exigir("financeiro", "criar");
  const nome = String(f.get("nome") ?? "").trim().replace(/\s+/g, " ");
  const unidade = String(f.get("unidade") ?? "kg");
  const preco = lerNumero(f.get("preco"));
  if (!nome) return { erro: "Informe o nome do produto." };
  if (preco == null || preco < 0) return { erro: "Informe um preço válido." };
  const sb = await servidor();
  const { error } = await sb.from("produtos").insert({ nome, tipo: "subproduto", unidade, preco });
  if (error) return { erro: error.code === "23505" ? "Já existe um produto com este nome." : "Não foi possível salvar." };
  revalidatePath("/", "layout");
  return { ok: "Produto cadastrado." };
}

export async function salvarPrecoProduto(id: string, preco: number, unidade: string) {
  await exigir("financeiro", "criar");
  const sb = await servidor();
  const { error } = await sb.from("produtos").update({ preco, unidade }).eq("id", id);
  if (error) throw new Error("Sem permissão");
  revalidatePath("/", "layout");
}

export async function ativarProduto(id: string, ativo: boolean) {
  await exigir("financeiro", "criar");
  const sb = await servidor();
  const { error } = await sb.from("produtos").update({ ativo }).eq("id", id);
  if (error) throw new Error("Sem permissão");
  revalidatePath("/", "layout");
}
