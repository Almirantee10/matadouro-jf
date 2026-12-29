import { expect, test } from "vitest";
import { acumulado, animaisDe, diaSemana, faixaPeso, MEDIDAS, paleta, porEntidade, precoArroba, type Ab } from "../lib/graficos";

const ab = (o: Partial<Ab>): Ab => ({ d: "2026-03-02", c: "x", p: 225, banda: false, sexo: null, v: 4950, va: 4800, pc: 330, pa: 320, porArroba: true, ...o });

test("medidas dos gráficos", () => {
  const l = [ab({}), ab({ p: 75, banda: true, pc: 300 })];
  expect(animaisDe(l)).toBe(1.5);
  expect(MEDIDAS.arrobas.de(l)).toBe(20);
  expect(MEDIDAS.peso.de(l)).toBe(200);
  expect(precoArroba(l)).toBeCloseTo(322.5);
  expect(precoArroba([ab({ porArroba: false })])).toBeNull();
  expect([diaSemana("2026-03-02"), diaSemana("2026-03-01")]).toEqual([0, 6]);
  expect([149, 150, 209.9, 500].map(faixaPeso)).toEqual([0, 1, 2, 6]);
  expect(acumulado([1, 2, 3])).toEqual([1, 3, 6]);
});

test("cada cliente mantém sua cor e o excesso vira Outros", () => {
  const ids = Array.from({ length: 9 }, (_, i) => `c${i}`);
  const cores = paleta(ids);
  const s = porEntidade([ab({ c: "c1" }), ab({ c: "c7" }), ab({ c: "c8" })], (a) => a.c, cores, new Map(), 1, () => 0, animaisDe);
  expect(s.map((x) => [x.nome, x.v[0]])).toEqual([["c1", 1], ["Outros", 2]]);
  expect(s[0].cor).toBe(cores.get("c1"));
});
