import { Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import Link from "next/link";
import { CampoPeriodo, Filtros } from "@/components/Filtros";
import { Comparativo } from "@/components/Comparativo";
import { comAnos, periodo } from "@/lib/periodo";
import { Mais } from "@/components/Mais";
import { redirect } from "next/navigation";
import { Confirmar } from "@/components/Formulario";
import { exigir } from "@/lib/auth";
import { listarClientes, listarVendas } from "@/lib/dados";
import { data, hoje, numero, reais } from "@/lib/format";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { excluirVenda, restaurarVenda } from "./actions";

const POR_PAGINA = 50;

export default async function Vendas({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await exigir("vendas");
  if (!veFinanceiro(p)) redirect("/");
  const s = await searchParams;
  // Links antigos só com datas continuam valendo como período personalizado.
  const base = periodo(!s.periodo && (s.de || s.ate) ? { ...s, periodo: "personalizado" } : s, hoje(), "tudo");
  const datas: Record<string, string> = base.preset === "tudo" || base.preset === "anos" ? {} : { de: base.de, ate: base.ate };
  const excluidos = s.excluidos === "1" && pode(p, "vendas", "excluir");
  const [todas, clientes] = await Promise.all([listarVendas({ cliente: s.cliente, excluidos, ...datas }), listarClientes()]);
  const per = comAnos(base, todas.map((v) => v.data), hoje());
  const lista = todas.filter((v) => (!s.produto || v.venda_itens.some((i) => i.produto === s.produto)) && (!per.anos || per.anos.includes(v.data.slice(0, 4))));
  const produtos = [...new Set(todas.flatMap((v) => v.venda_itens.map((i) => i.produto)))].sort();
  const total = (v: (typeof lista)[number]) => v.venda_itens.reduce((n, i) => n + Number(i.total), 0);
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  const pagina = Math.min(paginas, Math.max(1, Number(s.pagina) || 1));
  const link = (n: number) => `/vendas?${new URLSearchParams({ ...(Object.fromEntries(Object.entries(s).filter(([, v]) => v)) as Record<string, string>), pagina: String(n) })}`;

  return (
    <>
      <div className="topo"><h1>{excluidos ? "Vendas excluídas" : "Vendas e serviços"}</h1>
        {pode(p, "vendas", "criar") && <Link className="botao" href={pode(p, "abates", "criar") ? "/abates/novo" : "/vendas/nova"}><Plus size={17} />Nova venda</Link>}
      </div>
      <Filtros>
        <CampoPeriodo preset={per.preset} de={s.de} ate={s.ate} comTudo anos={per.anos} disponiveis={per.disponiveis} />
        <label>Cliente<select name="cliente" defaultValue={s.cliente ?? ""}><option value="">Todos</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
        <label>Item<select name="produto" defaultValue={s.produto ?? ""}><option value="">Todos</option>{produtos.map((x) => <option key={x}>{x}</option>)}</select></label>
        {pode(p, "vendas", "excluir") && <label className="linha"><input type="checkbox" name="excluidos" value="1" defaultChecked={excluidos} />Ver excluídas</label>}
      </Filtros>
      {per.anos && !excluidos && <Comparativo titulo="Vendas: comparação entre anos" anos={per.anos} itens={lista} data={(v) => v.data} medida={(l) => l.reduce((n, v) => n + total(v), 0)} formato="reais" />}
      <section className="cartao">
        <p className="nota">{lista.length} vendas · {reais(lista.reduce((n, v) => n + total(v), 0))}</p>
        <div className="rolagem">
          <table className="cartoes" data-pagina>
            <thead><tr><th>Data</th><th>Cliente</th><th>Itens</th><th className="num">Total</th><th>Vencimento</th><th /></tr></thead>
            <tbody>{lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map((v) => (
              <tr key={v.id}>
                <td data-rotulo="Data">{data(v.data)}</td><td className="titulo-cartao">{v.clientes?.nome}</td>
                <td data-rotulo="Itens">{v.venda_itens.map((i) => `${i.produto} ${numero(Number(i.quantidade), Number(i.quantidade) % 1 ? 1 : 0)} ${i.unidade}`).join(", ")}</td>
                <td className="num" data-rotulo="Total">{reais(total(v))}</td><td data-rotulo="Vencimento">{data(v.vencimento)}</td>
                <td className="acoes-cartao">{(pode(p, "vendas", "editar") || pode(p, "vendas", "excluir")) && <Mais>
                  {excluidos ? <Confirmar acao={restaurarVenda.bind(null, v.id)} texto={<><RotateCcw size={16} />Restaurar</>} pergunta="Restaurar esta venda?" className="claro" /> : <>
                    {pode(p, "vendas", "editar") && <Link href={`/vendas/${v.id}`}><Pencil size={16} />Editar</Link>}
                    {pode(p, "vendas", "excluir") && <Confirmar acao={excluirVenda.bind(null, v.id)} texto={<><Trash2 size={16} />Excluir</>} pergunta="Excluir esta venda? Ela poderá ser restaurada." className="perigo" />}
                  </>}
                </Mais>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        {lista.length === 0 && <p className="nota">Nenhuma venda encontrada.</p>}
        <table hidden data-relatorio="Vendas">
          <thead><tr><th>Data</th><th>Cliente</th><th>Itens</th><th>Total</th><th>Vencimento</th></tr></thead>
          <tbody>{lista.map((v) => <tr key={v.id}><td>{data(v.data)}</td><td>{v.clientes?.nome}</td><td>{v.venda_itens.map((i) => `${i.produto} ${numero(Number(i.quantidade), Number(i.quantidade) % 1 ? 1 : 0)} ${i.unidade}`).join(", ")}</td><td>{reais(total(v))}</td><td>{data(v.vencimento)}</td></tr>)}</tbody>
        </table>
        {paginas > 1 && <div className="acoes">
          {pagina > 1 && <Link className="botao claro pequeno" href={link(pagina - 1)}>Anterior</Link>}
          <span className="nota">Página {pagina} de {paginas}</span>
          {pagina < paginas && <Link className="botao claro pequeno" href={link(pagina + 1)}>Próxima</Link>}
        </div>}
      </section>
    </>
  );
}
