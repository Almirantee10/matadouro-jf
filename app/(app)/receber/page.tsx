import { redirect } from "next/navigation";
import { CampoPeriodo, Filtros } from "@/components/Filtros";
import { exigir } from "@/lib/auth";
import { contas, entradas } from "@/lib/contas";
import { listarAbates, listarContas, listarRecebimentos, listarTitulos, listarVendas, nomesClientes } from "@/lib/dados";
import { detalhar } from "@/lib/extrato";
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
  const per = periodo(s, agora, "tudo");
  const sb = await servidor();
  const [titulos, recebimentos, nomes, { data: clientes }, cadastradas] = await Promise.all([
    listarTitulos(s.cliente), listarRecebimentos(s.cliente), nomesClientes(), sb.from("clientes").select("id,telefone"), listarContas(),
  ]);
  const caixa = entradas(titulos, recebimentos);
  const soAberto = s.saldo === "aberto";
  const doPeriodo = titulos.filter((t) => dentro(t.data, per));
  const lista = soAberto ? doPeriodo.filter((t) => Number(t.falta) > 0) : doPeriodo;
  // O detalhe animal por animal aparece quando há um cliente escolhido ou só o saldo a receber.
  const extratos = s.cliente || soAberto
    ? detalhar(lista, ...(await Promise.all([listarAbates({ cliente: s.cliente }, true), listarVendas({ cliente: s.cliente })])))
      .sort((a, b) => (nomes.get(a.cliente_id) ?? "").localeCompare(nomes.get(b.cliente_id) ?? ""))
    : [];
  // Saldo do cliente inteiro, sem o filtro de período: é o que um recebimento pode quitar.
  const saldos: Record<string, { falta: number; original: number }> = {};
  for (const c of contas(titulos, agora)) saldos[c.cliente_id] = { falta: c.falta, original: c.falta > 0 ? c.valor : 0 };
  const chave = `${s.cliente ?? ""}|${soAberto}`;

  return (
    <>
      <h1>Contas a receber</h1>
      <Filtros key={chave}>
        <CampoPeriodo preset={per.preset} de={s.de} ate={s.ate} comTudo />
        <label>Cliente<select name="cliente" defaultValue={s.cliente ?? ""}><option value="">Todos</option>{[...nomes].sort((a, b) => a[1].localeCompare(b[1])).map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>
        <label>Mostrar<select name="saldo" defaultValue={soAberto ? "aberto" : ""}><option value="">Todos os lançamentos</option><option value="aberto">Somente saldo a receber</option></select></label>
      </Filtros>
      <Painel
        key={`${s.aba ?? ""}|${chave}`} abaInicial={s.aba} extratos={extratos} umCliente={!!s.cliente} saldos={saldos} hoje={agora} nomes={Object.fromEntries(nomes)} contas={contas(lista, agora)}
        base={doPeriodo.map((t) => ({ valor: Number(t.valor), pago: Number(t.pago), falta: Number(t.falta), vencimento: t.vencimento }))}
        caixa={caixa} recebidoNoPeriodo={caixa.filter((c) => dentro(c.data, per)).reduce((n, c) => n + c.valor, 0)}
        recebimentos={recebimentos.map((r) => ({ ...r, valor: Number(r.valor) }))}
        telefones={Object.fromEntries((clientes ?? []).map((c) => [c.id, String(c.telefone ?? "")]))}
        podeReceber={pode(p, "financeiro", "criar")} exportar={pode(p, "financeiro", "exportar")} contasCaixa={cadastradas.filter((c) => c.ativa).map((c) => c.nome)}
      />
    </>
  );
}
