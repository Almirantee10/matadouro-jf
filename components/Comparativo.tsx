import { Grafico, type Formato } from "@/components/Grafico";
import { MESES } from "@/lib/format";
import { CORES } from "@/lib/graficos";

/** Janeiro contra janeiro: uma série por ano, mês a mês. */
export function Comparativo<T>({ titulo, anos, itens, data, medida, formato = "numero", semTotal, exportar }: {
  titulo: string; anos: string[]; itens: T[]; data: (x: T) => string; medida: (l: T[]) => number | null;
  formato?: Formato; semTotal?: boolean; exportar?: boolean;
}) {
  const series = anos.slice().sort().map((ano, i) => ({
    nome: ano, cor: CORES[i % CORES.length],
    v: MESES.map((_, m) => { const l = itens.filter((x) => data(x).startsWith(`${ano}-${String(m + 1).padStart(2, "0")}`)); return l.length ? medida(l) : null; }),
  }));
  const totais = series.map((s) => { const v = medida(itens.filter((x) => data(x).startsWith(s.nome))); return `${s.nome}: ${v == null ? "—" : new Intl.NumberFormat("pt-BR", formato === "reais" ? { style: "currency", currency: "BRL" } : { maximumFractionDigits: 1 }).format(v)}${formato === "kg" ? " kg" : ""}`; });
  return <Grafico largo titulo={titulo} nota={`${semTotal ? "No ano" : "Total"} · ${totais.join(" · ")}`} rotulos={[...MESES]} series={series} formato={formato} semTotal={semTotal} exportar={exportar} tipos={["barras", "linha", "tabela"]} />;
}
