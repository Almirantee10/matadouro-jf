import { notFound } from "next/navigation";
import { Formulario } from "@/components/Formulario";
import { Moeda } from "@/components/Moeda";
import { exigir } from "@/lib/auth";
import { listarClientes, type Abate } from "@/lib/dados";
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
            <label>Preço do cliente<Moeda name="preco" defaultValue={br(v?.preco_cliente)} /></label>
            <label>Preço da @ Agro JF<Moeda name="precoAgro" defaultValue={br(v?.preco_agro)} /></label>
            <label>Conta de recebimento<input name="conta" defaultValue={v?.conta ?? ""} /></label>
            <label className="linha"><input type="checkbox" name="recebido" defaultChecked={v?.recebido} />Pago na hora (sem registrar recebimento)</label>
          </>}
        </div>
        <label>Observação<textarea name="observacao" rows={2} defaultValue={a.observacao ?? ""} /></label>
      </Formulario>
    </>
  );
}
