import { expect, test } from "vitest";
import { estado, preco, type Pagamento } from "../lib/assinatura";

const p = (dueDate: string, status = "PENDING", value = 99): Pagamento => ({ id: dueDate, dueDate, status, value });
const inicio = "2027-01-01"; // teste até 08/01

test("R$ 99 nas seis primeiras mensalidades, R$ 120 na sétima", () => {
  expect(["2027-01-08", "2027-06-08", "2027-07-08"].map((v) => preco(inicio, v))).toEqual([99, 99, 120]);
});

test("teste grátis, atraso com tolerância de 5 dias e bloqueio", () => {
  expect(estado("2027-01-01", null, false, []).situacao).toBe("sem");
  const e = estado("2027-01-05", inicio, true, [p("2027-01-08")]);
  expect([e.situacao, e.proxima, e.valor]).toEqual(["teste", "2027-01-08", 99]);
  expect(estado("2027-01-13", inicio, true, [p("2027-01-08", "OVERDUE")]).situacao).toBe("atrasada");
  expect(estado("2027-01-14", inicio, true, [p("2027-01-08", "OVERDUE")]).situacao).toBe("bloqueada");
  const paga = estado("2027-02-01", inicio, true, [p("2027-01-08", "RECEIVED"), p("2027-02-08")]);
  expect([paga.situacao, paga.proxima]).toEqual(["ativa", "2027-02-08"]);
});

test("cancelada vale até o fim do período pago; renovar não libera sem pagar", () => {
  const pagas = [p("2027-01-08", "RECEIVED")];
  expect(estado("2027-02-08", inicio, false, pagas).situacao).toBe("cancelada");
  expect(estado("2027-02-09", inicio, false, pagas).situacao).toBe("bloqueada");
  expect(estado("2027-04-01", inicio, true, [...pagas, p("2027-04-01")]).situacao).toBe("bloqueada");
});
