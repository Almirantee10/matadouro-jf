import "server-only";
import { updateTag } from "next/cache";
import { cache } from "react";
import { aberto, estado, fimDoTeste, PRECO, preco, type Estado, type Pagamento } from "./assinatura";
import { hoje } from "./format";

/** Sem a chave, a cobrança fica desligada e nada é bloqueado. */
export const cobrancaLigada = () => !!process.env.ASAAS_API_KEY;
const REFERENCIA = "matadouro-jf";

async function asaas<T>(caminho: string, init: RequestInit & { next?: { revalidate?: number; tags?: string[] } } = {}): Promise<T> {
  const r = await fetch(`${process.env.ASAAS_URL || "https://api.asaas.com/v3"}${caminho}`, {
    ...init, signal: AbortSignal.timeout(8000),
    headers: { access_token: process.env.ASAAS_API_KEY!, "content-type": "application/json", "user-agent": "painel-assinatura" },
  });
  const corpo = await r.json().catch(() => null);
  if (!r.ok) throw new Error(corpo?.errors?.[0]?.description ?? `Asaas respondeu ${r.status}`);
  return corpo as T;
}
// `agora`: pergunta ao Asaas na hora, sem usar a resposta guardada.
const ler = <T>(caminho: string, agora = true) => asaas<{ data: T[] }>(caminho, agora ? { cache: "no-store" } : { next: { revalidate: 300, tags: ["asaas"] } }).then((r) => r.data);

type Cliente = { id: string; dateCreated: string; deleted?: boolean };
type Assinatura = { id: string; status: string; value: number; nextDueDate: string; deleted?: boolean };

async function consultar(agora = true) {
  const cliente = (await ler<Cliente>(`/customers?externalReference=${REFERENCIA}&limit=10`, agora)).find((c) => !c.deleted);
  if (!cliente) return { cliente: null, ativas: [] as Assinatura[], pagamentos: [] as Pagamento[] };
  const [assinaturas, pagamentos] = await Promise.all([
    ler<Assinatura>(`/subscriptions?customer=${cliente.id}&limit=20`, agora),
    ler<Pagamento>(`/payments?customer=${cliente.id}&limit=100`, agora),
  ]);
  return { cliente, ativas: assinaturas.filter((a) => !a.deleted && a.status === "ACTIVE"), pagamentos: pagamentos.filter((p) => !p.deleted) };
}

export type Conta = Estado & { pagamentos: Pagamento[]; ativa: boolean; inicio: string | null };

async function situacao(agora: boolean): Promise<Conta> {
  const { cliente, ativas, pagamentos } = await consultar(agora);
  const inicio = cliente?.dateCreated ?? null;
  return { ...estado(hoje(), inicio, ativas.length > 0, pagamentos), pagamentos, ativa: ativas.length > 0, inicio };
}

/** Situação atual. Se o Asaas não responder, devolve null e o sistema segue liberado. */
export const assinatura = cache(async (agora: boolean = false): Promise<Conta | null> => {
  if (!cobrancaLigada()) return null;
  try {
    const guardada = agora ? null : await situacao(false);
    // Só a resposta "ativa" pode vir guardada: quem acabou de pagar é liberado na hora.
    return guardada?.situacao === "ativa" ? guardada : await situacao(true);
  } catch (e) {
    console.error("assinatura", (e as Error).message);
    return null;
  }
});

/** Passados os seis meses, leva as cobranças em aberto e a assinatura para o valor novo. */
export async function ajustarPreco() {
  if (!cobrancaLigada()) return;
  try {
    const { cliente, ativas, pagamentos } = await consultar();
    for (const a of ativas) {
      if (preco(cliente!.dateCreated, a.nextDueDate) !== PRECO || a.value === PRECO) continue;
      await asaas(`/subscriptions/${a.id}`, { method: "PUT", body: JSON.stringify({ value: PRECO }) });
    }
    for (const p of pagamentos.filter(aberto)) {
      if (preco(cliente!.dateCreated, p.dueDate) !== PRECO || p.value === PRECO) continue;
      await asaas(`/payments/${p.id}`, { method: "PUT", body: JSON.stringify({ billingType: "UNDEFINED", value: PRECO, dueDate: p.dueDate }) });
    }
  } catch (e) {
    console.error("ajuste de preço", (e as Error).message);
  }
}

const criar = (customer: string, inicio: string, vencimento: string) => asaas("/subscriptions", {
  method: "POST",
  body: JSON.stringify({ customer, billingType: "UNDEFINED", cycle: "MONTHLY", value: preco(inicio, vencimento), nextDueDate: vencimento, description: "Assinatura da plataforma de gestão", externalReference: REFERENCIA }),
});

export async function comecar(dados: { name: string; cpfCnpj: string; email?: string }) {
  let { cliente, ativas } = await consultar();
  if (ativas.length) throw new Error("A assinatura já está ativa.");
  cliente ??= await asaas<Cliente>("/customers", { method: "POST", body: JSON.stringify({ ...dados, externalReference: REFERENCIA }) });
  const fim = fimDoTeste(cliente.dateCreated);
  await criar(cliente.id, cliente.dateCreated, fim > hoje() ? fim : hoje());
  updateTag("asaas");
}

export async function renovar() {
  const { cliente, ativas, pagamentos } = await consultar();
  if (!cliente || ativas.length) throw new Error("Não há assinatura cancelada para renovar.");
  const { ate } = estado(hoje(), cliente.dateCreated, false, pagamentos);
  await criar(cliente.id, cliente.dateCreated, ate! > hoje() ? ate! : hoje());
  updateTag("asaas");
}

export async function cancelar() {
  const { ativas } = await consultar();
  for (const a of ativas) await asaas(`/subscriptions/${a.id}`, { method: "DELETE" });
  updateTag("asaas");
}
