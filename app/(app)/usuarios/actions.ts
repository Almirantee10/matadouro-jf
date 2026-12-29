"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Estado } from "@/components/Formulario";
import { exigirAdmin } from "@/lib/auth";
import { MODULOS, type Permissoes } from "@/lib/permissoes";
import { servidor } from "@/lib/supabase";

export async function salvarUsuario(id: string | null, _: Estado, f: FormData): Promise<Estado> {
  await exigirAdmin();
  const permissoes: Permissoes = {};
  for (const m of MODULOS) permissoes[m.id] = Object.fromEntries(m.acoes.map((a) => [a, f.get(`${m.id}.${a}`) === "on"]));
  const sb = await servidor();
  const { data, error } = await sb.functions.invoke("admin-usuarios", { body: {
    acao: id ? "editar" : "criar", id, username: f.get("username"), senha: f.get("senha") || undefined,
    nome: f.get("nome"), cargo: f.get("cargo"), nivel: f.get("nivel"),
    ativo: id ? f.get("ativo") === "on" : true, ve_financeiro: f.get("ve_financeiro") === "on", permissoes,
  } });
  if (error) {
    const corpo = await (error as { context?: Response }).context?.json().catch(() => null);
    return { erro: corpo?.erro ?? "Não foi possível salvar." };
  }
  if (data?.erro) return { erro: data.erro };
  revalidatePath("/usuarios");
  if (id) redirect("/usuarios");
  return { ok: "Usuário criado. Passe a ele o nome de usuário e a senha provisória." };
}
