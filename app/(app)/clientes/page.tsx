import Link from "next/link";
import { Confirmar, Formulario } from "@/components/Formulario";
import { exigir } from "@/lib/auth";
import { listarClientes } from "@/lib/dados";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { excluirCliente, restaurarCliente, salvarCliente } from "./actions";

export default async function Clientes({ searchParams }: { searchParams: Promise<{ editar?: string; excluidos?: string }> }) {
  const p = await exigir("clientes");
  const s = await searchParams;
  const excluidos = s.excluidos === "1" && pode(p, "clientes", "excluir");
  const lista = await listarClientes(excluidos);
  const atual = pode(p, "clientes", "editar") ? lista.find((c) => c.id === s.editar) : undefined;
  return (
    <>
      <div className="topo"><h1>{excluidos ? "Clientes excluídos" : "Clientes"}</h1>
        {pode(p, "clientes", "excluir") && <Link href={excluidos ? "/clientes" : "/clientes?excluidos=1"}>{excluidos ? "Voltar aos clientes" : "Ver excluídos"}</Link>}
      </div>
      {!excluidos && (atual || pode(p, "clientes", "criar")) && (
        <Formulario key={atual?.id ?? "novo"} acao={salvarCliente.bind(null, atual?.id ?? null)} botao={atual ? "Salvar cliente" : "Cadastrar cliente"} limpar={!atual}>
          <h2>{atual ? `Editar ${atual.nome}` : "Novo cliente"}</h2>
          <div className="grade">
            <label>Nome<input name="nome" defaultValue={atual?.nome} required /></label>
            <label>Tipo<input name="tipo" placeholder="Açougue, mercado…" defaultValue={atual?.tipo ?? ""} /></label>
            <label>Telefone<input name="telefone" inputMode="tel" defaultValue={atual?.telefone ?? ""} /></label>
            <label>CPF ou CNPJ<input name="documento" defaultValue={atual?.documento ?? ""} /></label>
            <label>Prazo de pagamento (dias)<input name="prazo" type="number" min="0" defaultValue={atual?.prazo_dias ?? 0} /></label>
          </div>
          <label>Observação<input name="observacao" defaultValue={atual?.observacao ?? ""} /></label>
          <label className="linha"><input type="checkbox" name="inativo" defaultChecked={atual?.inativo} />Inativo (não vendemos mais; continua no histórico e nos relatórios)</label>
          {atual && <Link href="/clientes">Cancelar</Link>}
        </Formulario>
      )}
      <section className="cartao rolagem">
        <table>
          <thead><tr><th>Nome</th><th>Tipo</th><th>Telefone</th><th className="num">Prazo</th><th /></tr></thead>
          <tbody>{lista.map((c) => (
            <tr key={c.id}>
              <td>{veFinanceiro(p) && !excluidos ? <Link href={`/clientes/${c.id}`}>{c.nome}</Link> : c.nome}{c.inativo && <> <span className="etiqueta pendente">Inativo</span></>}</td><td>{c.tipo ?? "—"}</td><td>{c.telefone ?? "—"}</td><td className="num">{c.prazo_dias} dias</td>
              <td><div className="acoes">
                {excluidos ? <Confirmar acao={restaurarCliente.bind(null, c.id)} texto="Restaurar" pergunta={`Restaurar ${c.nome}?`} className="claro pequeno" /> : <>
                  {pode(p, "clientes", "editar") && <Link className="botao claro pequeno" href={`/clientes?editar=${c.id}`}>Editar</Link>}
                  {pode(p, "clientes", "excluir") && <Confirmar acao={excluirCliente.bind(null, c.id)} texto="Excluir" pergunta={`Excluir ${c.nome}? Os abates já lançados são mantidos.`} />}
                </>}
              </div></td>
            </tr>
          ))}</tbody>
        </table>
        {lista.length === 0 && <p className="nota">Nenhum cliente.</p>}
      </section>
    </>
  );
}
