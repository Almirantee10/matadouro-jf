import { Check, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import Link from "next/link";
import { CampoPeriodo, Filtros } from "@/components/Filtros";
import { Comparativo } from "@/components/Comparativo";
import { comAnos, periodo } from "@/lib/periodo";
import { Mais } from "@/components/Mais";
import { Confirmar } from "@/components/Formulario";
import { exigir } from "@/lib/auth";
import { listarAbates, listarClientes, listarTitulos } from "@/lib/dados";
import { data, hoje, numero, reais } from "@/lib/format";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { animais } from "@/lib/planilha";
import { excluirAbate, restaurarAbate } from "./actions";

const POR_PAGINA = 50;

export default async function Abates({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await exigir("abates");
  const fin = veFinanceiro(p);
  const s = await searchParams;
  // Links antigos só com datas continuam valendo como período personalizado.
  const base = periodo(!s.periodo && (s.de || s.ate) ? { ...s, periodo: "personalizado" } : s, hoje(), "tudo");
  const datas: Record<string, string> = base.preset === "tudo" || base.preset === "anos" ? {} : { de: base.de, ate: base.ate };
  const excluidos = s.excluidos === "1" && pode(p, "abates", "excluir");
  const [todos, clientes, titulos] = await Promise.all([listarAbates({ cliente: s.cliente, brinco: s.brinco, excluidos, ...datas }, fin), listarClientes(), fin ? listarTitulos(s.cliente) : []]);
  const per = comAnos(base, todos.map((a) => a.data), hoje());
  const lista = per.anos ? todos.filter((a) => per.anos!.includes(a.data.slice(0, 4))) : todos;
  const falta = new Map(titulos.map((t) => [t.id, Number(t.falta)]));
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  const pagina = Math.min(paginas, Math.max(1, Number(s.pagina) || 1));
  const qs = new URLSearchParams(Object.entries(s).filter(([k, v]) => v && k !== "pagina") as [string, string][]);
  const link = (n: number) => `/abates?${new URLSearchParams({ ...Object.fromEntries(qs), pagina: String(n) })}`;
  const kg = lista.reduce((t, a) => t + Number(a.peso_kg), 0);
  const valor = lista.reduce((t, a) => t + Number(a.abate_valores?.valor ?? 0), 0);

  return (
    <>
      <div className="topo">
        <h1>{excluidos ? "Abates excluídos" : "Abates"}</h1>
        <div className="acoes">
          {pode(p, "abates", "criar") && <Link className="botao" href="/abates/novo"><Plus size={17} />Lançar abate e venda</Link>}
        </div>
      </div>
      <Filtros>
        <CampoPeriodo preset={per.preset} de={s.de} ate={s.ate} comTudo anos={per.anos} disponiveis={per.disponiveis} />
        <label>Cliente<select name="cliente" defaultValue={s.cliente ?? ""}><option value="">Todos</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
        <label>Brinco<input name="brinco" defaultValue={s.brinco} /></label>
        {pode(p, "abates", "excluir") && <label className="linha"><input type="checkbox" name="excluidos" value="1" defaultChecked={excluidos} />Ver excluídos</label>}
      </Filtros>
      {per.anos && !excluidos && <Comparativo titulo="Animais abatidos: comparação entre anos" anos={per.anos} itens={lista} data={(a) => a.data} medida={animais} exportar={pode(p, "abates", "exportar")} />}
      <section className="cartao">
        <p className="nota">{lista.length} lançamentos · {numero(animais(lista), animais(lista) % 1 ? 1 : 0)} animais · {numero(kg, 1)} kg{fin && ` · ${reais(valor)}`}</p>
        <div className="rolagem">
          <table className="cartoes" data-pagina>
            <thead><tr><th>Data</th><th>Cliente</th><th>Brinco</th><th>Parte</th><th className="num">Peso (kg)</th><th className="num">Arrobas</th>{fin && <><th className="num">Valor</th><th>Pagamento</th></>}<th /></tr></thead>
            <tbody>
              {lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map((a) => (
                <tr key={a.id}>
                  <td data-rotulo="Data">{data(a.data)}</td><td className="titulo-cartao">{a.clientes?.nome}</td><td data-rotulo="Brinco">{a.brinco ?? "—"}</td><td data-rotulo="Parte">{a.parte === "banda" ? "Banda" : "Inteiro"}</td>
                  <td className="num" data-rotulo="Peso (kg)">{numero(Number(a.peso_kg), 1)}</td><td className="num" data-rotulo="Arrobas">{numero(Number(a.peso_kg) / 15, 2)}</td>
                  {fin && <><td className="num" data-rotulo="Valor">{reais(Number(a.abate_valores?.valor ?? 0))}</td>
                    <td data-rotulo="Pagamento">{!excluidos && <span className={!falta.get(a.id) ? "etiqueta" : falta.get(a.id)! < Number(a.abate_valores?.valor) ? "etiqueta parcial" : "etiqueta avencer"}>{!falta.get(a.id) ? "Recebido" : falta.get(a.id)! < Number(a.abate_valores?.valor) ? "Parcial" : "Em aberto"}</span>}</td></>}
                  <td className="acoes-cartao">{(pode(p, "abates", "editar") || pode(p, "abates", "excluir")) && <Mais>
                    {excluidos ? <Confirmar acao={restaurarAbate.bind(null, a.id)} texto={<><RotateCcw size={16} />Restaurar</>} pergunta="Restaurar este lançamento?" className="claro" /> : <>
                      {pode(p, "abates", "editar") && <Link href={`/abates/${a.id}`}><Pencil size={16} />Editar</Link>}
                      {fin && pode(p, "abates", "editar") && !!falta.get(a.id) && <Link href={`/abates/${a.id}#pagamento`}><Check size={16} />Registrar pagamento</Link>}
                      {pode(p, "abates", "excluir") && <Confirmar acao={excluirAbate.bind(null, a.id)} texto={<><Trash2 size={16} />Excluir</>} pergunta="Excluir este lançamento? Ele poderá ser restaurado." className="perigo" />}
                    </>}
                  </Mais>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <table hidden data-relatorio="Lançamentos">
          <thead><tr><th>Data</th><th>Cliente</th><th>Brinco</th><th>Parte</th><th>Peso (kg)</th><th>Arrobas</th>{fin && <><th>Valor</th><th>Pagamento</th></>}</tr></thead>
          <tbody>{lista.map((a) => <tr key={a.id}><td>{data(a.data)}</td><td>{a.clientes?.nome}</td><td>{a.brinco}</td><td>{a.parte === "banda" ? "Banda" : "Inteiro"}</td><td>{numero(Number(a.peso_kg), 1)}</td><td>{numero(Number(a.peso_kg) / 15, 2)}</td>
            {fin && <><td>{reais(Number(a.abate_valores?.valor ?? 0))}</td><td>{!falta.get(a.id) ? "Recebido" : falta.get(a.id)! < Number(a.abate_valores?.valor) ? "Parcial" : "Em aberto"}</td></>}</tr>)}</tbody>
        </table>
        {lista.length === 0 && <p className="nota">Nenhum lançamento encontrado.</p>}
        {paginas > 1 && <div className="acoes">
          {pagina > 1 && <Link className="botao claro pequeno" href={link(pagina - 1)}>Anterior</Link>}
          <span className="nota">Página {pagina} de {paginas}</span>
          {pagina < paginas && <Link className="botao claro pequeno" href={link(pagina + 1)}>Próxima</Link>}
        </div>}
      </section>
    </>
  );
}
