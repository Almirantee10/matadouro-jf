"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Estado } from "@/components/Formulario";
import { exigir } from "@/lib/auth";
import { lerNumero } from "@/lib/format";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { doLancamento } from "@/lib/lancamento";
import { servidor } from "@/lib/supabase";
import type { ItemVenda } from "../vendas/actions";

async function usaPrecoAgro(sb: Awaited<ReturnType<typeof servidor>>, cliente: string) {
  const { data } = await sb.from("clientes").select("usa_preco_agro").eq("id", cliente).maybeSingle();
  return !!data?.usa_preco_agro;
}

export type Item = { brinco: string; sexo: string; parte: string; peso: string };

export async function salvarLote(lote: { data: string; cliente: string; unidade: string; preco: string; itens: Item[]; extras?: ItemVenda[]; vencimento?: string }): Promise<Estado> {
  const p = await exigir("abates", "criar");
  const itens = lote.itens.filter((i) => i.peso.trim()).map((i) => ({ ...i, peso_kg: lerNumero(i.peso) }));
  if (!lote.data || !lote.cliente) return { erro: "Escolha a data e o cliente." };
  // Outros itens vendidos junto (bucho, couro…): entram como venda, na mesma operação.
  const extras = (lote.extras ?? []).filter((i) => i.produto.trim() || i.quantidade.trim()).map((i) => ({ ...i, quantidade: lerNumero(i.quantidade), preco: lerNumero(i.preco) }));
  if (extras.some((i) => !i.produto.trim() || !i.quantidade || i.quantidade <= 0 || i.preco == null || i.preco < 0)) return { erro: "Confira produto, quantidade e preço dos outros itens." };
  if (extras.length && !(veFinanceiro(p) && pode(p, "vendas", "criar"))) return { erro: "Sem permissão para lançar outros itens." };
  if (!itens.length && !extras.length) return { erro: "Digite o peso de um animal ou um item." };
  if (itens.some((i) => !i.peso_kg || i.peso_kg <= 0 || i.peso_kg >= 2000)) return { erro: "Há um peso inválido na lista." };
  const fin = veFinanceiro(p);
  const recebe = fin && lote.vencimento ? lote.vencimento : null;
  if (recebe && recebe < lote.data) return { erro: "A data para recebimento não pode ser antes do abate." };
  const sb = await servidor();
  // Um só preço é digitado: conforme o cliente, ele conta como preço Agro JF ou preço do cliente.
  const agro = await usaPrecoAgro(sb, lote.cliente);
  const preco = fin ? lerNumero(lote.preco) : null;
  const animais = { p_data: lote.data, p_cliente: lote.cliente, p_itens: itens, p_unidade: agro ? "arroba" : lote.unidade, p_preco: agro ? null : preco, p_preco_agro: agro ? preco : null, p_vencimento: recebe };
  let resposta;
  if (!extras.length) resposta = await sb.rpc("salvar_lote", animais);
  else if (itens.length) resposta = await sb.rpc("salvar_abate_venda", { ...animais, p_extras: extras });
  else {
    const { data: c } = await sb.from("clientes").select("prazo_dias").eq("id", lote.cliente).maybeSingle();
    const vencimento = new Date(Date.parse(lote.data) + (c?.prazo_dias ?? 0) * 86400000).toISOString().slice(0, 10);
    resposta = await sb.rpc("salvar_venda", { p_id: null, p_cliente: lote.cliente, p_data: lote.data, p_vencimento: recebe ?? vencimento, p_obs: null, p_itens: extras });
  }
  if (resposta.error) return { erro: "Não foi possível salvar. Confira os dados e sua permissão." };
  revalidatePath("/", "layout");
  const partes = [itens.length && `${itens.length} ${itens.length === 1 ? "animal" : "animais"}`, extras.length && `${extras.length} ${extras.length === 1 ? "item" : "itens"}`].filter(Boolean);
  return { ok: `Lançamento salvo: ${partes.join(" e ")}.` };
}

export async function editarAbate(id: string, _: Estado, f: FormData): Promise<Estado> {
  const p = await exigir("abates", "editar");
  const peso = lerNumero(f.get("peso"));
  if (!peso || peso <= 0 || peso >= 2000) return { erro: "Peso inválido." };
  const sb = await servidor();
  // O grupo é lido antes de salvar: mudar data ou cliente tira o animal do lançamento.
  const { data: antes } = await sb.from("abates").select("cliente_id,data,criado_em").eq("id", id).maybeSingle();
  const grupo = antes ? await doLancamento(sb, antes) : [];
  const vencimento = String(f.get("vencimento") ?? "");
  const { data, error } = await sb.from("abates").update({
    data: f.get("data"), cliente_id: f.get("cliente"), brinco: String(f.get("brinco")).trim() || null,
    sexo: f.get("sexo") || null, ...(f.get("vencimento") && { vencimento: f.get("vencimento") }), parte: f.get("parte"), peso_kg: peso, observacao: String(f.get("observacao")).trim() || null,
  }).eq("id", id).select("id");
  if (error || !data.length) return { erro: "Não foi possível salvar." };
  if (vencimento && vencimento !== f.get("vencimento_antes") && grupo.length > 1) {
    const { error: e1 } = await sb.from("abates").update({ vencimento }).in("id", grupo);
    if (e1) return { erro: "O abate foi salvo, mas a data para recebimento não mudou nos demais animais." };
  }
  if (veFinanceiro(p)) {
    const agro = await usaPrecoAgro(sb, String(f.get("cliente")));
    const preco = lerNumero(f.get("preco"));
    const { error: e2 } = await sb.from("abate_valores").update({
      // Fora da Agro JF, o preço Agro já gravado fica como histórico.
      unidade: f.get("unidade"), ...(agro ? { preco_cliente: null, preco_agro: preco } : { preco_cliente: preco }),
    }).eq("abate_id", id);
    if (e2) return { erro: "O abate foi salvo, mas os valores não." };

    // Pagamento é do lançamento inteiro. Sem a caixa marcada, só desfaz se ela veio marcada.
    const recebido = f.get("recebido") === "on";
    const conta = String(f.get("conta") ?? "").trim();
    const pagamento = {
      ...(recebido ? { recebido, recebido_em: f.get("recebido_em") || null } : f.get("recebido_antes") === "1" && { recebido, recebido_em: null }),
      ...(conta !== String(f.get("conta_antes") ?? "") && { conta: conta || null }),
    };
    if (Object.keys(pagamento).length) {
      const { error: e3 } = await sb.from("abate_valores").update(pagamento).in("abate_id", grupo);
      if (e3) return { erro: "O abate foi salvo, mas o pagamento não." };
    }
  }
  revalidatePath("/", "layout");
  redirect("/abates?ok=Alterações salvas.");
}

async function marcar(id: string, excluido_em: string | null) {
  await exigir("abates", "excluir");
  const sb = await servidor();
  const { error } = await sb.from("abates").update({ excluido_em }).eq("id", id);
  if (error) throw new Error("Sem permissão");
  revalidatePath("/", "layout");
}
export async function excluirAbate(id: string) { await marcar(id, new Date().toISOString()); }
export async function restaurarAbate(id: string) { await marcar(id, null); }
