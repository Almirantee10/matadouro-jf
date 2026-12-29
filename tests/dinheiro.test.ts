import { expect, test } from "vitest";
import { emAberto, extrato, faixa, resumo, type Titulo } from "../lib/contas";
import { lerVendas } from "../lib/planilha-vendas";

const d = (m: number, dia: number) => new Date(Date.UTC(2026, m - 1, dia));
const t = (o: Partial<Titulo>): Titulo => ({ tipo: "abate", id: "1", cliente_id: "c", data: "2026-11-10", vencimento: "2026-11-25", descricao: "Abate", valor: 100, quitado: false, pago: 0, falta: 100, ...o });

test("resumo, faixas e extrato", () => {
  const titulos = [t({ pago: 100, falta: 0 }), t({ id: "2", pago: 20, falta: 80 }), t({ id: "3", quitado: true, pago: 100, falta: 0 })];
  const rec = [{ id: "r", cliente_id: "c", data: "2026-11-20", valor: 120, tipo: "recebimento", conta: "Caixa", observacao: null }];
  expect(resumo(titulos, rec, "2026-12-01")).toEqual({ falta: 80, vencido: 80, credito: 0 });
  expect(resumo([], rec, "2026-12-01").credito).toBe(120);
  expect(emAberto(titulos)).toMatchObject([{ origem: "Abates de nov/2026", falta: 80 }]);
  expect(extrato(titulos, rec).at(-1)!.saldo).toBe(80);
  expect(faixa("2026-11-01", "2026-12-01")).toBe("Vencido há mais de 15 dias");
  expect(faixa("2026-12-01", "2026-12-01")).toBe("Vence em até 7 dias");
});

test("vendas da planilha sem contar duas vezes", () => {
  const { vendas, ignoradas } = lerVendas([
    { sheet: "Buchada", data: [["Nº", "Data", "Dia", "Descrição", "Cliente", "kg", "Unit", "Total", "Pgto"], [null, d(4, 1), "Qua", "Buchada", "Casa A", 10, 9, 90, null], [null, d(4, 2), "Qui", null, null, null, 9, 0]] },
    { sheet: "Pagto Matadouro", data: [[null, "Cliente", "Pagador", "Serviço", "Mês", "Quantidade", "Valor UM", "Valor total", "DT Pagto"],
      [null, "Casa A", "Casa A", "Bucho", d(4, 1), 10, 9, 90, d(5, 14)],
      [null, "Casa A", "Casa A", "Bucho", d(3, 1), 20, 9, 180, null],
      [null, "Casa A", "Casa A", null, d(4, 1), 2, 200, 400, null]] },
    { sheet: "Porco e Banha", data: [["Nº", "Data", "Descrição", "Cliente", "KG", "Total", "Pgto"], [null, d(2, 1), "porco", "Casa A", 2, 30, d(2, 2)], [null, d(2, 1), "porco", null, 1, 15, null]] },
    { sheet: "Couros", data: [["DT Carregamento", "Quant", "Valor UM", "Valor Total", "Dt Pagametno"], [d(3, 13), 100, 12, 1200, d(3, 13)], [d(3, 13), 100, 12, 1200, d(3, 13)]] },
  ]);
  expect(vendas.map((v) => [v.produto, v.data, v.total, v.quitado])).toEqual([
    ["Buchada", "2026-04-01", 90, true], ["Buchada", "2026-03-31", 180, false], ["Sangria", "2026-04-30", 400, false],
    ["Porco", "2026-02-01", 30, true], ["Couro", "2026-03-13", 1200, true],
  ]);
  expect(ignoradas).toHaveLength(1);
});

test("tabela de acerto confirma o mês pago quando o total bate", () => {
  const { vendas } = lerVendas([{ sheet: "Pagto Matadouro", data: [
    [null, "Cliente", "Pagador", "Serviço", "Mês", "Quantidade", "Valor UM", "Valor total", "DT Pagto"],
    [null, "Casa A", "Casa A", "Sangria", d(9, 1), 1, 100, 100, null],
    [null, "Casa A", "Casa A", "Bucho", d(9, 1), 10, 9, 90, null],
    [null, "Casa A", "Casa A", "Sangria", d(10, 1), 1, 100, 100, null],
    [null, null, null, "Mês", "Despesas", "Total a Receber", "Valor Final", "Dt Pagamento"],
    [null, null, null, "setembro", 50, 190, 140, d(10, 7)],
    [null, null, null, "Outubro", 50, 999, 949, d(11, 7)],
  ] }]);
  expect(vendas.map((v) => v.quitado)).toEqual([true, true, false]);
});
