// Contas dos gráficos: funções puras, sobre linhas já reduzidas ao necessário.
import { MESES } from "./format";

export type Ab = {
  d: string; c: string; p: number; banda: boolean; sexo: string | null;
  v: number; va: number; pc: number | null; pa: number | null; porArroba: boolean;
};
export type Serie = { nome: string; cor: string; v: (number | null)[] };

export const CORES = ["#A83240", "#2B7FC4", "#D28C10", "#4B3BA8", "#2E7D4F", "#0E8F9E", "#7D6A6D"];
export const CINZA = "#7D8A83";
export const DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

const soma = <T>(l: T[], f: (x: T) => number) => l.reduce((s, x) => s + f(x), 0);
export const centavos = (n: number) => Math.round(n * 100) / 100;
export const animaisDe = (l: Ab[]) => soma(l, (a) => (a.banda ? 0.5 : 1));
export const quilos = (l: Ab[]) => soma(l, (a) => a.p);

/** Preço médio da arroba, ponderado pelas arrobas. Só entra o que foi vendido por arroba. */
export function precoArroba(l: Ab[], campo: "pc" | "pa" = "pc") {
  const comPreco = l.filter((a) => a.porArroba && a[campo] != null);
  const arrobas = soma(comPreco, (a) => a.p / 15);
  return arrobas ? soma(comPreco, (a) => a[campo]! * (a.p / 15)) / arrobas : null;
}

/** Preço médio cobrado por arroba: valor ÷ arrobas do que foi vendido por arroba, com qualquer dos dois preços. */
export function precoCobrado(l: { p: number; v: number; porArroba: boolean }[]) {
  const comValor = l.filter((a) => a.porArroba && a.v > 0);
  const arrobas = soma(comValor, (a) => a.p / 15);
  return arrobas ? centavos(soma(comValor, (a) => a.v) / arrobas) : null;
}

export const MEDIDAS = {
  faturamento: { nome: "Faturamento", formato: "reais", media: false, de: (l: Ab[]) => centavos(soma(l, (a) => a.v)) },
  animais: { nome: "Animais", formato: "numero", media: false, de: animaisDe },
  arrobas: { nome: "Arrobas", formato: "arroba", media: false, de: (l: Ab[]) => quilos(l) / 15 },
  quilos: { nome: "Quilos", formato: "kg", media: false, de: quilos },
  peso: { nome: "Peso médio", formato: "kg", media: true, de: (l: Ab[]) => (l.length ? quilos(l) / animaisDe(l) : null) },
  preco: { nome: "Preço da arroba", formato: "reais", media: true, de: (l: Ab[]) => precoCobrado(l) },
} as const;
export type Medida = keyof typeof MEDIDAS;

export const mesDe = (d: string) => Number(d.slice(5, 7)) - 1;
/** Segunda = 0 … domingo = 6. */
export const diaSemana = (d: string) => (new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7;

/** Divide as linhas em grupos, um para cada posição do eixo. */
export function agrupar<T>(linhas: T[], n: number, posicao: (x: T) => number) {
  const g: T[][] = Array.from({ length: n }, () => []);
  for (const x of linhas) g[posicao(x)]?.push(x);
  return g;
}

/** Cor fixa por cliente (segue o cliente, não a posição no filtro). Do 8º em diante vira "Outros". */
export function paleta(ids: string[]) {
  return new Map(ids.map((id, i) => [id, i < CORES.length ? CORES[i] : CINZA]));
}

export function porEntidade<T>(
  linhas: T[], entidade: (x: T) => string, cores: Map<string, string>, nomes: Map<string, string>,
  n: number, posicao: (x: T) => number, valor: (l: T[]) => number | null,
): Serie[] {
  const grupos = new Map<string, T[]>();
  for (const x of linhas) {
    const id = entidade(x);
    const chave = cores.get(id) === CINZA || !cores.has(id) ? "outros" : id;
    if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave)!.push(x);
  }
  const ordem = [...cores.keys(), "outros"];
  return ordem.filter((id) => grupos.has(id)).map((id) => ({
    nome: id === "outros" ? "Outros" : nomes.get(id) ?? id,
    cor: id === "outros" ? CINZA : cores.get(id)!,
    v: agrupar(grupos.get(id)!, n, posicao).map((g) => (g.length ? valor(g) : null)),
  }));
}

export function acumulado(v: number[]) {
  let s = 0;
  return v.map((x) => (s = centavos(s + x)));
}

export const FAIXAS_PESO = ["até 150", "150–180", "180–210", "210–240", "240–270", "270–300", "300 ou mais"];
export const faixaPeso = (kg: number) => (kg < 150 ? 0 : Math.min(6, Math.floor((kg - 150) / 30) + 1));

export { MESES };
