import { Check, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import Link from "next/link";
import { CampoPeriodo, Filtros } from "@/components/Filtros";
import { Comparativo } from "@/components/Comparativo";
import { comAnos, periodo } from "@/lib/periodo";
import { Mais } from "@/components/Mais";
import { Confirmar } from "@/components/Formulario";
import { exigir } from "@/lib/auth";
import { listarAbates, listarClientes, listarTitulos, listarVendas } from "@/lib/dados";
import { data, hoje, numero, reais } from "@/lib/format";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { animais } from "@/lib/planilha";
import { excluirVenda, restaurarVenda } from "../vendas/actions";
import { excluirAbate, restaurarAbate } from "./actions";

const POR_PAGINA = 50;

type Linha = {
  tipo: "abate" | "venda"; id: string; data: string; cliente: string; item: string; parte: string | null;
  pesoKg: number | null; valor: number; recebido: boolean | null; falta: number;
  podeEditar: boolean; editHref: string; podeExcluir: boolean;
};

export default async function Abates({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await exigir("abates");
  const fin = veFinanceiro(p);
  const veVendas = fin && pode(p, "vendas", "ver");
  const s = await searchParams;
  // Links antigos só com datas continuam valendo como período personalizado.
  const base = periodo(!s.periodo && (s.de || s.ate) ? { ...s, periodo: "personalizado" } : s, hoje(), "tudo");
  const datas: Record<string, string> = base.preset === "tudo" || base.preset === "anos" ? {} : { de: base.de, ate: base.ate };
  const excluidos = s.excluidos === "1" && (pode(p, "abates", "excluir") || (fin && pode(p, "vendas", "excluir")));
  // Brinco é um dado só dos animais: com esse filtro preenchido, os subprodutos ficam de fora.
  const [todosAbates, clientes, vendas, titulos] = await Promise.all([
    listarAbates({ cliente: s.cliente, brinco: s.brinco, excluidos, ...datas }, fin),
    listarClientes(),
    (veVendas && !s.brinco) ? listarVendas({ cliente: s.cliente, excluidos, ...datas }) : Promise.resolve([]),
    fin ? listarTitulos(s.cliente) : Promise.resolve([]),
  ]);
  const per = comAnos(base, [...todosAbates.map((a) => a.data), ...vendas.map((v) => v.data)], hoje());
  const dentro = (d: string) => !per.anos || per.anos.includes(d.slice(0, 4));
  const abatesLista = todosAbates.filter((a) => dentro(a.data));
  const vendasLista = vendas.filter((v) => dentro(v.data));
  const falta = new Map(titulos.map((t) => [t.id, Number(t.falta)]));

  const linhas: Linha[] = [
    ...abatesLista.map((a): Linha => ({
      tipo: "abate", id: a.id, data: a.data, cliente: a.clientes?.nome ?? "—", item: a.brinco ?? "—", parte: a.parte === "banda" ? "Banda" : "Inteiro",
      pesoKg: Number(a.peso_kg), valor: Number(a.abate_valores?.valor ?? 0), recebido: excluidos ? null : !falta.get(a.id), falta: falta.get(a.id) ?? 0,
      podeEditar: pode(p, "abates", "editar"), editHref: `/abates/${a.id}`, podeExcluir: pode(p, "abates", "excluir"),
    })),
    ...vendasLista.map((v): Linha => ({
      tipo: "venda", id: v.id, data: v.data, cliente: v.clientes?.nome ?? "—", item: v.venda_itens.map((i) => i.produto).join(", "), parte: null,
      pesoKg: null, valor: v.venda_itens.reduce((t, i) => t + Number(i.total), 0), recebido: excluidos ? null : v.quitado, falta: 0,
      podeEditar: pode(p, "vendas", "editar"), editHref: `/vendas/${v.id}`, podeExcluir: pode(p, "vendas", "excluir"),
    })),
  ].sort((x, y) => y.data.localeCompare(x.data) || y.id.localeCompare(x.id));

  const paginas = Math.max(1, Math.ceil(linhas.length / POR_PAGINA));
  const pagina = Math.min(paginas, Math.max(1, Number(s.pagina) || 1));
  const qs = new URLSearchParams(Object.entries(s).filter(([k, v]) => v && k !== "pagina") as [string, string][]);
  const link = (n: number) => `/abates?${new URLSearchParams({ ...Object.fromEntries(qs), pagina: String(n) })}`;
  const kg = abatesLista.reduce((t, a) => t + Number(a.peso_kg), 0);
  const valor = linhas.reduce((t, l) => t + l.valor, 0);
  const pagamento = (l: Linha) => (l.tipo === "abate"
    ? { texto: !l.falta ? "Recebido" : l.falta < l.valor ? "Parcial" : "Em aberto", classe: !l.falta ? "etiqueta" : l.falta < l.valor ? "etiqueta parcial" : "etiqueta avencer" }
    : { texto: l.recebido ? "Recebido" : "Em aberto", classe: l.recebido ? "etiqueta" : "etiqueta avencer" });
  const linha = (l: Linha) => (
    <tr key={`${l.tipo}-${l.id}`}>
      <td data-rotulo="Data">{data(l.data)}</td><td className="titulo-cartao">{l.cliente}</td><td data-rotulo="Item">{l.item}</td><td data-rotulo="Parte">{l.parte ?? "—"}</td>
      <td className="num" data-rotulo="Peso (kg)">{l.pesoKg == null ? "—" : numero(l.pesoKg, 1)}</td><td className="num" data-rotulo="Arrobas">{l.pesoKg == null ? "—" : numero(l.pesoKg / 15, 2)}</td>
      {fin && <><td className="num" data-rotulo="Valor">{reais(l.valor)}</td>
        <td data-rotulo="Pagamento">{!excluidos && <span className={pagamento(l).classe}>{pagamento(l).texto}</span>}</td></>}
      <td className="acoes-cartao">{(l.podeEditar || l.podeExcluir) && <Mais>
        {excluidos ? <Confirmar acao={(l.tipo === "abate" ? restaurarAbate : restaurarVenda).bind(null, l.id)} texto={<><RotateCcw size={16} />Restaurar</>} pergunta="Restaurar este lançamento?" className="claro" /> : <>
          {l.podeEditar && <Link href={l.editHref}><Pencil size={16} />Editar</Link>}
          {fin && l.tipo === "abate" && l.podeEditar && !!l.falta && <Link href={`${l.editHref}#pagamento`}><Check size={16} />Registrar pagamento</Link>}
          {l.podeExcluir && <Confirmar acao={(l.tipo === "abate" ? excluirAbate : excluirVenda).bind(null, l.id)} texto={<><Trash2 size={16} />Excluir</>} pergunta="Excluir este lançamento? Ele poderá ser restaurado." className="perigo" />}
        </>}
      </Mais>}</td>
    </tr>
  );

  return (
    <>
      <div className="topo">
        <h1>{excluidos ? "Lançamentos excluídos" : "Lançamentos"}</h1>
        <div className="acoes">
          {pode(p, "abates", "criar") && <Link className="botao" href="/abates/novo"><Plus size={17} />Lançar abate e venda</Link>}
          {fin && pode(p, "vendas", "criar") && <Link className="botao claro" href="/vendas/nova"><Plus size={17} />Lançar subprodutos</Link>}
        </div>
      </div>
      <Filtros>
        <CampoPeriodo preset={per.preset} de={s.de} ate={s.ate} comTudo anos={per.anos} disponiveis={per.disponiveis} />
        <label>Cliente<select name="cliente" defaultValue={s.cliente ?? ""}><option value="">Todos</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
        <label>Brinco<input name="brinco" defaultValue={s.brinco} /></label>
        {(pode(p, "abates", "excluir") || (fin && pode(p, "vendas", "excluir"))) && <label className="linha"><input type="checkbox" name="excluidos" value="1" defaultChecked={excluidos} />Ver excluídos</label>}
      </Filtros>
      {s.brinco && <p className="nota">Com brinco preenchido, só aparecem animais; limpe o campo para ver os subprodutos junto.</p>}
      {per.anos && !excluidos && <Comparativo titulo="Animais abatidos: comparação entre anos" anos={per.anos} itens={abatesLista} data={(a) => a.data} medida={animais} exportar={pode(p, "abates", "exportar")} />}
      <section className="cartao">
        <p className="nota">{linhas.length} lançamentos · {numero(animais(abatesLista), animais(abatesLista) % 1 ? 1 : 0)} animais · {numero(kg, 1)} kg{fin && ` · ${reais(valor)}`}</p>
        <div className="rolagem">
          <table className="cartoes" data-pagina>
            <thead><tr><th>Data</th><th>Cliente</th><th>Item</th><th>Parte</th><th className="num">Peso (kg)</th><th className="num">Arrobas</th>{fin && <><th className="num">Valor</th><th>Pagamento</th></>}<th /></tr></thead>
            <tbody>{linhas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA).map(linha)}</tbody>
          </table>
        </div>
        <table hidden data-relatorio="Lançamentos">
          <thead><tr><th>Data</th><th>Cliente</th><th>Item</th><th>Parte</th><th>Peso (kg)</th><th>Arrobas</th>{fin && <><th>Valor</th><th>Pagamento</th></>}</tr></thead>
          <tbody>{linhas.map((l) => <tr key={`${l.tipo}-${l.id}`}><td>{data(l.data)}</td><td>{l.cliente}</td><td>{l.item}</td><td>{l.parte ?? "—"}</td><td>{l.pesoKg == null ? "—" : numero(l.pesoKg, 1)}</td><td>{l.pesoKg == null ? "—" : numero(l.pesoKg / 15, 2)}</td>
            {fin && <><td>{reais(l.valor)}</td><td>{pagamento(l).texto}</td></>}</tr>)}</tbody>
        </table>
        {linhas.length === 0 && <p className="nota">Nenhum lançamento encontrado.</p>}
        {paginas > 1 && <div className="acoes">
          {pagina > 1 && <Link className="botao claro pequeno" href={link(pagina - 1)}>Anterior</Link>}
          <span className="nota">Página {pagina} de {paginas}</span>
          {pagina < paginas && <Link className="botao claro pequeno" href={link(pagina + 1)}>Próxima</Link>}
        </div>}
      </section>
    </>
  );
}
