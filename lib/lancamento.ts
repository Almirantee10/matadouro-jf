import type { servidor } from "./supabase";

/** Animais do mesmo lançamento: mesmo cliente, mesma data e gravados juntos. O pagamento vale para todos. */
export async function doLancamento(sb: Awaited<ReturnType<typeof servidor>>, a: { cliente_id: string; data: string; criado_em: string }) {
  const { data } = await sb.from("abates").select("id").eq("cliente_id", a.cliente_id).eq("data", a.data).eq("criado_em", a.criado_em).is("excluido_em", null);
  return (data ?? []).map((x) => x.id as string);
}
