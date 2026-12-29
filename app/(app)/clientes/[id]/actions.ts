"use server";
import { revalidatePath } from "next/cache";
import type { Estado } from "@/components/Formulario";
import { exigir } from "@/lib/auth";
import { lerNumero, reais } from "@/lib/format";
import { veFinanceiro } from "@/lib/permissoes";
import { servidor } from "@/lib/supabase";

export async function registrarRecebimento(cliente_id: string, _: Estado, f: FormData): Promise<Estado> {
  const p = await exigir("financeiro", "criar");
  if (!veFinanceiro(p)) return { erro: "Sem permissão." };
  const valor = lerNumero(f.get("valor"));
  if (!valor || valor <= 0) return { erro: "Informe o valor recebido." };
  const sb = await servidor();
  const { error } = await sb.from("recebimentos").insert({
    cliente_id, data: f.get("data"), valor, tipo: f.get("tipo"),
    conta: String(f.get("conta")).trim() || null, observacao: String(f.get("observacao")).trim() || null,
  });
  if (error) return { erro: "Não foi possível registrar." };
  revalidatePath("/", "layout");
  return { ok: `${reais(valor)} registrado.` };
}

export async function excluirRecebimento(id: string) {
  await exigir("financeiro", "excluir");
  const sb = await servidor();
  const { error } = await sb.from("recebimentos").update({ excluido_em: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error("Sem permissão");
  revalidatePath("/", "layout");
}

export async function excluirAnexo(id: string) {
  await exigir("financeiro", "excluir");
  const sb = await servidor();
  const { error } = await sb.from("anexos").update({ excluido_em: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error("Sem permissão");
  revalidatePath("/", "layout");
}
