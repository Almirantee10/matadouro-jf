import { notFound, redirect } from "next/navigation";
import { BaixarExcel } from "@/components/BaixarExcel";
import { Confirmar } from "@/components/Formulario";
import { FormRecebimento } from "@/components/Receber";
import { Imprimir } from "@/components/Imprimir";
import { exigir } from "@/lib/auth";
import { extrato, resumo } from "@/lib/contas";
import { listarAbates, listarContas, listarRecebimentos, listarTitulos, listarVendas } from "@/lib/dados";
import { data, hoje, numero, reais } from "@/lib/format";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { animais } from "@/lib/planilha";
import { servidor } from "@/lib/supabase";
import { excluirAnexo, excluirRecebimento } from "./actions";
import { Anexar } from "./Anexar";
import { Extrato, type LinhaExtrato } from "./Extrato";

export default async function Ficha({ params }: { params: Promise<{ id: string }> }) {
  const p = await exigir();
  if (!veFinanceiro(p) || !(pode(p, "clientes", "ver") || pode(p, "financeiro", "ver"))) redirect("/");
  const { id } = await params;
  const sb = await servidor();
  const { data: cliente } = await sb.from("clientes").select("*").eq("id", id).maybeSingle();
  if (!cliente) notFound();
  const ano = hoje().slice(0, 4);
  const [titulos, recebimentos, todos, vendas, contas, { data: anexos }] = await Promise.all([
    listarTitulos(id), listarRecebimentos(id), listarAbates({ cliente: id }, true), listarVendas({ cliente: id }), listarContas(),
    sb.from("anexos").select("*").eq("cliente_id", id).is("excluido_em", null).order("criado_em", { ascending: false }),
  ]);
  const links = anexos?.length ? (await sb.storage.from("comprovantes").createSignedUrls(anexos.map((a) => a.caminho), 3600)).data : [];
  const r = resumo(titulos, recebimentos, hoje());
  const movimentos = extrato(titulos, recebimentos).reverse();
  const faturado = titulos.filter((t) => t.data.startsWith(ano)).reduce((n, t) => n + Number(t.valor), 0);
  const abate = new Map(todos.map((a) => [a.id, a]));
  const venda = new Map(vendas.map((v) => [v.id, v]));
  const linhas: LinhaExtrato[] = movimentos.map((m, i) => ({
    chave: `${m.data}|${m.texto}|${i}`, data: m.data, texto: m.texto, debito: m.debito, credito: m.credito, saldo: m.saldo,
    falta: Math.round(m.titulos.reduce((n, t) => n + Number(t.falta), 0) * 100) / 100,
    detalhes: m.titulos.flatMap((t) => {
      const a = abate.get(t.id), v = venda.get(t.id);
      if (a) return [{
        id: t.id, nome: `${a.parte === "banda" ? "Banda" : "Animal"}${a.brinco ? ` ${a.brinco}` : ""}`, peso: Number(a.peso_kg),
        preco: Number(a.abate_valores?.preco_cliente ?? a.abate_valores?.preco_agro ?? 0), valor: Number(t.valor), falta: Number(t.falta),
        href: pode(p, "abates", "editar") ? `/abates/${t.id}` : undefined,
      }];
      const itens = v?.venda_itens.map((x) => `${x.produto} (${numero(Number(x.quantidade), Number(x.quantidade) % 1 ? 2 : 0)} ${x.unidade})`).join(", ");
      return [{ id: t.id, nome: itens ?? t.descricao, valor: Number(t.valor), falta: Number(t.falta), href: pode(p, "vendas", "editar") ? `/vendas/${t.id}` : undefined }];
    }),
  }));
  const abates = todos.filter((a) => a.data >= `${ano}-01-01`);
  const kg = abates.reduce((n, a) => n + Number(a.peso_kg), 0);
  const contasAtivas = contas.filter((c) => c.ativa).map((c) => c.nome);
  const fone = String(cliente.telefone ?? "").replace(/\D/g, "");
  const cobranca = `Olá! Segue o resumo da sua conta no Matadouro JF: em aberto ${reais(r.falta)}${r.vencido ? `, sendo ${reais(r.vencido)} vencido` : ""}.`;

  return (
    <>
      <div className="topo">
        <h1>{cliente.nome}</h1>
        <div className="acoes sem-impressao">
          {fone.length >= 10 && r.falta > 0 && <a className="botao claro" target="_blank" rel="noreferrer" href={`https://wa.me/${fone.startsWith("55") ? fone : "55" + fone}?text=${encodeURIComponent(cobranca)}`}>Cobrar no WhatsApp</a>}
          <BaixarExcel arquivo={`historico-${cliente.nome.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-")}`} titulo={`Histórico: ${cliente.nome}`}
            nota={`Falta receber ${reais(r.falta)} · vencido ${reais(r.vencido)}`} colunas={["Data", "Movimento", "Compra", "Pagamento", "Saldo a receber"]}
            formatos={["data", "texto", "reais", "reais", "reais"]} linhas={movimentos.map((m) => [m.data, m.texto, m.debito || null, m.credito || null, m.saldo])} />
          <Imprimir />
        </div>
      </div>
      <div className="grade kpis">
        {[["Falta receber", reais(r.falta)], ["Vencido", reais(r.vencido)], ["Crédito disponível", reais(r.credito)], [`Faturado em ${ano}`, reais(faturado)],
          [`Animais em ${ano}`, numero(animais(abates), animais(abates) % 1 ? 1 : 0)], ["Peso médio", animais(abates) ? `${numero(kg / animais(abates), 1)} kg` : "—"]]
          .map(([n, v]) => <div className="cartao" key={n}><span className="nota">{n}</span><span className="kpi">{v}</span></div>)}
      </div>

      {pode(p, "financeiro", "criar") && (
        <div className="sem-impressao">
          <section className="cartao">
            <h2>Registrar recebimento ou adiantamento</h2>
            <FormRecebimento cliente={id} nome={cliente.nome} original={titulos.reduce((n, t) => n + (t.falta > 0 ? Number(t.valor) : 0), 0)} saldo={r.falta} hoje={hoje()} contas={contasAtivas} />
          </section>
        </div>
      )}

      <section className="cartao sem-impressao">
        <h2>Comprovantes</h2>
        {(pode(p, "financeiro", "criar") || pode(p, "vendas", "criar")) && <Anexar cliente={id} />}
        {anexos?.map((a) => (
          <div className="acoes" key={a.id}>
            <a href={links?.find((l) => l.path === a.caminho)?.signedUrl || undefined} target="_blank" rel="noreferrer">{a.nome}</a>
            <span className="nota">{data(a.criado_em)}</span>
            {pode(p, "financeiro", "excluir") && <Confirmar acao={excluirAnexo.bind(null, a.id)} texto="Excluir" pergunta={`Excluir ${a.nome}?`} />}
          </div>
        ))}
        {!anexos?.length && <p className="nota">Nenhum comprovante.</p>}
      </section>

      {recebimentos.length > 0 && (
        <section className="cartao rolagem sem-impressao">
          <h2>Recebimentos</h2>
          <table>
            <thead><tr><th>Data</th><th>Tipo</th><th>Forma</th><th>Conta</th><th>Observação</th><th className="num">Valor</th><th /></tr></thead>
            <tbody>{recebimentos.map((x) => (
              <tr key={x.id}>
                <td>{data(x.data)}</td><td>{x.tipo === "adiantamento" ? "Adiantamento" : "Recebimento"}</td><td>{x.forma ?? "—"}</td><td>{x.conta ?? "—"}</td><td>{x.observacao ?? "—"}</td>
                <td className="num">{reais(Number(x.valor))}{Number(x.desconto) > 0 && <span className="nota"> · desc. {reais(Number(x.desconto))}</span>}{Number(x.juros_multa) > 0 && <span className="nota"> · juros {reais(Number(x.juros_multa))}</span>}</td>
                <td>{pode(p, "financeiro", "excluir") && <Confirmar acao={excluirRecebimento.bind(null, x.id)} texto="Excluir" pergunta="Excluir este recebimento? O saldo será recalculado." />}</td>
              </tr>
            ))}</tbody>
          </table>
        </section>
      )}

      <section className="cartao rolagem">
        <h2>Extrato</h2>
        <Extrato linhas={linhas} baixa={pode(p, "financeiro", "criar") ? { cliente: id, nome: cliente.nome, saldo: r.falta, hoje: hoje(), contas: contasAtivas } : undefined} />
        {!movimentos.length && <p className="nota">Sem movimentos.</p>}
      </section>
    </>
  );
}
