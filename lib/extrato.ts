import type { Titulo } from "./contas";
import { reais } from "./format";
import type { Abate, VendaLista } from "./dados";

export type Linha = { data: string; item: string; brinco: string; peso: number | null; qtd: string; preco: string; valor: number; pago: number | null; falta: number | null };
export type Extrato = { cliente_id: string; linhas: Linha[]; valor: number; pago: number; falta: number };

const soma = (l: number[]) => Math.round(l.reduce((s, x) => s + x, 0) * 100) / 100;

/** Extrato por cliente: um animal (ou item de venda) por linha, com peso e preço. */
export function detalhar(titulos: Titulo[], abates: Abate[], vendas: VendaLista[]): Extrato[] {
  const abate = new Map(abates.map((a) => [a.id, a])), venda = new Map(vendas.map((v) => [v.id, v]));
  const clientes = new Map<string, Extrato>();
  for (const t of [...titulos].sort((a, b) => a.data.localeCompare(b.data))) {
    const e = clientes.get(t.cliente_id) ?? { cliente_id: t.cliente_id, linhas: [], valor: 0, pago: 0, falta: 0 };
    clientes.set(t.cliente_id, e);
    const dinheiro = { pago: Number(t.pago), falta: Number(t.falta) };
    const base = { data: t.data, item: t.descricao, brinco: "", peso: null, qtd: "", preco: "", valor: Number(t.valor), ...dinheiro };
    const a = t.tipo === "abate" ? abate.get(t.id) : undefined;
    const itens = t.tipo === "venda" ? venda.get(t.id)?.venda_itens : undefined;
    if (a) {
      const peso = Number(a.peso_kg), arroba = a.abate_valores?.unidade === "arroba";
      // O preço aplicado sai do próprio valor: vale tanto o preço do cliente quanto o do Agro.
      const preco = peso ? Number(t.valor) / (arroba ? peso / 15 : peso) : 0;
      e.linhas.push({ ...base, item: ["Abate", a.parte === "banda" ? "banda" : "inteiro", a.sexo && ({ M: "macho", F: "fêmea" }[a.sexo] ?? a.sexo.toLowerCase())].filter(Boolean).join(" "), brinco: a.brinco ?? "", peso, preco: preco ? `${reais(preco)}/${arroba ? "@" : "kg"}` : "" });
    } else if (itens?.length) {
      // O recebido e o saldo são da venda inteira: aparecem uma vez só.
      itens.forEach((i, n) => e.linhas.push({ ...base, item: i.produto, qtd: `${Number(i.quantidade).toLocaleString("pt-BR")} ${i.unidade}`, preco: reais(Number(i.preco)), valor: Number(i.total), pago: n ? null : dinheiro.pago, falta: n ? null : dinheiro.falta }));
    } else e.linhas.push(base);
    e.valor = soma([e.valor, Number(t.valor)]); e.pago = soma([e.pago, dinheiro.pago]); e.falta = soma([e.falta, dinheiro.falta]);
  }
  return [...clientes.values()];
}
