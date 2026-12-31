"use server";
import { revalidatePath } from "next/cache";
import type { Estado } from "@/components/Formulario";
import { cancelar, comecar, renovar } from "@/lib/asaas";
import { exigirAdmin } from "@/lib/auth";

const falha = (e: unknown) => ({ erro: `Não foi possível concluir: ${(e as Error).message}` });

export async function comecarAssinatura(_: Estado, f: FormData): Promise<Estado> {
  await exigirAdmin();
  const name = String(f.get("nome") ?? "").trim(), cpfCnpj = String(f.get("documento") ?? "").replace(/\D/g, ""), email = String(f.get("email") ?? "").trim();
  if (!name || (cpfCnpj.length !== 11 && cpfCnpj.length !== 14)) return { erro: "Informe o nome e um CPF ou CNPJ completo." };
  try { await comecar({ name, cpfCnpj, ...(email && { email }) }); } catch (e) { return falha(e); }
  revalidatePath("/", "layout");
  return { ok: "Teste grátis de 7 dias iniciado." };
}

export async function renovarAssinatura() {
  await exigirAdmin();
  await renovar();
  revalidatePath("/", "layout");
}

export async function cancelarAssinatura() {
  await exigirAdmin();
  await cancelar();
  revalidatePath("/", "layout");
}
