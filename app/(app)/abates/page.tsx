import Link from "next/link";
import { Confirmar } from "@/components/Formulario";
import { exigir } from "@/lib/auth";
import { listarAbates, listarClientes, listarTitulos } from "@/lib/dados";
import { data, numero, reais } from "@/lib/format";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { animais } from "@/lib/planilha";
import { excluirAbate, restaurarAbate } from "./actions";

const POR_PAGINA = 50;

export default async function Abates({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await exigir("abates");
  const fin = veFinanceiro(p);
  const s = await searchParams;
  const excluidos = s.excluidos === "1" && pode(p, "abates", "excluir");
  const [lista, clientes, titulos] = await Promise.all([listarAbates({ ...s, excluidos }, fin), listarClientes(), fin ? listarTitulos(s.cliente) : []]);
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
          {pode(p, "abates", "exportar") && <a className="botao claro" href={`/abates/exportar?${qs}`}>Exportar</a>}
          {pode(p, "abates", "criar") && <Link className="botao" href="/abates/novo">Lançar abate</Link>}
        </div>
      </div>
      <form className="cartao grade filtros">
        <label>De<input type="date" name="de" defaultValue={s.de} /></label>
        <label>Até<input type="date" name="ate" defaultValue={s.ate} /></label>
        <label>Cliente<select name="cliente" defaultValue={s.cliente ?? ""}><option value="">Todos</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
        <label>Brinco<input name="brinco" defaultValue={s.brinco} /></label>
        {pode(p, "abates", "excluir") && <label className="linha"><input type="checkbox" name="excluidos" value="1" defaultChecked={excluidos} />Ver excluídos</label>}
        <button>Filtrar</button>
      </form>
      <section className="cartao">
        <p className="nota">{lista.length} lançamentos · {numero(animais(lista), animais(lista) % 1 ? 1 : 0)} animais · {numero(kg, 1)} kg{fin && ` · ${reais(valor)}`}</p>
        <div className="rolagem">
          <table>
            <thead><tr><th>Data</th><th>Cliente</th><th>Brinco</th><th>Parte</th><th className="num">Peso (kg)</th><th className="num">Arrobas</th>{fin && <><th className="num">Valor</th><th>Pagamento</th></>}<th /></tr></thead>
            <tbody>
              {lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map((a) => (
                <tr key={a.id}>
                  <td>{data(a.data)}</td><td>{a.clientes?.nome}</td><td>{a.brinco ?? "—"}</td><td>{a.parte === "banda" ? "Banda" : "Inteiro"}</td>
                  <td className="num">{numero(Number(a.peso_kg), 1)}</td><td className="num">{numero(Number(a.peso_kg) / 15, 2)}</td>
                  {fin && <><td className="num">{reais(Number(a.abate_valores?.valor ?? 0))}</td>
                    <td>{!excluidos && <span className={falta.get(a.id) ? "etiqueta pendente" : "etiqueta"}>{!falta.get(a.id) ? "Recebido" : falta.get(a.id)! < Number(a.abate_valores?.valor) ? "Parcial" : "Em aberto"}</span>}</td></>}
                  <td><div className="acoes">
                    {excluidos ? <Confirmar acao={restaurarAbate.bind(null, a.id)} texto="Restaurar" pergunta="Restaurar este lançamento?" className="claro pequeno" /> : <>
                      {pode(p, "abates", "editar") && <Link className="botao claro pequeno" href={`/abates/${a.id}`}>Editar</Link>}
                      {pode(p, "abates", "excluir") && <Confirmar acao={excluirAbate.bind(null, a.id)} texto="Excluir" pergunta="Excluir este lançamento? Ele poderá ser restaurado." />}
                    </>}
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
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
