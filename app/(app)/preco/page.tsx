import { Cabecalho, Cartao } from "@/components/Cabecalho";
import { Comparativo } from "@/components/Comparativo";
import { Grafico } from "@/components/Grafico";
import { numero, reais } from "@/lib/format";
import { CINZA, CORES, precoArroba } from "@/lib/graficos";
import { painel, preco, type Busca } from "@/lib/painel";
import type { Abate } from "@/lib/dados";

const linhas = (l: Abate[]) => l.map((a) => ({
  d: a.data, c: a.cliente_id, p: Number(a.peso_kg), banda: a.parte === "banda", sexo: a.sexo,
  v: Number(a.abate_valores?.valor ?? 0), va: Number(a.abate_valores?.valor_agro ?? 0),
  pc: a.abate_valores?.preco_cliente == null ? null : Number(a.abate_valores.preco_cliente),
  pa: a.abate_valores?.preco_agro == null ? null : Number(a.abate_valores.preco_agro),
  porArroba: a.abate_valores?.unidade === "arroba",
}));
const centavos = (n: number | null) => (n == null ? null : Math.round(n * 100) / 100);

export default async function Preco({ searchParams }: { searchParams: Promise<Busca> }) {
  const { s, per, abates, clientes, faixas, porFaixa, compradores, texto, exportar } = await painel(searchParams, "ano", true);
  const todas = linhas(abates);
  const terceiros = porFaixa(todas, (a) => a.d, (l) => centavos(precoArroba(l, "pc")) as number);
  const agro = porFaixa(todas, (a) => a.d, (l) => centavos(precoArroba(l, "pa")) as number);
  // Diferença e ganho só onde o mesmo lançamento tem os dois preços.
  const pares = todas.filter((a) => a.pc != null && a.va > 0);
  const c = precoArroba(pares, "pc"), a = precoArroba(pares, "pa");
  const ganho = (l: typeof pares) => l.reduce((t, x) => t + (x.v - x.va), 0);
  const cartao = (nome: string, serie: (number | null)[]) => {
    const i = serie.reduce<number>((u, x, j) => (x ? j : u), -1), p = serie.findIndex((x) => x);
    const v = serie[i];
    return <Cartao nome={i < 0 ? nome : `${nome} em ${faixas[i].rotulo}`} valor={v ? reais(v) : "—"} nota={v && i > p ? `${v >= serie[p]! ? "+" : ""}${numero((v / serie[p]! - 1) * 100, 1)}% sobre ${faixas[p].rotulo}` : undefined} />;
  };
  const geral = preco(abates);

  return (
    <>
      <Cabecalho titulo="Preço da arroba" resumo={`Quanto a arroba valeu e quanto rendeu a venda a terceiros, ${texto}`} per={per} clientes={clientes} cliente={s.cliente} />
      <div className="numeros">
        {cartao("@ Agro JF", agro)}
        {cartao("@ terceiros", terceiros)}
        <Cartao nome="Diferença média por @" valor={c != null && a != null ? reais(c - a) : "—"} nota="terceiros menos Agro JF" />
        <Cartao nome="Diferença acumulada" valor={reais(ganho(pares))} nota="vendas a terceiros no período" />
      </div>
      {per.anos && <>
        <Comparativo titulo="@ para terceiros: comparação entre anos" anos={per.anos} itens={todas} data={(a) => a.d} medida={(l) => centavos(precoArroba(l, "pc"))} formato="reais" semTotal exportar={exportar} />
        <Comparativo titulo="@ Agro JF: comparação entre anos" anos={per.anos} itens={todas} data={(a) => a.d} medida={(l) => centavos(precoArroba(l, "pa"))} formato="reais" semTotal exportar={exportar} />
      </>}
      <Grafico titulo="Preço médio da arroba por mês" nota="Em reais por arroba (15 kg), ponderado pelo peso" rotulos={faixas.map((f) => f.rotulo)} formato="reais" semTotal exportar={exportar} tipos={["linha", "tabela"]}
        series={[{ nome: "Preço para terceiros", cor: CORES[0], v: terceiros }, { nome: "Preço Agro JF", cor: CORES[1], v: agro }]} />
      <Grafico titulo="Diferença entre o preço de terceiros e o da Agro JF" nota="Em reais por mês" rotulos={faixas.map((f) => f.rotulo)} formato="reais" exportar={exportar} tipos={["barras", "tabela"]}
        series={[{ nome: "Diferença", cor: "#7D6A6D", v: porFaixa(pares, (x) => x.d, ganho) }]} />
      <Grafico titulo="Preço médio da arroba por cliente" nota={`Média geral: ${geral == null ? "—" : reais(geral)}`} rotulos={[...compradores.map((x) => x.nome), "Média geral"]} cores={[...compradores.map((x) => x.cor), CINZA]} formato="reais" semTotal exportar={exportar} tipos={["horizontal", "tabela"]}
        series={[{ nome: "Preço da arroba", cor: CORES[0], v: [...compradores.map((x) => x.preco), geral] }]} />
    </>
  );
}
