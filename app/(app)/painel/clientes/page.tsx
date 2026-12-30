import { Cabecalho } from "@/components/Cabecalho";
import { Comparativo } from "@/components/Comparativo";
import { GraficosCliente, type Visao } from "@/components/GraficosCliente";
import { numero, reais } from "@/lib/format";
import { kg, painel, preco, qtd, valorDe, type Busca } from "@/lib/painel";
import { animais } from "@/lib/planilha";

export default async function Clientes({ searchParams }: { searchParams: Promise<Busca> }) {
  const { fin, s, per, clientes, faixas, porFaixa, compradores, texto } = await painel(searchParams);
  const curto = faixas.length <= 13;
  const mil = (v: number) => (v ? numero(v / 1000, 1) : "–");
  return (
    <>
      <Cabecalho titulo="Clientes" resumo={`Volume, peso e preço de cada comprador, ${texto}`} per={per} clientes={clientes} cliente={s.cliente} />
      {per.anos && <Comparativo titulo={fin ? "Faturamento: comparação entre anos" : "Animais: comparação entre anos"} anos={per.anos} itens={compradores.flatMap((c) => c.l)} data={(a) => a.data} medida={fin ? valorDe : animais} formato={fin ? "reais" : "numero"} />}
      <div className="por-cliente">{compradores.map((c) => {
        const serie = (f: (l: typeof c.l) => number | null) => porFaixa(c.l, (a) => a.data, f as (l: typeof c.l) => number) as (number | null)[];
        const visoes: Visao[] = [
          { id: "animais", nome: "Animais", formato: "numero", v: serie(animais) },
          { id: "arrobas", nome: "Arrobas", formato: "arroba", v: serie((l) => Math.round(kg(l) / 15)) },
          { id: "quilos", nome: "Quilos", formato: "kg", v: serie(kg) },
          { id: "peso", nome: "Peso médio", formato: "kg", media: true, v: serie((l) => (l.length ? Math.round((kg(l) / animais(l)) * 10) / 10 : null)) },
          ...(fin ? [
            { id: "faturamento", nome: "Faturamento", formato: "reais" as const, v: serie(valorDe) },
            { id: "preco", nome: "Preço da @", formato: "reais" as const, media: true, v: serie(preco) },
          ] : []),
        ];
        return (
          <section className="cartao" key={c.id}>
            <h2><i style={{ background: c.cor }} />{c.nome}</h2>
            {fin && <p className="total">{reais(c.valor)}</p>}
            <dl>
              <dt>Animais</dt><dd>{qtd(c.animais)}</dd>
              <dt>Peso total</dt><dd>{numero(c.peso)} kg</dd>
              <dt>Peso médio</dt><dd>{c.animais ? `${numero(c.peso / c.animais, 1)} kg` : "—"}</dd>
              {fin && <><dt>Preço médio da @</dt><dd>{c.preco == null ? "—" : reais(c.preco)}</dd></>}
            </dl>
            {curto && <GraficosCliente cliente={c.id} cor={c.cor} rotulos={faixas.map((f) => f.rotulo)} visoes={visoes} />}
          </section>
        );
      })}{!compradores.length && <p className="nota">Sem dados para este filtro.</p>}</div>
      {fin && curto && <section className="cartao"><div className="rolagem"><table>
        <thead><tr><th>Faturamento, mil R$</th>{faixas.map((b) => <th className="num" key={b.rotulo}>{b.rotulo}</th>)}<th className="num">Total</th></tr></thead>
        <tbody>{compradores.map((c) => (
          <tr key={c.id}><td><i className="ponto-cor" style={{ background: c.cor }} />{c.nome}</td>{porFaixa(c.l, (a) => a.data, valorDe).map((v, i) => <td className="num" key={faixas[i].rotulo}>{mil(v)}</td>)}<td className="num"><b>{mil(c.valor)}</b></td></tr>
        ))}</tbody>
      </table></div></section>}
    </>
  );
}
