import { expect, test } from "vitest";
import type { Titulo } from "../lib/contas";
import type { Abate, VendaLista } from "../lib/dados";
import { detalhar } from "../lib/extrato";

const t = (x: Partial<Titulo>): Titulo => ({ tipo: "abate", id: "a", cliente_id: "c", data: "2026-12-10", vencimento: "2026-12-20", descricao: "d", valor: 5711.67, quitado: false, pago: 0, falta: 5711.67, ...x });

test("extrato traz peso, preço da arroba e itens de venda", () => {
  const abates = [{ id: "a", peso_kg: 230, sexo: "Boi", parte: "inteiro", brinco: "7", abate_valores: { unidade: "arroba" } }] as unknown as Abate[];
  const vendas = [{ id: "v", venda_itens: [{ produto: "Porco", quantidade: 2, unidade: "un", preco: 100, total: 200 }, { produto: "Couro", quantidade: 1, unidade: "un", preco: 50, total: 50 }] }] as unknown as VendaLista[];
  const [e] = detalhar([t({}), t({ tipo: "venda", id: "v", data: "2026-12-11", valor: 250, pago: 100, falta: 150 })], abates, vendas);
  expect(e.linhas.map((l) => [l.item, l.peso, l.qtd, l.preco.replace(/\s/g, " "), l.falta])).toEqual([
    ["Abate inteiro boi", 230, "", "R$ 372,50/@", 5711.67], ["Porco", null, "2 un", "R$ 100,00", 150], ["Couro", null, "1 un", "R$ 50,00", null],
  ]);
  expect([e.valor, e.pago, e.falta]).toEqual([5961.67, 100, 5861.67]);
});
