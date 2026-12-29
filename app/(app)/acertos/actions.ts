"use server";
import { revalidatePath } from "next/cache";
import type { Estado } from "@/components/Formulario";
import { exigir } from "@/lib/auth";
import { lerNumero } from "@/lib/format";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { servidor } from "@/lib/supabase";

export async function salvarAcerto(_: Estado, f: FormData): Promise<Estado> {
  const p = await exigir("financeiro", "criar");
  if (!veFinanceiro(p)) return { erro: "Sem permissão." };
  const mes = String(f.get("mes")), servicos = lerNumero(f.get("servicos")), despesas = lerNumero(f.get("despesas")) ?? 0;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes) || servicos == null || servicos < 0 || despesas < 0) return { erro: "Confira o mês e os valores." };
  const sb = await servidor();
  const linha = { mes: `${mes}-01`, servicos, despesas, pago_em: String(f.get("pago_em")) || null };
  const { data: ja } = await sb.from("acertos").select("id").eq("mes", linha.mes).maybeSingle();
  if (ja && !pode(p, "financeiro", "editar")) return { erro: "Já existe acerto neste mês e você não pode alterar." };
  const { error } = ja ? await sb.from("acertos").update(linha).eq("id", ja.id) : await sb.from("acertos").insert(linha);
  if (error) return { erro: "Não foi possível salvar." };
  revalidatePath("/acertos");
  return { ok: "Acerto salvo." };
}
