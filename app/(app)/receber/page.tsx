import Link from "next/link";
import { redirect } from "next/navigation";
import { exigir } from "@/lib/auth";
import { dias, emAberto, FAIXAS, faixa } from "@/lib/contas";
import { listarTitulos, nomesClientes } from "@/lib/dados";
import { data, hoje, reais } from "@/lib/format";
import { pode, veFinanceiro } from "@/lib/permissoes";

export default async function Receber({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const p = await exigir("financeiro");
  if (!veFinanceiro(p)) redirect("/");
  const { cliente } = await searchParams;
  const [titulos, nomes] = await Promise.all([listarTitulos(cliente), nomesClientes()]);
  const lista = emAberto(titulos);
  const agora = hoje();
  const total = (l: typeof lista) => l.reduce((n, g) => n + g.falta, 0);
  const prazo = (v: string) => { const d = dias(agora, v); return d < 0 ? `${-d} dias atrás` : d === 0 ? "hoje" : `em ${d} dias`; };

  return (
    <>
      <div className="topo"><h1>Contas a receber</h1>
        {pode(p, "financeiro", "exportar") && <a className="botao claro" href="/receber/exportar">Exportar</a>}
      </div>
      <div className="grade kpis">
        <div className="cartao"><span className="nota">Total a receber</span><span className="kpi">{reais(total(lista))}</span></div>
        {FAIXAS.map((f) => <div className="cartao" key={f}><span className="nota">{f}</span><span className="kpi">{reais(total(lista.filter((g) => faixa(g.vencimento, agora) === f)))}</span></div>)}
      </div>
      <form className="cartao grade filtros">
        <label>Cliente<select name="cliente" defaultValue={cliente ?? ""}><option value="">Todos</option>{[...nomes].sort((a, b) => a[1].localeCompare(b[1])).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>
        <button>Filtrar</button>
      </form>
      <section className="cartao rolagem">
        <table>
          <thead><tr><th>Cliente</th><th>Origem</th><th>Vencimento</th><th>Prazo</th><th className="num">Valor</th><th className="num">Recebido</th><th className="num">Falta</th><th /></tr></thead>
          <tbody>{lista.map((g) => (
            <tr key={g.cliente_id + g.origem}>
              <td>{nomes.get(g.cliente_id)}</td><td>{g.origem}</td><td>{data(g.vencimento)}</td>
              <td><span className={g.vencimento < agora ? "etiqueta pendente" : "etiqueta"}>{prazo(g.vencimento)}</span></td>
              <td className="num">{reais(g.valor)}</td><td className="num">{reais(g.pago)}</td><td className="num"><b>{reais(g.falta)}</b></td>
              <td><Link className="botao claro pequeno" href={`/clientes/${g.cliente_id}`}>Receber</Link></td>
            </tr>
          ))}</tbody>
        </table>
        {lista.length === 0 && <p className="nota">Nada em aberto.</p>}
      </section>
    </>
  );
}
