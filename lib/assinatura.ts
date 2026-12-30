// Regras da assinatura da plataforma. Funções puras: o Asaas é o registro dos pagamentos.
import { somarDias, somarMeses } from "./periodo";

export const TESTE_DIAS = 7, TOLERANCIA_DIAS = 5, PROMO = 99, PRECO = 120, MESES_PROMO = 6;

export type Pagamento = { id: string; status: string; value: number; dueDate: string; invoiceUrl?: string; deleted?: boolean };
export type Situacao = "sem" | "teste" | "ativa" | "atrasada" | "cancelada" | "bloqueada";
export type Estado = { situacao: Situacao; proxima: string | null; valor: number; link: string | null; ate: string | null };

/** Fim do teste grátis: é o vencimento da primeira cobrança. */
export const fimDoTeste = (inicio: string) => somarDias(inicio, TESTE_DIAS);
/** R$ 99 nas seis primeiras mensalidades; R$ 120 a partir da sétima. */
export const preco = (inicio: string, vencimento: string) => (vencimento >= somarMeses(fimDoTeste(inicio), MESES_PROMO) ? PRECO : PROMO);

const PAGO = ["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"];
export const pago = (p: Pagamento) => PAGO.includes(p.status);
export const aberto = (p: Pagamento) => !p.deleted && (p.status === "PENDING" || p.status === "OVERDUE");

/** `inicio` é o dia em que o cliente começou o teste (null: nunca começou). */
export function estado(hoje: string, inicio: string | null, ativa: boolean, pagamentos: Pagamento[]): Estado {
  if (!inicio) return { situacao: "sem", proxima: null, valor: PROMO, link: null, ate: null };
  const pagas = pagamentos.filter(pago).map((p) => p.dueDate).sort();
  const abertas = pagamentos.filter(aberto).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  // Até quando está coberto: um mês depois da última mensalidade paga, ou o fim do teste.
  const ate = pagas.length ? somarMeses(pagas.at(-1)!, 1) : fimDoTeste(inicio);
  const proxima = ativa ? abertas[0]?.dueDate ?? ate : null;
  const base = { proxima, ate, valor: abertas[0]?.value ?? preco(inicio, proxima ?? ate), link: abertas[0]?.invoiceUrl ?? null };
  const situacao: Situacao = !ativa ? (hoje <= ate ? "cancelada" : "bloqueada")
    : hoje > somarDias(ate, TOLERANCIA_DIAS) ? "bloqueada"
    : abertas.some((p) => p.dueDate < hoje) ? "atrasada"
    : !pagas.length && hoje <= ate ? "teste" : "ativa";
  return { situacao, ...base };
}

export const bloqueia = (s: Situacao) => s === "sem" || s === "bloqueada";
