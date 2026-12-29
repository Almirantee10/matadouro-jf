import Link from "next/link";
import { redirect } from "next/navigation";
import { Confirmar } from "@/components/Formulario";
import { exigir } from "@/lib/auth";
import { listarClientes, listarVendas } from "@/lib/dados";
import { data, numero, reais } from "@/lib/format";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { excluirVenda, restaurarVenda } from "./actions";

const POR_PAGINA = 50;

export default async function Vendas({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await exigir("vendas");
  if (!veFinanceiro(p)) redirect("/");
  const s = await searchParams;
  const excluidos = s.excluidos === "1" && pode(p, "vendas", "excluir");
  const [todas, clientes] = await Promise.all([listarVendas({ ...s, excluidos }), listarClientes()]);
  const lista = s.produto ? todas.filter((v) => v.venda_itens.some((i) => i.produto === s.produto)) : todas;
  const produtos = [...new Set(todas.flatMap((v) => v.venda_itens.map((i) => i.produto)))].sort();
  const total = (v: (typeof lista)[number]) => v.venda_itens.reduce((n, i) => n + Number(i.total), 0);
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  const pagina = Math.min(paginas, Math.max(1, Number(s.pagina) || 1));
  const link = (n: number) => `/vendas?${new URLSearchParams({ ...(Object.fromEntries(Object.entries(s).filter(([, v]) => v)) as Record<string, string>), pagina: String(n) })}`;

  return (
    <>
      <div className="topo"><h1>{excluidos ? "Vendas excluídas" : "Vendas e serviços"}</h1>
        {pode(p, "vendas", "criar") && <Link className="botao" href="/vendas/nova">Nova venda</Link>}
      </div>
      <form className="cartao grade filtros">
        <label>De<input type="date" name="de" defaultValue={s.de} /></label>
        <label>Até<input type="date" name="ate" defaultValue={s.ate} /></label>
        <label>Cliente<select name="cliente" defaultValue={s.cliente ?? ""}><option value="">Todos</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
        <label>Item<select name="produto" defaultValue={s.produto ?? ""}><option value="">Todos</option>{produtos.map((x) => <option key={x}>{x}</option>)}</select></label>
        {pode(p, "vendas", "excluir") && <label className="linha"><input type="checkbox" name="excluidos" value="1" defaultChecked={excluidos} />Ver excluídas</label>}
        <button>Filtrar</button>
      </form>
      <section className="cartao">
        <p className="nota">{lista.length} vendas · {reais(lista.reduce((n, v) => n + total(v), 0))}</p>
        <div className="rolagem">
          <table>
            <thead><tr><th>Data</th><th>Cliente</th><th>Itens</th><th className="num">Total</th><th>Vencimento</th><th /></tr></thead>
            <tbody>{lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map((v) => (
              <tr key={v.id}>
                <td>{data(v.data)}</td><td>{v.clientes?.nome}</td>
                <td>{v.venda_itens.map((i) => `${i.produto} ${numero(Number(i.quantidade), Number(i.quantidade) % 1 ? 1 : 0)} ${i.unidade}`).join(", ")}</td>
                <td className="num">{reais(total(v))}</td><td>{data(v.vencimento)}</td>
                <td><div className="acoes">
                  {excluidos ? <Confirmar acao={restaurarVenda.bind(null, v.id)} texto="Restaurar" pergunta="Restaurar esta venda?" className="claro pequeno" /> : <>
                    {pode(p, "vendas", "editar") && <Link className="botao claro pequeno" href={`/vendas/${v.id}`}>Editar</Link>}
                    {pode(p, "vendas", "excluir") && <Confirmar acao={excluirVenda.bind(null, v.id)} texto="Excluir" pergunta="Excluir esta venda? Ela poderá ser restaurada." />}
                  </>}
                </div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        {lista.length === 0 && <p className="nota">Nenhuma venda encontrada.</p>}
        {paginas > 1 && <div className="acoes">
          {pagina > 1 && <Link className="botao claro pequeno" href={link(pagina - 1)}>Anterior</Link>}
          <span className="nota">Página {pagina} de {paginas}</span>
          {pagina < paginas && <Link className="botao claro pequeno" href={link(pagina + 1)}>Próxima</Link>}
        </div>}
      </section>
    </>
  );
}
