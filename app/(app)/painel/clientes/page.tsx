import { Cabecalho } from "@/components/Cabecalho";
import { numero, reais } from "@/lib/format";
import { painel, qtd, valorDe, type Busca } from "@/lib/painel";
import { animais } from "@/lib/planilha";

export default async function Clientes({ searchParams }: { searchParams: Promise<Busca> }) {
  const { fin, s, per, clientes, faixas, porFaixa, compradores, texto } = await painel(searchParams);
  const curto = faixas.length <= 13;
  const mil = (v: number) => (v ? numero(v / 1000, 1) : "–");
  return (
    <>
      <Cabecalho titulo="Clientes" resumo={`Volume, peso e preço de cada comprador, ${texto}`} per={per} clientes={clientes} cliente={s.cliente} />
      <div className="por-cliente">{compradores.map((c) => {
        const porMes = porFaixa(c.l, (a) => a.data, animais);
        const teto = Math.max(1, ...porMes);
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
            {curto && <><p className="nota">Animais por mês</p><div className="meses" role="img" aria-label={faixas.map((b, i) => `${b.rotulo} ${qtd(porMes[i])}`).join(", ")}>
              {faixas.map((b, i) => <span key={b.rotulo}><b>{porMes[i] ? qtd(porMes[i]) : ""}</b><i style={{ height: `${(porMes[i] / teto) * 68}%`, background: c.cor }} /><small>{b.rotulo.slice(0, 1)}</small></span>)}
            </div></>}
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
