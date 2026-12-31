import { expect, test } from "vitest";
import { bloqueia, estado, fimDoTeste, preco, type Pagamento } from "../lib/assinatura";

const p = (dueDate: string, status = "PENDING", value = 100): Pagamento => ({ id: dueDate, dueDate, status, value });
const inicio = "2027-01-02";

test("R$ 100 nas seis primeiras mensalidades, R$ 120 na sétima", () => {
  expect(["2027-01-07", "2027-06-07", "2027-07-07"].map((v) => preco(inicio, v))).toEqual([100, 100, 120]);
  expect(fimDoTeste("2027-03-10")).toBe("2027-03-10");
  expect(preco("2027-03-10", "2027-08-10")).toBe(100);
});

test("sem assinar: liberado até 07/01/2027, depois só consulta", () => {
  expect(bloqueia(estado("2027-01-07", null, false, []))).toBe(false);
  expect(bloqueia(estado("2027-01-08", null, false, []))).toBe(true);
});

test("período grátis, atraso com tolerância de 5 dias e bloqueio", () => {
  const e = estado("2027-01-05", inicio, true, [p("2027-01-07")]);
  expect([e.situacao, e.proxima, e.valor]).toEqual(["teste", "2027-01-07", 100]);
  expect(estado("2027-01-12", inicio, true, [p("2027-01-07", "OVERDUE")]).situacao).toBe("atrasada");
  expect(estado("2027-01-13", inicio, true, [p("2027-01-07", "OVERDUE")]).situacao).toBe("bloqueada");
  const paga = estado("2027-02-01", inicio, true, [p("2027-01-07", "RECEIVED"), p("2027-02-07")]);
  expect([paga.situacao, paga.proxima]).toEqual(["ativa", "2027-02-07"]);
});

test("cancelada vale até o fim do período pago; renovar não libera sem pagar", () => {
  const pagas = [p("2027-01-07", "RECEIVED")];
  expect(estado("2027-02-07", inicio, false, pagas).situacao).toBe("cancelada");
  expect(estado("2027-02-08", inicio, false, pagas).situacao).toBe("bloqueada");
  expect(estado("2027-04-01", inicio, true, [...pagas, p("2027-04-01")]).situacao).toBe("bloqueada");
});
