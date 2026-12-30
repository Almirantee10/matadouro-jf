import { redirect } from "next/navigation";
import { CampoPeriodo, Filtros } from "@/components/Filtros";
import { exigir } from "@/lib/auth";
import { contas, entradas } from "@/lib/contas";
import { listarContas, listarRecebimentos, listarTitulos, nomesClientes } from "@/lib/dados";
import { hoje } from "@/lib/format";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { dentro, periodo } from "@/lib/periodo";
import { servidor } from "@/lib/supabase";
import { Painel } from "./Painel";

export default async function Receber({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await exigir("financeiro");
  if (!veFinanceiro(p)) redirect("/");
  const s = await searchParams;
  const agora = hoje();
  const per = periodo(s, agora, "ano");
  const sb = await servidor();
  const [titulos, recebimentos, nomes, { data: clientes }, cadastradas] = await Promise.all([
    listarTitulos(s.cliente), listarRecebimentos(s.cliente), nomesClientes(), sb.from("clientes").select("id,telefone"), listarContas(),
  ]);
  const caixa = entradas(titulos, recebimentos);

  return (
    <>
      <h1>Contas a receber</h1>
      <Filtros>
        <CampoPeriodo preset={per.preset} de={s.de} ate={s.ate} comTudo />
        <label>Cliente<select name="cliente" defaultValue={s.cliente ?? ""}><option value="">Todos</option>{[...nomes].sort((a, b) => a[1].localeCompare(b[1])).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>
      </Filtros>
      <Painel
        key={s.aba ?? ""} abaInicial={s.aba} hoje={agora} nomes={Object.fromEntries(nomes)} contas={contas(titulos, agora)}
        base={titulos.filter((t) => dentro(t.data, per)).map((t) => ({ valor: Number(t.valor), pago: Number(t.pago), falta: Number(t.falta), vencimento: t.vencimento }))}
        caixa={caixa} recebidoNoPeriodo={caixa.filter((c) => dentro(c.data, per)).reduce((n, c) => n + c.valor, 0)}
        recebimentos={recebimentos.map((r) => ({ ...r, valor: Number(r.valor) }))}
        telefones={Object.fromEntries((clientes ?? []).map((c) => [c.id, String(c.telefone ?? "")]))}
        podeReceber={pode(p, "financeiro", "criar")} exportar={pode(p, "financeiro", "exportar")} contasCaixa={cadastradas.filter((c) => c.ativa).map((c) => c.nome)}
      />
    </>
  );
}
