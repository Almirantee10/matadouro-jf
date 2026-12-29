import { exigirAdmin } from "@/lib/auth";
import { servidor } from "@/lib/supabase";

const TABELAS: Record<string, string> = { abates: "Abate", abate_valores: "Valores do abate", clientes: "Cliente", vendas: "Venda", venda_itens: "Item de venda", recebimentos: "Recebimento", anexos: "Comprovante", profiles: "Usuário" };
type Reg = Record<string, unknown> | null;

function resumo(antes: Reg, depois: Reg) {
  if (!antes) return String(depois?.nome ?? (depois?.peso_kg ? `${depois.peso_kg} kg em ${depois.data}` : ""));
  if (!antes.excluido_em && depois?.excluido_em) return "Excluído";
  if (antes.excluido_em && !depois?.excluido_em) return "Restaurado";
  return Object.keys(depois ?? {}).filter((k) => JSON.stringify(antes[k]) !== JSON.stringify(depois![k]))
    .map((k) => `${k}: ${JSON.stringify(antes[k])} → ${JSON.stringify(depois![k])}`).join(" · ");
}

export default async function Historico() {
  await exigirAdmin();
  const sb = await servidor();
  const [{ data: regs }, { data: pessoas }] = await Promise.all([
    sb.from("historico").select("*").order("id", { ascending: false }).limit(200), sb.from("profiles").select("id,nome"),
  ]);
  const nomes = new Map(pessoas?.map((p) => [p.id, p.nome]));
  return (
    <>
      <h1>Histórico</h1><p className="nota">Últimas 200 alterações. Lançamentos excluídos podem ser restaurados na tela Abates.</p>
      <section className="cartao rolagem">
        <table>
          <thead><tr><th>Quando</th><th>Quem</th><th>O quê</th><th>Ação</th><th>Detalhe</th></tr></thead>
          <tbody>{regs?.map((r) => (
            <tr key={r.id}>
              <td>{new Date(r.em).toLocaleString("pt-BR", { timeZone: "America/Araguaina", dateStyle: "short", timeStyle: "short" })}</td>
              <td>{nomes.get(r.usuario_id) ?? "Sistema"}</td><td>{TABELAS[r.tabela] ?? r.tabela}</td>
              <td>{r.acao === "insert" ? "Criou" : r.acao === "update" ? "Alterou" : "Apagou"}</td>
              <td style={{ whiteSpace: "normal" }}>{resumo(r.antes, r.depois)}</td>
            </tr>
          ))}</tbody>
        </table>
      </section>
    </>
  );
}
