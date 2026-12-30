import { History } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { exigir } from "@/lib/auth";
import { resumoCliente } from "@/lib/contas";
import { listarClientes, listarTitulos } from "@/lib/dados";
import { hoje, reais } from "@/lib/format";
import { pode, veFinanceiro } from "@/lib/permissoes";

export default async function Extratos() {
  const p = await exigir();
  if (!veFinanceiro(p) || !pode(p, "financeiro", "ver")) redirect("/");
  const [clientes, titulos] = await Promise.all([listarClientes(), listarTitulos()]);
  const agora = hoje();
  const lista = clientes.map((c) => ({ ...c, ...resumoCliente(titulos.filter((t) => t.cliente_id === c.id), agora) })).sort((a, b) => a.nome.localeCompare(b.nome));

  return (
    <>
      <h1>Histórico do cliente</h1>
      <section className="cartao">
        <p className="nota">Escolha o cliente para ver compras, pagamentos e saldo, imprimir em PDF ou baixar em Excel.</p>
        <div className="rolagem">
          <table className="cartoes">
            <thead><tr><th>Cliente</th><th className="num">Falta receber</th><th className="num">Vencido</th><th /></tr></thead>
            <tbody>{lista.map((c) => (
              <tr key={c.id}>
                <td className="titulo-cartao">{c.nome}{c.inativo && <span className="nota"> · inativo</span>}</td>
                <td className="num" data-rotulo="Falta receber">{reais(c.falta)}</td>
                <td className="num" data-rotulo="Vencido">{reais(c.vencido)}</td>
                <td className="acoes-cartao"><Link className="botao claro pequeno" href={`/clientes/${c.id}`}><History size={15} />Ver histórico</Link></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>
    </>
  );
}
