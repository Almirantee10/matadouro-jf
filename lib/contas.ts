import { MESES } from "./format";

export type Titulo = {
  tipo: "abate" | "venda"; id: string; cliente_id: string; data: string; vencimento: string;
  descricao: string; valor: number; quitado: boolean; pago: number; falta: number;
};
export type Recebimento = { id: string; cliente_id: string; data: string; valor: number; tipo: string; conta: string | null; observacao: string | null };

const soma = <T>(l: T[], f: (x: T) => number) => Math.round(l.reduce((s, x) => s + Number(f(x)), 0) * 100) / 100;
export const dias = (de: string, ate: string) => Math.round((Date.parse(ate) - Date.parse(de)) / 86400000);

export function resumo(titulos: Titulo[], recebimentos: Recebimento[], hoje: string) {
  const falta = soma(titulos, (t) => t.falta);
  const vencido = soma(titulos.filter((t) => t.vencimento < hoje), (t) => t.falta);
  const usado = soma(titulos.filter((t) => !t.quitado), (t) => t.pago);
  const credito = Math.max(0, soma([soma(recebimentos, (r) => r.valor), -usado], (x) => x));
  return { falta, vencido, credito };
}

export const FAIXAS = ["Vencido há mais de 15 dias", "Vencido até 15 dias", "Vence em até 7 dias", "De 8 a 15 dias", "Mais de 15 dias"] as const;
export function faixa(vencimento: string, hoje: string) {
  const d = dias(hoje, vencimento);
  return FAIXAS[d < -15 ? 0 : d < 0 ? 1 : d <= 7 ? 2 : d <= 15 ? 3 : 4];
}

/** Agrupa o que falta por cliente e mês: "Abates de novembro". */
export function emAberto(titulos: Titulo[]) {
  const grupos = new Map<string, { cliente_id: string; origem: string; vencimento: string; valor: number; pago: number; falta: number }>();
  for (const t of titulos) {
    if (t.falta <= 0) continue;
    const origem = `${t.tipo === "abate" ? "Abates" : "Vendas"} de ${MESES[Number(t.data.slice(5, 7)) - 1].toLowerCase()}/${t.data.slice(0, 4)}`;
    const k = `${t.cliente_id}|${origem}`;
    const g = grupos.get(k) ?? { cliente_id: t.cliente_id, origem, vencimento: t.vencimento, valor: 0, pago: 0, falta: 0 };
    if (t.vencimento < g.vencimento) g.vencimento = t.vencimento;
    g.valor = soma([g.valor, t.valor], Number); g.pago = soma([g.pago, t.pago], Number); g.falta = soma([g.falta, t.falta], Number);
    grupos.set(k, g);
  }
  return [...grupos.values()].sort((a, b) => a.vencimento.localeCompare(b.vencimento));
}

export type Movimento = { data: string; texto: string; debito: number; credito: number; saldo: number };

/** Extrato: o que foi pago na hora aparece, mas não mexe no saldo. Saldo negativo é crédito. */
export function extrato(titulos: Titulo[], recebimentos: Recebimento[]): Movimento[] {
  const linhas = new Map<string, Omit<Movimento, "saldo"> & { n: number }>();
  for (const t of titulos) {
    const k = `${t.data}|0|${t.tipo}|${t.quitado}|${t.tipo === "venda" ? t.id : ""}`;
    const l = linhas.get(k) ?? { data: t.data, texto: "", debito: 0, credito: 0, n: 0 };
    l.n++;
    l.texto = (t.tipo === "venda" ? t.descricao : `${l.n} ${l.n === 1 ? "abate" : "abates"}`) + (t.quitado ? " (pago na hora)" : "");
    l.debito = soma([l.debito, t.valor], Number);
    if (t.quitado) l.credito = l.debito;
    linhas.set(k, l);
  }
  for (const r of recebimentos) {
    linhas.set(`${r.data}|1|${r.id}`, { data: r.data, texto: `${r.tipo === "adiantamento" ? "Adiantamento" : "Recebimento"}${r.conta ? ` em ${r.conta}` : ""}`, debito: 0, credito: Number(r.valor), n: 0 });
  }
  let saldo = 0;
  return [...linhas.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, { n: _n, ...l }]) => {
    saldo = soma([saldo, l.debito, -l.credito], Number);
    return { ...l, saldo };
  });
}
