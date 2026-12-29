import { Eye, Pencil, RotateCcw, Trash2 } from "lucide-react";
import Link from "next/link";
import { Mais } from "@/components/Mais";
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
          <label className="linha"><input type="checkbox" name="usa_preco_agro" defaultChecked={atual?.usa_preco_agro} />Casa de carne da Agro JF (o preço digitado conta como Agro JF)</label>
          <label className="linha"><input type="checkbox" name="inativo" defaultChecked={atual?.inativo} />Inativo (não vendemos mais; continua no histórico e nos relatórios)</label>
          {atual && <Link href="/clientes">Cancelar</Link>}
        </Formulario>
      )}
      <section className="cartao rolagem">
        <table className="cartoes">
          <thead><tr><th>Nome</th><th>Tipo</th><th>Telefone</th><th className="num">Prazo</th><th /></tr></thead>
          <tbody>{lista.map((c) => (
            <tr key={c.id}>
              <td className="titulo-cartao">{veFinanceiro(p) && !excluidos ? <Link href={`/clientes/${c.id}`}>{c.nome}</Link> : c.nome}{c.inativo && <> <span className="etiqueta inativo">Inativo</span></>}</td><td data-rotulo="Tipo">{c.tipo ?? "—"}</td><td data-rotulo="Telefone">{c.telefone ?? "—"}</td><td className="num" data-rotulo="Prazo">{c.prazo_dias} dias</td>
              <td className="acoes-cartao"><Mais>
                {excluidos ? <Confirmar acao={restaurarCliente.bind(null, c.id)} texto={<><RotateCcw size={16} />Restaurar</>} pergunta={`Restaurar ${c.nome}?`} className="claro" /> : <>
                  {veFinanceiro(p) && <Link href={`/clientes/${c.id}`}><Eye size={16} />Visualizar e histórico</Link>}
                  {pode(p, "clientes", "editar") && <Link href={`/clientes?editar=${c.id}`}><Pencil size={16} />Editar</Link>}
                  {pode(p, "clientes", "excluir") && <Confirmar acao={excluirCliente.bind(null, c.id)} texto={<><Trash2 size={16} />Excluir</>} pergunta={`Excluir ${c.nome}? Os abates já lançados são mantidos.`} className="perigo" />}
                </>}
              </Mais></td>
            </tr>
          ))}</tbody>
        </table>
        {lista.length === 0 && <p className="nota">Nenhum cliente.</p>}
      </section>
    </>
  );
}
