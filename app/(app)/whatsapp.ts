"use server";
import { exigir } from "@/lib/auth";
import { servidor } from "@/lib/supabase";

export async function salvarWhatsapp(numero: string): Promise<{ numero?: string; erro?: string }> {
  await exigir();
  const n = String(numero).replace(/\D/g, "");
  if (n.length < 10 || n.length > 13) return { erro: "Informe o número com DDD." };
  const sb = await servidor();
  const { error } = await sb.rpc("definir_whatsapp", { p_numero: n });
  return error ? { erro: "Não foi possível salvar o número." } : { numero: n };
}
