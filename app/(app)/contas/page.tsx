import { redirect } from "next/navigation";
import { Confirmar, Formulario } from "@/components/Formulario";
import { exigir } from "@/lib/auth";
import { listarContas } from "@/lib/dados";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { ativarConta, criarConta } from "./actions";

export default async function Contas() {
  const p = await exigir("financeiro");
  if (!veFinanceiro(p)) redirect("/");
  const contas = await listarContas();
  const cria = pode(p, "financeiro", "criar");

  return (
    <>
      <h1>Contas de recebimento</h1>
      {cria && <Formulario acao={criarConta} botao="Cadastrar conta" limpar>
        <label>Nome da conta<input name="nome" required maxLength={60} placeholder="Ex.: Banco do Brasil, Caixa da loja" /></label>
        <p className="nota">Na hora de receber, a conta é escolhida nesta lista, sem digitar.</p>
      </Formulario>}
      <section className="cartao">
        <table className="cartoes">
          <thead><tr><th>Conta</th><th>Situação</th><th /></tr></thead>
          <tbody>{contas.map((c) => (
            <tr key={c.id}>
              <td className="titulo-cartao">{c.nome}</td>
              <td data-rotulo="Situação"><span className={c.ativa ? "etiqueta" : "etiqueta pendente"}>{c.ativa ? "Ativa" : "Desativada"}</span></td>
              <td className="acoes-cartao">{cria && <Confirmar acao={ativarConta.bind(null, c.id, !c.ativa)} texto={c.ativa ? "Desativar" : "Ativar"} className="claro pequeno"
                pergunta={c.ativa ? `Desativar ${c.nome}? Ela deixa de aparecer nos novos recebimentos; o histórico não muda.` : `Ativar ${c.nome}?`} />}</td>
            </tr>
          ))}</tbody>
        </table>
        {!contas.length && <p className="nota">Nenhuma conta cadastrada.</p>}
      </section>
    </>
  );
}
