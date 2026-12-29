// Lê as abas de serviços e vendas (buchada, carne de dentro, porco e banha, sangria, couros).
import { MESES } from "./format";
import type { Aba, Celula } from "./planilha";

export type Venda = {
  origem: string; data: string; cliente: string; produto: string;
  quantidade: number; unidade: string; preco: number; total: number; quitado: boolean;
};

const texto = (v: Celula) => (v === null || v === undefined ? "" : String(v).trim().replace(/\s+/g, " "));
const num = (v: Celula) => (typeof v === "number" && v > 0 ? v : null);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const COURO = "Comprador de couro";

function produtoDe(nome: string, preco = 0) {
  const n = nome.toLowerCase();
  if (n.startsWith("buch") || n === "bucho" || (!n && preco >= 8 && preco <= 11)) return "Buchada";
  if (n.startsWith("carne de dentro") || (!n && preco >= 13 && preco <= 16)) return "Carne de dentro";
  if (n.startsWith("sangria") || (!n && preco >= 100)) return "Sangria";
  return n ? n[0].toUpperCase() + n.slice(1) : "Serviço";
}

export function lerVendas(abas: Aba[]): { vendas: Venda[]; ignoradas: string[] } {
  const vendas: Venda[] = [];
  const ignoradas: string[] = [];
  const achar = (nome: string) => abas.find((a) => a.sheet.trim().toLowerCase() === nome);
  const add = (v: Omit<Venda, "preco"> & { preco?: number | null }) => {
    const total = Math.round(v.total * 100) / 100;
    const quantidade = Math.round(v.quantidade * 1000) / 1000;
    vendas.push({ ...v, total, quantidade, preco: Math.round((v.preco ?? total / quantidade) * 10000) / 10000 });
  };
  // Posição da coluna "Data" na linha de títulos (as abas começam em colunas diferentes).
  const titulos = (aba: Aba, ...nomes: string[]) => {
    for (let h = 0; h < aba.data.length; h++) {
      const linha = aba.data[h].map((c) => texto(c).toLowerCase());
      if (nomes.every((n) => linha.includes(n))) return { h, col: linha.indexOf(nomes[0]) };
    }
    return null;
  };

  // "Pagto Matadouro": sangria e a informação do que já foi pago em cada mês.
  const resumo: { linha: number; cliente: string; produto: string; mes: Date; quantidade: number; preco: number | null; total: number; pago: boolean }[] = [];
  const pagto = achar("pagto matadouro");
  if (pagto) {
    const t = titulos(pagto, "cliente", "pagador", "mês");
    if (t) pagto.data.slice(t.h + 1).forEach((r, i) => {
      const [cliente, , servico, mes, quantidade, preco, total, dtPago] = r.slice(t.col);
      if (!(mes instanceof Date) || !texto(cliente) || !num(total) || !num(quantidade)) return;
      resumo.push({
        linha: t.h + i + 2, cliente: texto(cliente), produto: produtoDe(texto(servico), num(preco) ?? 0), mes,
        quantidade: num(quantidade)!, preco: num(preco), total: num(total)!, pago: dtPago instanceof Date,
      });
    });
  }
  // A tabela de acerto (mês, despesas, total a receber, data) confirma pagamentos que ficaram
  // sem data nas linhas: só vale quando o total bate com a soma de um cliente naquele mês.
  const acerto = pagto && titulos(pagto, "mês", "despesas", "total a receber");
  if (pagto && acerto) for (const r of pagto.data.slice(acerto.h + 1)) {
    const [mes, , total, , dtPago] = r.slice(acerto.col);
    // "Junho", "julho " ou "abril": compara pelas três primeiras letras.
    const m = MESES.findIndex((n) => n.toLowerCase().slice(0, 3) === texto(mes).toLowerCase().slice(0, 3));
    if (m < 0 || !(dtPago instanceof Date) || !num(total)) continue;
    for (const cliente of new Set(resumo.map((x) => x.cliente))) {
      const doMes = resumo.filter((x) => x.cliente === cliente && x.mes.getUTCMonth() === m);
      if (Math.abs(doMes.reduce((s, x) => s + x.total, 0) - num(total)!) < 1) doMes.forEach((x) => (x.pago = true));
    }
  }
  const chave = (cliente: string, produto: string, data: string) => `${cliente.toLowerCase()}|${produto}|${data.slice(0, 7)}`;
  const pagos = new Set(resumo.filter((r) => r.pago).map((r) => chave(r.cliente, r.produto, iso(r.mes))));

  const diarios = new Set<string>();
  for (const nome of ["buchada", "carne de dentro"]) {
    const aba = achar(nome);
    const t = aba && titulos(aba, "data", "cliente", "kg");
    if (!aba || !t) continue;
    aba.data.slice(t.h + 1).forEach((r, i) => {
      const [dia, , , cliente, kg, preco, total] = r.slice(t.col);
      if (!(dia instanceof Date) || !num(total) || !num(kg)) return;
      if (!texto(cliente)) return void ignoradas.push(`${aba.sheet}, linha ${t.h + i + 2}: sem cliente`);
      const produto = produtoDe(nome);
      const k = chave(texto(cliente), produto, iso(dia));
      diarios.add(k);
      add({ origem: `${aba.sheet}:${t.h + i + 2}`, data: iso(dia), cliente: texto(cliente), produto, quantidade: num(kg)!, unidade: "kg", preco: num(preco), total: num(total)!, quitado: pagos.has(k) });
    });
  }

  // Do resumo entra só o que não está detalhado nas abas diárias, para não contar duas vezes.
  for (const r of resumo) {
    const data = iso(new Date(Date.UTC(r.mes.getUTCFullYear(), r.mes.getUTCMonth() + 1, 0)));
    if (diarios.has(chave(r.cliente, r.produto, iso(r.mes)))) continue;
    add({ origem: `Pagto Matadouro:${r.linha}`, data, cliente: r.cliente, produto: r.produto, quantidade: r.quantidade,
      unidade: r.produto === "Sangria" ? "cabeça" : "kg", preco: r.preco, total: r.total, quitado: r.pago });
  }

  const porco = achar("porco e banha");
  const tp = porco && titulos(porco, "data", "descrição", "cliente");
  if (porco && tp) porco.data.slice(tp.h + 1).forEach((r, i) => {
    const [dia, descricao, cliente, qtd, total, dtPago] = r.slice(tp.col);
    if (!(dia instanceof Date) || !num(total) || !num(qtd)) return;
    if (!texto(cliente)) return void ignoradas.push(`${porco.sheet}, linha ${tp.h + i + 2}: sem cliente (${texto(descricao)})`);
    const produto = produtoDe(texto(descricao));
    add({ origem: `${porco.sheet}:${tp.h + i + 2}`, data: iso(dia), cliente: texto(cliente), produto, quantidade: num(qtd)!,
      unidade: produto === "Banha" ? "L" : "kg", total: num(total)!, quitado: dtPago instanceof Date });
  });

  const couros = achar("couros");
  const tc = couros && titulos(couros, "dt carregamento", "quant");
  if (couros && tc) {
    const vistos = new Set<string>(); // a tabela aparece repetida na aba
    for (const r of couros.data.slice(tc.h + 1)) {
      const [dia, qtd, preco, total, dtPago] = r.slice(tc.col);
      if (!(dia instanceof Date) || !num(total) || !num(qtd)) continue;
      const origem = `Couros:${iso(dia)}:${qtd}`;
      if (vistos.has(origem)) continue;
      vistos.add(origem);
      add({ origem, data: iso(dia), cliente: COURO, produto: "Couro", quantidade: num(qtd)!, unidade: "un", preco: num(preco), total: num(total)!, quitado: dtPago instanceof Date });
    }
  }
  return { vendas, ignoradas };
}
