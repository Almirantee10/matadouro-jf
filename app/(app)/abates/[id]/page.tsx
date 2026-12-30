import Link from "next/link";
import { notFound } from "next/navigation";
import { Formulario } from "@/components/Formulario";
import { Moeda } from "@/components/Moeda";
import { exigir } from "@/lib/auth";
import { listarClientes, listarContas, listarTitulos, type Abate } from "@/lib/dados";
import { data as dataBr, hoje, reais } from "@/lib/format";
import { doLancamento } from "@/lib/lancamento";
import { veFinanceiro } from "@/lib/permissoes";
import { servidor } from "@/lib/supabase";
import { editarAbate } from "../actions";

export default async function Editar({ params }: { params: Promise<{ id: string }> }) {
  const p = await exigir("abates", "editar");
  const fin = veFinanceiro(p);
  const { id } = await params;
  const sb = await servidor();
  const [{ data }, clientes, contas] = await Promise.all([
    sb.from("abates").select(`*, abate_valores(*)`).eq("id", id).is("excluido_em", null).maybeSingle(), listarClientes(), fin ? listarContas() : [],
  ]);
  if (!data) notFound();
  const a = data as unknown as Abate;
  const v = a.abate_valores;
  // Situação do lançamento: considera também as baixas feitas em Contas a receber.
  // Vale para o lançamento inteiro (todos os animais lançados juntos).
  const grupo = fin ? await doLancamento(sb, a) : [];
  const titulos = fin ? (await listarTitulos(a.cliente_id)).filter((t) => grupo.includes(t.id)) : [];
  const titulo = titulos.find((t) => t.id === a.id);
  const total = (k: "valor" | "falta" | "pago") => Math.round(titulos.reduce((n, t) => n + Number(t[k]), 0) * 100) / 100;
  const falta = total("falta"), pago = total("pago");
  const todosRecebidos = titulos.length > 0 && titulos.every((t) => t.quitado);
  const pelasBaixas = titulos.length > 0 && !titulos.some((t) => t.quitado) && falta <= 0 && pago > 0;
  const parcial = !todosRecebidos && !titulos.some((t) => t.quitado) && pago > 0;
  const recebidoEm = titulos.find((t) => t.recebido_em)?.recebido_em;
  const br = (n: unknown) => (n == null ? "" : String(n).replace(".", ","));
  return (
    <>
      <h1>Editar abate</h1>
      <Formulario acao={editarAbate.bind(null, a.id)} botao="Salvar alterações">
        <div className="grade">
          <label>Data<input type="date" name="data" defaultValue={a.data} required /></label>
          <label>Cliente<select name="cliente" defaultValue={a.cliente_id}>{!clientes.some((c) => c.id === a.cliente_id) && <option value={a.cliente_id}>Cliente excluído</option>}{clientes.filter((c) => !c.inativo || c.id === a.cliente_id).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
          <label>Brinco<input name="brinco" defaultValue={a.brinco ?? ""} /></label>
          <label>Peso (kg)<input name="peso" inputMode="decimal" defaultValue={br(a.peso_kg)} required /></label>
          <label>Parte<select name="parte" defaultValue={a.parte}><option value="inteiro">Inteiro</option><option value="banda">Banda</option></select></label>
          <label>Sexo<select name="sexo" defaultValue={a.sexo ?? ""}><option value="">—</option><option value="F">Fêmea</option><option value="M">Macho</option></select></label>
          {fin && <>
            <label>Cobrar por<select name="unidade" defaultValue={v?.unidade ?? "arroba"}><option value="arroba">Arroba</option><option value="quilo">Quilo</option><option value="animal">Animal</option></select></label>
            <label>Preço (R$)<Moeda name="preco" defaultValue={br(v?.preco_cliente ?? v?.preco_agro)} /></label>
          </>}
        </div>
        {fin && <fieldset id="pagamento">
          <legend>Pagamento do lançamento</legend>
          <p className="nota">{grupo.length === 1 ? "1 animal neste lançamento." : `${grupo.length} animais lançados juntos: o pagamento vale para todos.`}</p>
          <dl className="resumo-baixa">
            <div><dt>Valor</dt><dd>{reais(total("valor"))}</dd></div>
            <div><dt>Situação</dt><dd>{falta <= 0 ? "Recebido" : pago > 0 ? `Parcial: falta ${reais(falta)}` : "Em aberto"}</dd></div>
            {recebidoEm && <div><dt>Recebido em</dt><dd>{dataBr(recebidoEm)}</dd></div>}
          </dl>
          <div className="grade">
            <label>Data para recebimento<input type="date" name="vencimento" defaultValue={titulo?.vencimento ?? a.vencimento ?? ""} /></label>
            {!pelasBaixas && <label>Data que foi recebido<input type="date" name="recebido_em" defaultValue={v?.recebido_em ?? recebidoEm ?? (todosRecebidos ? "" : hoje())} /></label>}
            <label>Conta de recebimento<select name="conta" defaultValue={v?.conta ?? ""}><option value="">—</option>{[...new Set([...contas.filter((c) => c.ativa).map((c) => c.nome), ...(v?.conta ? [v.conta] : [])])].map((c) => <option key={c}>{c}</option>)}</select></label>
          </div>
          {pelasBaixas
            ? <p className="nota">Este lançamento já foi quitado por um recebimento registrado em Contas a receber.</p>
            : parcial ? <p className="nota">Já há {reais(pago)} recebido deste lançamento. Registre o restante em <Link href={`/clientes/${a.cliente_id}`}>Histórico do cliente</Link>, para não contar duas vezes.</p>
            : <label className="linha registrar"><input type="checkbox" name="recebido" defaultChecked={todosRecebidos} />Registrar pagamento (marcar como recebido)</label>}
          <input type="hidden" name="recebido_antes" value={todosRecebidos ? "1" : ""} />
          <input type="hidden" name="vencimento_antes" value={titulo?.vencimento ?? a.vencimento ?? ""} />
          <input type="hidden" name="conta_antes" value={v?.conta ?? ""} />
        </fieldset>}
        <label>Observação<textarea name="observacao" rows={2} defaultValue={a.observacao ?? ""} /></label>
      </Formulario>
    </>
  );
}
