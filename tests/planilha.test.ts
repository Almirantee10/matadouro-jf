import { expect, test } from "vitest";
import { animais, lerAbas } from "../lib/planilha";
import { lerNumero } from "../lib/format";

const titulos = ["Data", "Dia da semana", "Cliente", "ID do Animal", "KG", "Valor @ para Agro JF", "VL Total", "Valor KG Terceiros", "Total", "OBS1", "OBS2", "Status", "Conta"];
const dia = new Date(Date.UTC(2026, 0, 5));

test("lê abas com e sem coluna vazia à esquerda", () => {
  const { linhas, ignoradas } = lerAbas([
    { sheet: "Jan", data: [["título"], titulos, [dia, "Segunda", "Mercado A", 12, 225, 280, 4200, 310, 4650, "Banda", null, "Recebido", "Dinheiro"]] },
    { sheet: "Ago", data: [[null, ...titulos], [null, dia, "Segunda", "mercado a", null, 210, 295, 4130, 0, 0, "Fulano", true, false], [null, dia, "Segunda", "Mercado A", null, null]] },
    { sheet: "Outra", data: [["Data", "Cliente", "kg"], [dia, "x", 1]] },
  ]);
  expect(linhas).toHaveLength(2);
  expect(linhas[0]).toMatchObject({ origem: "Jan:3", data: "2026-01-05", brinco: "12", parte: "banda", preco_cliente: 310, recebido: true, conta: "Dinheiro" });
  expect(linhas[1]).toMatchObject({ cliente: "Mercado A", preco_cliente: null, recebido: true, observacao: "Fulano" });
  expect(ignoradas).toEqual(["Ago, linha 3: sem peso"]);
  expect(animais(linhas)).toBe(1.5);
});

test("lê números no formato brasileiro", () => {
  expect(lerNumero("1.234,5")).toBe(1234.5);
  expect(lerNumero("234.5")).toBe(234.5);
  expect(lerNumero("R$ 1.500,50")).toBe(1500.5);
  expect(lerNumero("1.500")).toBe(1500);
  expect(lerNumero("0.500")).toBe(0.5);
  expect(lerNumero("")).toBeNull();
  expect(lerNumero("abc")).toBeNull();
});

test("CSV não deixa passar fórmula", async () => {
  const { celulaCsv } = await import("../lib/csv");
  expect(celulaCsv("=1+1")).toBe(`"'=1+1"`);
  expect(celulaCsv('a"b')).toBe(`"a""b"`);
});
