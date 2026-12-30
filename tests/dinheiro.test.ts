import { comAnos, dentro } from "../lib/periodo";
import { expect, test } from "vitest";
import { abate, atrasoDe, contas, distribuir, emAberto, extrato, faixa, resumo, situacao, type Titulo } from "../lib/contas";
import { precoCobrado } from "../lib/graficos";
import { baldes, periodo, variacao } from "../lib/periodo";
import { lerVendas } from "../lib/planilha-vendas";

const d = (m: number, dia: number) => new Date(Date.UTC(2026, m - 1, dia));
const t = (o: Partial<Titulo>): Titulo => ({ tipo: "abate", id: "1", cliente_id: "c", data: "2026-11-10", vencimento: "2026-11-25", descricao: "Abate", valor: 100, quitado: false, pago: 0, falta: 100, ...o });

test("pagamento do movimento não passa do que falta em cada lançamento", () => {
  expect(distribuir([{ id: "a", falta: 100.1 }, { id: "b", falta: 50 }], 120)).toEqual({ a: 100.1, b: 19.9 });
  expect(distribuir([{ id: "a", falta: 30 }], 80)).toEqual({ a: 30 });
});

test("escolher anos compara só os anos marcados", () => {
  const p = comAnos(periodo({ periodo: "anos", anos: "2027" }, "2027-03-10", "ano"), ["2026-05-01", "2027-01-02"], "2027-03-10");
  expect([p.de, p.ate, p.anos, p.disponiveis]).toEqual(["2027-01-01", "2027-03-10", ["2027"], ["2026", "2027"]]);
  expect([dentro("2026-05-01", p), dentro("2027-01-02", p)]).toEqual([false, true]);
});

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

test("uma conta por cliente, desconto e juros", () => {
  const titulos = [t({ pago: 100, falta: 0 }), t({ id: "2", pago: 20, falta: 80 }), t({ id: "3", tipo: "venda", data: "2026-12-05", vencimento: "2026-12-20", pago: 0 })];
  const lista = contas(titulos, "2026-12-01");
  expect(lista).toHaveLength(1);
  const [c] = lista;
  expect([c.referencia, c.lancamento, c.valor, c.pago, c.falta, c.vencido, situacao(c)]).toEqual(["nov/2026, dez/2026", "2026-12-05", 200, 20, 180, 80, "vencida"]);
  const [quitado] = contas([t({ pago: 100, falta: 0 })], "2026-12-01");
  expect([quitado.referencia, situacao(quitado)]).toEqual(["Nada pendente", "recebida"]);
  expect(situacao({ falta: 10, vencido: 0, pago: 5 })).toBe("parcial");
  expect(situacao({ falta: 0, vencido: 0, pago: 5 })).toBe("recebida");
  expect(abate({ valor: 95, desconto: 10, juros_multa: 5 })).toBe(100);
  expect(atrasoDe("2026-11-24", "2026-12-01")).toBe(0);
  expect(atrasoDe("2026-11-23", "2026-12-01")).toBe(1);
  expect(atrasoDe("2026-09-01", "2026-12-01")).toBe(4);
  expect(atrasoDe("2026-12-01", "2026-12-01")).toBe(-1);
});

test("períodos e comparação", () => {
  expect(periodo({ periodo: "mes" }, "2026-03-31", "ano")).toMatchObject({ de: "2026-03-01", ate: "2026-03-31", anterior: { de: "2026-02-01", ate: "2026-02-28" } });
  expect(periodo({ periodo: "mes_anterior" }, "2026-01-15", "ano")).toMatchObject({ de: "2025-12-01", ate: "2025-12-31", anterior: { de: "2025-11-01", ate: "2025-11-30" } });
  expect(periodo({ periodo: "semana" }, "2026-12-29", "ano")).toMatchObject({ de: "2026-12-28", ate: "2026-12-29" });
  expect(periodo({ periodo: "ontem" }, "2026-01-01", "ano").de).toBe("2025-12-31");
  expect(periodo({ periodo: "personalizado", de: "2026-05-10", ate: "2026-05-01" }, "2026-12-29", "ano")).toMatchObject({ de: "2026-05-01", ate: "2026-05-10", anterior: { de: "2026-04-21", ate: "2026-04-30" } });
  expect(periodo({}, "2026-12-29", "tudo").anterior).toBeNull();
  expect(baldes({ de: "2026-01-01", ate: "2026-12-29" })).toHaveLength(12);
  expect(baldes({ de: "2026-02-27", ate: "2026-03-02" }).map((b) => b.rotulo)).toEqual(["27/02", "28/02", "01/03", "02/03"]);
  expect(variacao(150, 100)).toBe(50);
  expect(variacao(1, 0)).toBeNull();
});

test("preço médio cobrado por arroba", () => {
  expect(precoCobrado([{ p: 150, v: 3000, porArroba: true }, { p: 300, v: 6600, porArroba: true }, { p: 100, v: 999, porArroba: false }, { p: 90, v: 0, porArroba: true }])).toBe(320);
  expect(precoCobrado([])).toBeNull();
});
