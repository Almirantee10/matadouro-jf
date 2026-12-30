"use server";
import { revalidatePath } from "next/cache";
import type { Estado } from "@/components/Formulario";
import { exigir } from "@/lib/auth";
import { abate, distribuir, resumoCliente } from "@/lib/contas";
import { listarContas, listarTitulos } from "@/lib/dados";
import { hoje, lerNumero, reais } from "@/lib/format";
import { veFinanceiro } from "@/lib/permissoes";
import { servidor } from "@/lib/supabase";

export async function registrarRecebimento(cliente_id: string, f: FormData): Promise<Estado> {
  const p = await exigir("financeiro", "criar");
  if (!veFinanceiro(p)) return { erro: "Sem permissão." };
  const tipo = f.get("tipo") === "adiantamento" ? "adiantamento" : "recebimento";
  const data = String(f.get("data"));
  const valor = lerNumero(f.get("valor")) ?? 0;
  const desconto = tipo === "recebimento" ? (lerNumero(f.get("desconto")) ?? 0) : 0;
  const juros_multa = tipo === "recebimento" ? (lerNumero(f.get("juros")) ?? 0) : 0;
  if (valor <= 0) return { erro: "Informe o valor recebido." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || data > hoje()) return { erro: "A data do recebimento não pode ser no futuro." };
  if (desconto < 0 || juros_multa < 0 || abate({ valor, desconto, juros_multa }) <= 0) return { erro: "Confira desconto, juros e multa." };
  const sb = await servidor();
  const conta = String(f.get("conta") ?? "").trim();
  if (!(await listarContas()).some((c) => c.ativa && c.nome === conta)) return { erro: "Escolha a conta de entrada." };
  const alvos = tipo === "recebimento" ? String(f.get("alvo") ?? "").split(",").filter(Boolean) : [];
  let alvo: Record<string, number> | null = null;
  if (tipo === "recebimento") {
    const titulos = await listarTitulos(cliente_id);
    const saldo = resumoCliente(titulos, hoje()).falta;
    const sobra = abate({ valor, desconto, juros_multa }) - saldo;
    // O que passa do saldo vira crédito do cliente; desconto não pode gerar crédito.
    if (desconto > 0 && sobra > 0.005) return { erro: `Com desconto, o valor não pode passar do saldo em aberto (${reais(saldo)}).` };
    if (alvos.length) {
      const doMovimento = titulos.filter((t) => alvos.includes(t.id) && Number(t.falta) > 0).sort((a, b) => a.vencimento.localeCompare(b.vencimento));
      if (!doMovimento.length) return { erro: "Este movimento já está quitado." };
      alvo = distribuir(doMovimento, abate({ valor, desconto, juros_multa }));
    }
  }
  if (f.get("repetir") !== "on") {
    const { data: iguais } = await sb.from("recebimentos").select("id").eq("cliente_id", cliente_id).eq("data", data).eq("valor", valor).eq("tipo", tipo).is("excluido_em", null).limit(1);
    if (iguais?.length) return { erro: "Já existe um lançamento igual (mesmo cliente, data e valor). Se for outro pagamento, marque a opção abaixo.", repetido: true };
  }
  const texto = (c: string) => String(f.get(c) ?? "").trim() || null;
  const { error } = await sb.from("recebimentos").insert({ cliente_id, data, valor, tipo, desconto, juros_multa, forma: texto("forma"), conta, alvo, observacao: texto("observacao") });
  if (error) return { erro: "Não foi possível salvar. Tente novamente." };
  revalidatePath("/", "layout");
  return { ok: `Recebimento de ${reais(valor)} registrado.` };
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
