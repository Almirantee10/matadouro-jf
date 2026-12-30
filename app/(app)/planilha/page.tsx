import Link from "next/link";
import { redirect } from "next/navigation";
import { Filtros } from "@/components/Filtros";
import { exigir } from "@/lib/auth";
import { listarAbates, listarClientes, listarVendas, nomesClientes } from "@/lib/dados";
import { hoje, MESES, numero, reais } from "@/lib/format";
import { paginaInicial, pode, veFinanceiro } from "@/lib/permissoes";
import { animais } from "@/lib/planilha";
import { editarCelulaAbate, editarCelulaVenda } from "./actions";
import { Celula } from "./Celula";

const br = (n: unknown) => (n == null ? "" : String(Number(n)).replace(".", ","));

export default async function Planilha({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await exigir();
  const fin = veFinanceiro(p);
  const veAbates = pode(p, "abates", "ver"), veVendas = fin && pode(p, "vendas", "ver");
  if (!veAbates && !veVendas) redirect(paginaInicial(p));
  const s = await searchParams;
  const aba = veVendas && (s.aba === "vendas" || !veAbates) ? "vendas" : "abates";
  const mes = /^\d{4}-(0[1-9]|1[0-2])$/.test(s.mes ?? "") ? s.mes! : hoje().slice(0, 7);
  const ano = Number(mes.slice(0, 4)), m = Number(mes.slice(5));
  const faixa = { de: `${mes}-01`, ate: `${mes}-${new Date(Date.UTC(ano, m, 0)).getUTCDate()}`, cliente: s.cliente };
  const [clientes, nomes, abates, vendas] = await Promise.all([
    listarClientes(), nomesClientes(),
    aba === "abates" ? listarAbates(faixa, fin) : [], aba === "vendas" ? listarVendas(faixa) : [],
  ]);
  // Como na planilha: do começo do mês para o fim.
  abates.reverse(); vendas.reverse();
  const podeEditar = pode(p, aba, "editar");
  const opcoes = (atual: string) => [...clientes.map((c) => ({ v: c.id, n: c.nome })), ...(clientes.some((c) => c.id === atual) ? [] : [{ v: atual, n: nomes.get(atual) ?? "Cliente excluído" }])];
  const soAgro = new Set(clientes.filter((c) => c.usa_preco_agro).map((c) => c.id));
  const url = (o: Record<string, string>) => `/planilha?${new URLSearchParams({ aba, mes, ...(s.cliente && { cliente: s.cliente }), ...o })}`;
  const itens = vendas.flatMap((v) => v.venda_itens.map((i) => ({ v, i })));

  return (
    <>
      <div className="topo"><h1>Planilha</h1><span className="nota">{podeEditar ? "Toque no campo para editar; salva ao sair dele." : "Somente leitura."}</span></div>
      <Filtros>
        <input type="hidden" name="aba" value={aba} />
        <input type="hidden" name="mes" value={mes} />
        <label>Cliente<select name="cliente" defaultValue={s.cliente ?? ""}><option value="">Todos</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
      </Filtros>
      <div className="folhas">
        {veAbates && <Link href={url({ aba: "abates" })} aria-current={aba === "abates" ? "page" : undefined}>Abates</Link>}
        {veVendas && <Link href={url({ aba: "vendas" })} aria-current={aba === "vendas" ? "page" : undefined}>Bucho, couro e outros</Link>}
      </div>
      <div className="folhas meses">
        {MESES.map((nome, i) => { const v = `${ano}-${String(i + 1).padStart(2, "0")}`; return <Link key={v} prefetch={false} href={url({ mes: v })} aria-current={v === mes ? "page" : undefined}>{nome}</Link>; })}
      </div>

      {aba === "abates" ? <>
        <p className="nota"><b>{numero(animais(abates), animais(abates) % 1 ? 1 : 0)}</b> animais · <b>{numero(abates.reduce((t, a) => t + Number(a.peso_kg), 0), 1)}</b> kg{fin && <> · <b>{reais(abates.reduce((t, a) => t + Number(a.abate_valores?.valor ?? 0), 0))}</b></>}</p>
        <div className="grade-planilha">
          <table>
            <thead><tr><th>Data</th><th>Cliente</th><th>Brinco</th><th>Kg</th><th>Parte</th><th>Sexo</th>{fin && <><th>@ Agro JF</th><th>Preço terceiro</th><th className="num">Valor total</th><th>Recebido</th><th>Conta</th></>}<th>Observação</th></tr></thead>
            <tbody>{abates.map((a) => {
              const v = a.abate_valores;
              const c = (campo: string, valor: string, rotulo: string, extra: Partial<Parameters<typeof Celula>[0]> = {}) =>
                <Celula acao={editarCelulaAbate.bind(null, a.id, campo)} valor={valor} rotulo={rotulo} travado={!podeEditar} {...extra} />;
              return (
                <tr key={a.id}>
                  <td className="c-data">{c("data", a.data, "Data", { tipo: "data" })}</td>
                  <td className="c-nome">{c("cliente_id", a.cliente_id, "Cliente", { tipo: "lista", opcoes: opcoes(a.cliente_id) })}</td>
                  <td>{c("brinco", a.brinco ?? "", "Brinco")}</td>
                  <td>{c("peso_kg", br(a.peso_kg), "Peso em kg", { tipo: "numero" })}</td>
                  <td>{c("parte", a.parte, "Parte", { tipo: "lista", opcoes: [{ v: "inteiro", n: "Inteiro" }, { v: "banda", n: "Banda" }] })}</td>
                  <td>{c("sexo", a.sexo ?? "", "Sexo", { tipo: "lista", opcoes: [{ v: "", n: "—" }, { v: "F", n: "Fêmea" }, { v: "M", n: "Macho" }] })}</td>
                  {fin && <>
                    <td>{c("preco_agro", br(v?.preco_agro), "Preço da arroba Agro JF", { tipo: "numero" })}</td>
                    <td>{c("preco_cliente", br(v?.preco_cliente), "Preço de terceiro", { tipo: "numero", travado: !podeEditar || soAgro.has(a.cliente_id) })}</td>
                    <td className="num">{reais(Number(v?.valor ?? 0))}</td>
                    <td className="c-marca">{c("recebido", v?.recebido ? "sim" : "nao", "Recebido", { tipo: "marca" })}</td>
                    <td>{c("conta", v?.conta ?? "", "Conta de recebimento")}</td>
                  </>}
                  <td className="c-obs">{c("observacao", a.observacao ?? "", "Observação")}</td>
                </tr>
              );
            })}</tbody>
          </table>
          {!abates.length && <p className="nota vazio">Nenhum abate neste mês.</p>}
        </div>
      </> : <>
        <p className="nota"><b>{itens.length}</b> itens · <b>{reais(itens.reduce((t, x) => t + Number(x.i.total), 0))}</b> · <Link href="/vendas">Excluir ou restaurar vendas</Link></p>
        <div className="grade-planilha">
          <table>
            <thead><tr><th>Data</th><th>Cliente</th><th>Item</th><th>Quantidade</th><th>Unidade</th><th>Preço</th><th className="num">Total</th><th>Vencimento</th><th>Recebido</th><th>Observação</th></tr></thead>
            <tbody>{itens.map(({ v, i }) => {
              const c = (campo: string, valor: string, rotulo: string, extra: Partial<Parameters<typeof Celula>[0]> = {}) =>
                <Celula acao={editarCelulaVenda.bind(null, v.id, i.id, campo)} valor={valor} rotulo={rotulo} travado={!podeEditar} {...extra} />;
              return (
                <tr key={i.id}>
                  <td className="c-data">{c("data", v.data, "Data", { tipo: "data" })}</td>
                  <td className="c-nome">{c("cliente_id", v.cliente_id, "Cliente", { tipo: "lista", opcoes: opcoes(v.cliente_id) })}</td>
                  <td className="c-nome">{c("produto", i.produto, "Item")}</td>
                  <td>{c("quantidade", br(i.quantidade), "Quantidade", { tipo: "numero" })}</td>
                  <td>{c("unidade", i.unidade, "Unidade")}</td>
                  <td>{c("preco", br(i.preco), "Preço", { tipo: "numero" })}</td>
                  <td className="num">{reais(Number(i.total))}</td>
                  <td className="c-data">{c("vencimento", v.vencimento, "Vencimento", { tipo: "data" })}</td>
                  <td className="c-marca">{c("quitado", v.quitado ? "sim" : "nao", "Recebido", { tipo: "marca" })}</td>
                  <td className="c-obs">{c("observacao", v.observacao ?? "", "Observação")}</td>
                </tr>
              );
            })}</tbody>
          </table>
          {!itens.length && <p className="nota vazio">Nenhuma venda neste mês.</p>}
        </div>
      </>}
    </>
  );
}
