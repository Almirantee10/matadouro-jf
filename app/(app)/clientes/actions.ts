"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Estado } from "@/components/Formulario";
import { exigir } from "@/lib/auth";
import { servidor } from "@/lib/supabase";

export async function salvarCliente(id: string | null, _: Estado, f: FormData): Promise<Estado> {
  await exigir("clientes", id ? "editar" : "criar");
  const t = (c: string) => String(f.get(c) ?? "").trim() || null;
  const dados = { nome: t("nome"), tipo: t("tipo"), telefone: t("telefone"), documento: t("documento"), prazo_dias: Math.max(0, Number(f.get("prazo")) || 0), observacao: t("observacao"), inativo: f.get("inativo") === "on", usa_preco_agro: f.get("usa_preco_agro") === "on" };
  if (!dados.nome) return { erro: "Informe o nome." };
  const sb = await servidor();
  const { error } = id ? await sb.from("clientes").update(dados).eq("id", id) : await sb.from("clientes").insert(dados);
  if (error) return { erro: error.code === "23505" ? "Já existe um cliente com este nome." : "Não foi possível salvar." };
  revalidatePath("/", "layout");
  if (id) redirect("/clientes?ok=Cadastro atualizado.");
  return { ok: "Cliente cadastrado." };
}

async function marcar(id: string, excluido_em: string | null) {
  await exigir("clientes", "excluir");
  const sb = await servidor();
  const { error } = await sb.from("clientes").update({ excluido_em }).eq("id", id);
  if (error) throw new Error("Sem permissão");
  revalidatePath("/", "layout");
}
export async function excluirCliente(id: string) { await marcar(id, new Date().toISOString()); }
export async function restaurarCliente(id: string) { await marcar(id, null); }

/** Cadastro só com o nome, sem sair do lançamento. */
export async function criarClienteRapido(nome: string): Promise<{ id?: string; erro?: string }> {
  await exigir("clientes", "criar");
  const limpo = nome.trim();
  if (!limpo) return { erro: "Informe o nome." };
  const sb = await servidor();
  const { data, error } = await sb.from("clientes").insert({ nome: limpo }).select("id").single();
  if (error) return { erro: error.code === "23505" ? "Já existe um cliente com este nome." : "Não foi possível cadastrar." };
  revalidatePath("/", "layout");
  return { id: data.id };
}
