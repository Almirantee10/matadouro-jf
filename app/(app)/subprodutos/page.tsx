import { Cabecalho, Cartao } from "@/components/Cabecalho";
import { Grafico } from "@/components/Grafico";
import { listarVendas } from "@/lib/dados";
import { data, numero, reais } from "@/lib/format";
import { CORES } from "@/lib/graficos";
import { painel, type Busca } from "@/lib/painel";
import { dentro } from "@/lib/periodo";

const PRINCIPAIS = ["Buchada", "Carne de dentro", "Couro", "Sangria"];

export default async function Subprodutos({ searchParams }: { searchParams: Promise<Busca> }) {
  const { s, per, clientes, faixas, porFaixa, texto, exportar } = await painel(searchParams, "ano", true);
  const itens = (await listarVendas({ de: per.de, ate: per.ate, cliente: s.cliente })).filter((v) => dentro(v.data, per))
    .flatMap((v) => v.venda_itens.map((i) => ({ d: v.data, produto: i.produto, q: Number(i.quantidade), total: Number(i.total) })));
  const de = (p: string) => itens.filter((i) => i.produto === p);
  const soma = (l: typeof itens) => l.reduce((t, i) => t + i.total, 0);
  const quanto = (l: typeof itens) => l.reduce((t, i) => t + i.q, 0);
  const outros = itens.filter((i) => !PRINCIPAIS.includes(i.produto));
  const couros = de("Couro").sort((a, b) => a.d.localeCompare(b.d));
  const rotulos = faixas.map((f) => f.rotulo);
  const grafico = (titulo: string, nota: string, l: typeof itens, f: (l: typeof itens) => number, formato: "kg" | "reais" | "numero") =>
    <Grafico titulo={titulo} nota={nota} rotulos={rotulos} series={[{ nome: titulo, cor: CORES[0], v: porFaixa(l, (i) => i.d, f) }]} formato={formato} exportar={exportar} tipos={["barras", "tabela"]} />;

  return (
    <>
      <Cabecalho titulo="Subprodutos" resumo={`Receita além da carne, ${texto}`} per={per} clientes={clientes} cliente={s.cliente} />
      <div className="numeros cinco">
        <Cartao nome="Buchada" valor={reais(soma(de("Buchada")))} nota={`${numero(quanto(de("Buchada")))} kg`} />
        <Cartao nome="Carne de dentro" valor={reais(soma(de("Carne de dentro")))} nota={`${numero(quanto(de("Carne de dentro")))} kg`} />
        <Cartao nome="Porco, banha e outros" valor={reais(soma(outros))} nota="vendas no período" />
        <Cartao nome="Couros" valor={reais(soma(couros))} nota={`${numero(quanto(couros))} peças em ${couros.length} cargas`} />
        <Cartao nome="Sangria" valor={reais(soma(de("Sangria")))} nota="serviço no período" />
      </div>
      <div className="duas">
        {grafico("Buchada", "Quilos por mês", de("Buchada"), quanto, "kg")}
        {grafico("Carne de dentro", "Quilos por mês", de("Carne de dentro"), quanto, "kg")}
        {grafico("Porco, banha e outros", "Vendas por mês", outros, soma, "reais")}
        <section className="cartao">
          <h2>Couros</h2>
          <div className="rolagem"><table>
            <thead><tr><th>Carregamento</th><th className="num">Peças</th><th className="num">Preço</th><th className="num">Total</th></tr></thead>
            <tbody>{couros.map((i, n) => <tr key={n}><td>{data(i.d)}</td><td className="num">{numero(i.q)}</td><td className="num">{reais(i.total / i.q)}</td><td className="num">{reais(i.total)}</td></tr>)}
              <tr><td><b>Total</b></td><td className="num"><b>{numero(quanto(couros))}</b></td><td /><td className="num"><b>{reais(soma(couros))}</b></td></tr>
            </tbody>
          </table></div>
        </section>
      </div>
    </>
  );
}
