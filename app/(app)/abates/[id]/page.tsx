import { notFound } from "next/navigation";
import { Formulario } from "@/components/Formulario";
import { Moeda } from "@/components/Moeda";
import { exigir } from "@/lib/auth";
import { listarClientes, listarTitulos, type Abate } from "@/lib/dados";
import { data as dataBr, hoje, reais } from "@/lib/format";
import { veFinanceiro } from "@/lib/permissoes";
import { servidor } from "@/lib/supabase";
import { editarAbate } from "../actions";

export default async function Editar({ params }: { params: Promise<{ id: string }> }) {
  const p = await exigir("abates", "editar");
  const fin = veFinanceiro(p);
  const { id } = await params;
  const sb = await servidor();
  const [{ data }, clientes] = await Promise.all([
    sb.from("abates").select(`*, abate_valores(*)`).eq("id", id).is("excluido_em", null).maybeSingle(), listarClientes(),
  ]);
  if (!data) notFound();
  const a = data as unknown as Abate;
  const v = a.abate_valores;
  // Situação do lançamento: considera também as baixas feitas em Contas a receber.
  const titulo = fin ? (await listarTitulos(a.cliente_id)).find((t) => t.id === a.id) : undefined;
  const falta = Number(titulo?.falta ?? 0), pago = Number(titulo?.pago ?? 0);
  const pelasBaixas = !!titulo && !v?.recebido && falta <= 0 && pago > 0;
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
          <legend>Pagamento</legend>
          <dl className="resumo-baixa">
            <div><dt>Valor</dt><dd>{reais(Number(v?.valor ?? 0))}</dd></div>
            <div><dt>Situação</dt><dd>{falta <= 0 ? "Recebido" : pago > 0 ? `Parcial: falta ${reais(falta)}` : "Em aberto"}</dd></div>
            {v?.recebido && v.recebido_em && <div><dt>Recebido em</dt><dd>{dataBr(v.recebido_em)}</dd></div>}
          </dl>
          <div className="grade">
            <label>Data para recebimento<input type="date" name="vencimento" defaultValue={titulo?.vencimento ?? a.vencimento ?? ""} /></label>
            {!pelasBaixas && <label>Data que foi recebido<input type="date" name="recebido_em" defaultValue={v?.recebido_em ?? (v?.recebido ? "" : hoje())} /></label>}
            <label>Conta de recebimento<input name="conta" defaultValue={v?.conta ?? ""} /></label>
          </div>
          {pelasBaixas
            ? <p className="nota">Este lançamento já foi quitado por um recebimento registrado em Contas a receber.</p>
            : <label className="linha registrar"><input type="checkbox" name="recebido" defaultChecked={v?.recebido} />Registrar pagamento (marcar como recebido)</label>}
        </fieldset>}
        <label>Observação<textarea name="observacao" rows={2} defaultValue={a.observacao ?? ""} /></label>
      </Formulario>
    </>
  );
}
