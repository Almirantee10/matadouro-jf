"use server";
import { revalidatePath } from "next/cache";
import type { Estado } from "@/components/Formulario";
import { exigir } from "@/lib/auth";
import { servidor } from "@/lib/supabase";

export async function criarConta(_: Estado, f: FormData): Promise<Estado> {
  await exigir("financeiro", "criar");
  const nome = String(f.get("nome") ?? "").trim().replace(/\s+/g, " ");
  if (!nome) return { erro: "Informe o nome da conta." };
  const sb = await servidor();
  const { error } = await sb.from("contas").insert({ nome });
  if (error) return { erro: error.code === "23505" ? "Já existe uma conta com este nome." : "Não foi possível salvar." };
  revalidatePath("/", "layout");
  return { ok: "Conta cadastrada." };
}

export async function ativarConta(id: string, ativa: boolean) {
  await exigir("financeiro", "criar");
  const sb = await servidor();
  const { error } = await sb.from("contas").update({ ativa }).eq("id", id);
  if (error) throw new Error("Sem permissão");
  revalidatePath("/", "layout");
}
