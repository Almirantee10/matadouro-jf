"use server";
import { revalidatePath } from "next/cache";
import type { Estado } from "@/components/Formulario";
import { exigir } from "@/lib/auth";
import { lerNumero } from "@/lib/format";
import { veFinanceiro } from "@/lib/permissoes";
import { servidor } from "@/lib/supabase";

const texto = (v: string) => v.trim() || null;
const dataValida = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
const positivo = (v: string, teto = Infinity) => { const n = lerNumero(v); return n != null && n > 0 && n < teto ? n : undefined; };
// Vazio apaga o preço; número negativo ou texto é recusado.
const preco = (v: string) => { if (!v.trim()) return null; const n = lerNumero(v); return n != null && n >= 0 ? n : undefined; };
const lista = (...o: string[]) => (v: string) => (o.includes(v) ? v : undefined);
const simNao = (v: string) => v === "sim";

// Cada campo editável e como o texto digitado é conferido. `undefined` = valor recusado.
const ABATE: Record<string, (v: string) => unknown> = {
  data: dataValida, cliente_id: (v) => v || undefined, brinco: texto, observacao: texto,
  parte: lista("inteiro", "banda"), sexo: (v) => (v === "" ? null : lista("F", "M")(v)), peso_kg: (v) => positivo(v, 2000),
};
const VALORES: Record<string, (v: string) => unknown> = { preco_agro: preco, preco_cliente: preco, recebido: simNao, conta: texto };
const VENDA: Record<string, (v: string) => unknown> = { data: dataValida, vencimento: dataValida, cliente_id: (v) => v || undefined, observacao: texto, quitado: simNao };
const ITEM: Record<string, (v: string) => unknown> = { produto: (v) => v.trim() || undefined, quantidade: (v) => positivo(v), unidade: (v) => v.trim() || undefined, preco: (v) => preco(v) ?? undefined };

const RECUSADO: Estado = { erro: "Valor inválido. O campo voltou ao anterior." };
const SEM_SALVAR: Estado = { erro: "Não foi possível salvar. Confira sua permissão." };
function salvo(): Estado { revalidatePath("/", "layout"); return { ok: "Salvo." }; }

export async function editarCelulaAbate(id: string, campo: string, bruto: string): Promise<Estado> {
  const p = await exigir("abates", "editar");
  const emValores = Object.hasOwn(VALORES, campo);
  const ler = emValores ? VALORES[campo] : Object.hasOwn(ABATE, campo) ? ABATE[campo] : null;
  if (!ler || (emValores && !veFinanceiro(p))) return SEM_SALVAR;
  const valor = ler(bruto);
  if (valor === undefined) return RECUSADO;
  const sb = await servidor();
  const { data, error } = await sb.from(emValores ? "abate_valores" : "abates").update({ [campo]: valor }).eq(emValores ? "abate_id" : "id", id).select("*");
  if (error || !data?.length) return SEM_SALVAR;
  if (campo === "cliente_id" && veFinanceiro(p)) {
    // O preço acompanha o novo cliente e o valor é recalculado.
    const [{ data: c }, { data: v }] = await Promise.all([
      sb.from("clientes").select("usa_preco_agro").eq("id", bruto).maybeSingle(),
      sb.from("abate_valores").select("preco_cliente,preco_agro").eq("abate_id", id).maybeSingle(),
    ]);
    if (v) {
      const agro = c?.usa_preco_agro && v.preco_cliente != null && v.preco_agro == null ? v.preco_cliente : v.preco_agro;
      const { error: e2 } = await sb.from("abate_valores").update({ preco_agro: agro }).eq("abate_id", id);
      if (e2) return { erro: "O cliente mudou, mas o valor não foi recalculado." };
    }
  }
  return salvo();
}

/** Linha da aba de vendas: campos da venda valem para todos os itens dela; os demais, só para o item. */
export async function editarCelulaVenda(venda: string, item: string, campo: string, bruto: string): Promise<Estado> {
  const p = await exigir("vendas", "editar");
  if (!veFinanceiro(p)) return SEM_SALVAR;
  const doItem = Object.hasOwn(ITEM, campo);
  const ler = doItem ? ITEM[campo] : Object.hasOwn(VENDA, campo) ? VENDA[campo] : null;
  if (!ler) return SEM_SALVAR;
  const valor = ler(bruto);
  if (valor === undefined) return RECUSADO;
  const sb = await servidor();
  const mudanca: Record<string, unknown> = { [campo]: valor };
  if (campo === "quantidade" || campo === "preco") {
    const { data: i } = await sb.from("venda_itens").select("quantidade,preco").eq("id", item).maybeSingle();
    if (!i) return SEM_SALVAR;
    mudanca.total = Math.round(Number(campo === "quantidade" ? valor : i.quantidade) * Number(campo === "preco" ? valor : i.preco) * 100) / 100;
  }
  const { data, error } = await sb.from(doItem ? "venda_itens" : "vendas").update(mudanca).eq("id", doItem ? item : venda).select("id");
  if (error || !data?.length) return SEM_SALVAR;
  return salvo();
}
