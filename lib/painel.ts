// Dados comuns às páginas do painel: período, cliente, abates e a cor fixa de cada cliente.
import { redirect } from "next/navigation";
import { exigir } from "@/lib/auth";
import { listarAbates, listarClientes, type Abate } from "@/lib/dados";
import { data, hoje, MESES, numero } from "@/lib/format";
import { paleta, precoCobrado } from "@/lib/graficos";
import { baldes, comAnos, dentro, periodo, type Preset } from "@/lib/periodo";
import { paginaInicial, pode, veFinanceiro } from "@/lib/permissoes";
import { animais } from "@/lib/planilha";

export type Busca = Record<string, string | undefined>;

export const valorDe = (l: Abate[]) => l.reduce((t, a) => t + Number(a.abate_valores?.valor ?? 0), 0);
export const kg = (l: Abate[]) => l.reduce((t, a) => t + Number(a.peso_kg), 0);
export const qtd = (n: number) => numero(n, n % 1 ? 1 : 0);
export const preco = (l: Abate[]) => precoCobrado(l.map((a) => ({ p: Number(a.peso_kg), v: Number(a.abate_valores?.valor ?? 0), porArroba: a.abate_valores?.unidade === "arroba" })));

export async function painel(busca: Promise<Busca>, padrao: Preset = "ano", soFinanceiro = false) {
  const p = await exigir();
  const fin = veFinanceiro(p);
  if (!pode(p, "painel", "ver") || (soFinanceiro && !fin)) redirect(paginaInicial(p));
  const s = await busca;
  const [todos, clientes] = await Promise.all([listarAbates({}, fin), listarClientes()]);
  const per = comAnos(periodo(s, hoje(), padrao), todos.map((a) => a.data), hoje());
  // Cor fixa por cliente, na ordem de quem mais comprou em todo o histórico.
  const total = new Map(clientes.map((c) => [c.id, kg(todos.filter((a) => a.cliente_id === c.id))]));
  const cores = paleta([...clientes].sort((a, b) => total.get(b.id)! - total.get(a.id)!).map((c) => c.id));
  const abates = todos.filter((a) => dentro(a.data, per) && (!s.cliente || a.cliente_id === s.cliente));
  const faixas = baldes(per);
  const porFaixa = <T,>(l: T[], d: (x: T) => string, f: (l: T[]) => number) => faixas.map((b) => f(l.filter((x) => dentro(d(x), b))));
  const compradores = clientes.map((c) => {
    const l = abates.filter((a) => a.cliente_id === c.id);
    return { id: c.id, nome: c.nome, cor: cores.get(c.id)!, agro: c.usa_preco_agro, l, valor: valorDe(l), animais: animais(l), peso: kg(l), preco: fin ? preco(l) : null };
  }).filter((c) => c.l.length).sort((a, b) => b.valor - a.valor || b.animais - a.animais);
  const [ano, fimAno] = [per.de.slice(0, 4), per.ate.slice(0, 4)];
  const texto = per.preset === "tudo" || per.preset === "anos" ? (per.anos!.length > 1 ? `anos ${per.anos!.join(", ")}` : `ano ${per.anos![0]}`) : ano === fimAno && per.preset === "ano" ? `Jan a ${MESES[Number(per.ate.slice(5, 7)) - 1]} ${ano}` : `${data(per.de)} a ${data(per.ate)}`;
  return { p, fin, s, per, todos, abates, clientes, cores, faixas, porFaixa, compradores, texto, exportar: pode(p, "painel", "exportar") };
}
