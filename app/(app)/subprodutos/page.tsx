import Link from "next/link";
import { Cabecalho, Cartao } from "@/components/Cabecalho";
import { Comparativo } from "@/components/Comparativo";
import { Expansivel } from "@/components/Expansivel";
import { Grafico } from "@/components/Grafico";
import { listarVendas } from "@/lib/dados";
import { data, numero, reais } from "@/lib/format";
import { CORES } from "@/lib/graficos";
import { painel, type Busca } from "@/lib/painel";
import { dentro } from "@/lib/periodo";

const PRINCIPAIS = ["Buchada", "Carne de dentro", "Couro", "Sangria"];
const POR_PAGINA = 10;

export default async function Subprodutos({ searchParams }: { searchParams: Promise<Busca> }) {
  const { s, per, clientes, faixas, porFaixa, texto, exportar } = await painel(searchParams, "ano", true);
  const vendas = (await listarVendas({ de: per.de, ate: per.ate, cliente: s.cliente })).filter((v) => dentro(v.data, per));
  const itens = vendas.flatMap((v) => v.venda_itens.map((i) => ({ d: v.data, produto: i.produto, q: Number(i.quantidade), total: Number(i.total) })));
  const vendasOrdenadas = [...vendas].sort((a, b) => b.data.localeCompare(a.data));
  const paginasUlt = Math.max(1, Math.ceil(vendasOrdenadas.length / POR_PAGINA));
  const pagUlt = Math.min(paginasUlt, Math.max(1, Number(s.ultimasPag) || 1));
  const ultimas = vendasOrdenadas.slice((pagUlt - 1) * POR_PAGINA, pagUlt * POR_PAGINA);
  const linkUlt = (n: number) => `?${new URLSearchParams({ ...Object.fromEntries(Object.entries(s).filter(([, v]) => v) as [string, string][]), ultimasPag: String(n) })}`;
  const de = (p: string) => itens.filter((i) => i.produto === p);
  const soma = (l: typeof itens) => l.reduce((t, i) => t + i.total, 0);
  const quanto = (l: typeof itens) => l.reduce((t, i) => t + i.q, 0);
  const outros = itens.filter((i) => !PRINCIPAIS.includes(i.produto));
  const couros = de("Couro").sort((a, b) => a.d.localeCompare(b.d));
  const rotulos = faixas.map((f) => f.rotulo);
  const grafico = (titulo: string, nota: string, l: typeof itens, f: (l: typeof itens) => number, formato: "kg" | "reais" | "numero") =>
    <Grafico titulo={titulo} nota={nota} rotulos={rotulos} series={[{ nome: titulo, cor: CORES[0], v: porFaixa(l, (i) => i.d, f) }]} formato={formato} exportar={exportar} tipos={["barras", "tabela"]} />;
  const tabela = (titulo: string, l: typeof itens, comProduto = false) => {
    const ord = [...l].sort((a, b) => a.d.localeCompare(b.d));
    return (
      <Expansivel titulo={titulo}>
        <div className="rolagem"><table>
          <thead><tr><th>{comProduto ? "Data" : "Carregamento"}</th>{comProduto && <th>Produto</th>}<th className="num">Quantidade</th><th className="num">Preço</th><th className="num">Total</th></tr></thead>
          <tbody>
            {ord.map((i, n) => <tr key={n}><td>{data(i.d)}</td>{comProduto && <td>{i.produto}</td>}<td className="num">{numero(i.q)}</td><td className="num">{reais(i.q ? i.total / i.q : 0)}</td><td className="num">{reais(i.total)}</td></tr>)}
            <tr><td><b>Total</b></td>{comProduto && <td />}<td className="num"><b>{numero(quanto(ord))}</b></td><td /><td className="num"><b>{reais(soma(ord))}</b></td></tr>
          </tbody>
        </table></div>
        {!ord.length && <p className="nota">Nenhum lançamento no período.</p>}
      </Expansivel>
    );
  };

  const partes = [["Buchada", soma(de("Buchada"))], ["Carne de dentro", soma(de("Carne de dentro"))], ["Porco, banha e outros", soma(outros)], ["Couros", soma(couros)], ["Sangria", soma(de("Sangria"))]] as const;

  return (
    <>
      <Cabecalho titulo="Subprodutos" resumo={`Receita além da carne, ${texto}`} per={per} clientes={clientes} cliente={s.cliente} />
      <div className="numeros um"><Cartao nome="Total dos subprodutos" valor={reais(soma(itens))} nota="soma de tudo no período" /></div>
      <div className="numeros cinco">
        <Cartao nome="Buchada" valor={reais(soma(de("Buchada")))} nota={`${numero(quanto(de("Buchada")))} kg`} />
        <Cartao nome="Carne de dentro" valor={reais(soma(de("Carne de dentro")))} nota={`${numero(quanto(de("Carne de dentro")))} kg`} />
        <Cartao nome="Porco, banha e outros" valor={reais(soma(outros))} nota="vendas no período" />
        <Cartao nome="Couros" valor={reais(soma(couros))} nota={`${numero(quanto(couros))} peças em ${couros.length} cargas`} />
        <Cartao nome="Sangria" valor={reais(soma(de("Sangria")))} nota="serviço no período" />
      </div>
      {per.anos && <Comparativo titulo="Subprodutos: comparação entre anos" anos={per.anos} itens={itens} data={(i) => i.d} medida={soma} formato="reais" exportar={exportar} />}
      <div className="duas">
        {grafico("Buchada", "Quilos por mês", de("Buchada"), quanto, "kg")}
        {grafico("Carne de dentro", "Quilos por mês", de("Carne de dentro"), quanto, "kg")}
        {grafico("Porco, banha e outros", "Vendas por mês", outros, soma, "reais")}
        <Expansivel titulo="Últimos lançamentos">
          <div className="rolagem"><table>
            <thead><tr><th>Data</th><th>Cliente</th><th>Itens</th><th className="num">Total</th></tr></thead>
            <tbody>{ultimas.map((v) => (
              <tr key={v.id}>
                <td>{data(v.data)}</td><td>{v.clientes?.nome}</td>
                <td>{v.venda_itens.map((i) => i.produto).join(", ")}</td>
                <td className="num">{reais(v.venda_itens.reduce((t, i) => t + Number(i.total), 0))}</td>
              </tr>
            ))}</tbody>
          </table></div>
          {!ultimas.length && <p className="nota">Nenhum lançamento no período.</p>}
          {paginasUlt > 1 && <div className="acoes">
            {pagUlt > 1 && <Link className="botao claro pequeno" href={linkUlt(pagUlt - 1)}>Anterior</Link>}
            <span className="nota">Página {pagUlt} de {paginasUlt}</span>
            {pagUlt < paginasUlt && <Link className="botao claro pequeno" href={linkUlt(pagUlt + 1)}>Próxima</Link>}
          </div>}
        </Expansivel>
        {tabela("Buchada", de("Buchada"))}
        {tabela("Carne de dentro", de("Carne de dentro"))}
        {tabela("Sangria", de("Sangria"))}
        {tabela("Couros", couros)}
        {tabela("Porco, banha e outros", outros, true)}
      </div>
      <Grafico titulo="Participação no total" nota={`Quanto cada um representa de ${reais(soma(itens))}`} rotulos={partes.map((x) => x[0])} cores={partes.map((_, i) => CORES[i])}
        series={[{ nome: "Vendas", cor: CORES[0], v: partes.map((x) => x[1]) }]} formato="reais" exportar={exportar} tipos={["pizza", "rosca", "horizontal", "tabela"]} />
    </>
  );
}
