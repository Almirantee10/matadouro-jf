import { MESES } from "./format";

export type Titulo = {
  tipo: "abate" | "venda"; id: string; cliente_id: string; data: string; vencimento: string;
  descricao: string; valor: number; quitado: boolean; pago: number; falta: number; recebido_em?: string | null;
};
export type Recebimento = { id: string; cliente_id: string; data: string; valor: number; tipo: string; conta: string | null; observacao: string | null; forma?: string | null; desconto?: number; juros_multa?: number };

const soma = <T>(l: T[], f: (x: T) => number) => Math.round(l.reduce((s, x) => s + Number(f(x)), 0) * 100) / 100;
export const dias = (de: string, ate: string) => Math.round((Date.parse(ate) - Date.parse(de)) / 86400000);

/** Quanto o recebimento abate da dívida: valor + desconto − juros e multa. */
export const abate = (r: { valor: number; desconto?: number; juros_multa?: number }) => Number(r.valor) + Number(r.desconto ?? 0) - Number(r.juros_multa ?? 0);

export function resumo(titulos: Titulo[], recebimentos: Recebimento[], hoje: string) {
  const falta = soma(titulos, (t) => t.falta);
  const vencido = soma(titulos.filter((t) => t.vencimento < hoje), (t) => t.falta);
  const usado = soma(titulos.filter((t) => !t.quitado), (t) => t.pago);
  const credito = Math.max(0, soma([soma(recebimentos, abate), -usado], (x) => x));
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

export type Movimento = { data: string; texto: string; debito: number; credito: number; saldo: number; titulos: Titulo[] };

/** Reparte um pagamento entre os lançamentos escolhidos, na ordem, sem passar do que falta em cada um. */
export function distribuir(titulos: { id: string; falta: number }[], valor: number) {
  let resta = Math.round(valor * 100);
  const partes: Record<string, number> = {};
  for (const t of titulos) {
    const c = Math.min(resta, Math.round(Number(t.falta) * 100));
    if (c > 0) { partes[t.id] = c / 100; resta -= c; }
  }
  return partes;
}

/** Extrato: o que foi pago na hora aparece, mas não mexe no saldo. Saldo negativo é crédito. */
export function extrato(titulos: Titulo[], recebimentos: Recebimento[]): Movimento[] {
  const linhas = new Map<string, Omit<Movimento, "saldo"> & { n: number }>();
  for (const t of titulos) {
    const k = `${t.data}|0|${t.tipo}|${t.quitado}|${t.tipo === "venda" ? t.id : ""}`;
    const l = linhas.get(k) ?? { data: t.data, texto: "", debito: 0, credito: 0, n: 0, titulos: [] };
    l.titulos.push(t);
    l.n++;
    l.texto = (t.tipo === "venda" ? t.descricao : `${l.n} ${l.n === 1 ? "abate" : "abates"}`) + (t.quitado ? " (pago na hora)" : "");
    l.debito = soma([l.debito, t.valor], Number);
    if (t.quitado) l.credito = l.debito;
    linhas.set(k, l);
  }
  for (const r of recebimentos) {
    linhas.set(`${r.data}|1|${r.id}`, { data: r.data, texto: `${r.tipo === "adiantamento" ? "Adiantamento" : "Recebimento"}${r.conta ? ` em ${r.conta}` : ""}`, debito: 0, credito: soma([r], abate), n: 0, titulos: [] });
  }
  let saldo = 0;
  return [...linhas.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, { n: _n, ...l }]) => {
    saldo = soma([saldo, l.debito, -l.credito], Number);
    return { ...l, saldo };
  });
}

/** Saldo em aberto e vencido de um conjunto de títulos. */
export const resumoCliente = (titulos: Titulo[], hoje: string) => ({
  falta: soma(titulos, (t) => t.falta),
  vencido: soma(titulos.filter((t) => t.vencimento < hoje), (t) => t.falta),
});

/** Dinheiro que entrou: recebimentos registrados e o que foi pago na hora. */
export const entradas = (titulos: Titulo[], recebimentos: Recebimento[]) => [
  ...recebimentos.map((r) => ({ data: r.data, valor: Number(r.valor) })),
  ...titulos.filter((t) => t.quitado).map((t) => ({ data: t.recebido_em ?? t.data, valor: Number(t.valor) })),
];

export type Conta = {
  chave: string; cliente_id: string; referencia: string; lancamento: string; vencimento: string;
  valor: number; pago: number; falta: number; vencido: number;
  itens: { data: string; vencimento: string; descricao: string; valor: number; pago: number; falta: number }[];
};
export type Situacao = "recebida" | "vencida" | "parcial" | "avencer";

/** Uma conta por cliente, somando abates e vendas. Original e recebido são do que está pendente. */
export function contas(titulos: Titulo[], hoje: string): Conta[] {
  const grupos = new Map<string, Conta>();
  for (const t of titulos) {
    const g = grupos.get(t.cliente_id) ?? { chave: t.cliente_id, cliente_id: t.cliente_id, referencia: "", lancamento: "", vencimento: "", valor: 0, pago: 0, falta: 0, vencido: 0, itens: [] };
    g.itens.push({ data: t.data, vencimento: t.vencimento, descricao: t.descricao, valor: Number(t.valor), pago: Number(t.pago), falta: Number(t.falta) });
    if (t.data > g.lancamento) g.lancamento = t.data;
    grupos.set(t.cliente_id, g);
  }
  for (const g of grupos.values()) {
    // Em aberto primeiro, do mais novo para o mais antigo.
    g.itens.sort((a, b) => Number(b.falta > 0) - Number(a.falta > 0) || b.data.localeCompare(a.data));
    const abertos = g.itens.filter((i) => i.falta > 0);
    const base = abertos.length ? abertos : g.itens;
    const meses = [...new Set(abertos.map((i) => i.data.slice(0, 7)))].sort();
    g.referencia = meses.map((m) => `${MESES[Number(m.slice(5)) - 1].toLowerCase()}/${m.slice(0, 4)}`).join(", ") || "Nada pendente";
    g.vencimento = base.reduce((m, i) => (!m || i.vencimento < m ? i.vencimento : m), "");
    g.valor = soma(base, (i) => i.valor); g.pago = soma(base, (i) => i.pago); g.falta = soma(g.itens, (i) => i.falta);
    g.vencido = soma(abertos.filter((i) => i.vencimento < hoje), (i) => i.falta);
  }
  return [...grupos.values()];
}
export const situacao = (c: Pick<Conta, "falta" | "vencido" | "pago">): Situacao => (c.falta <= 0 ? "recebida" : c.vencido > 0 ? "vencida" : c.pago > 0 ? "parcial" : "avencer");

export const ATRASOS = [{ nome: "1 a 7 dias", min: 1, max: 7 }, { nome: "8 a 15 dias", min: 8, max: 15 }, { nome: "16 a 30 dias", min: 16, max: 30 }, { nome: "31 a 60 dias", min: 31, max: 60 }, { nome: "Acima de 60", min: 61, max: Infinity }];
export const atrasoDe = (vencimento: string, hoje: string) => ATRASOS.findIndex((a) => { const d = dias(vencimento, hoje); return d >= a.min && d <= a.max; });
