import "server-only";
import { resumo } from "@/lib/contas";
import { listarClientes, listarRecebimentos, listarTitulos } from "@/lib/dados";
import { hoje } from "@/lib/format";

export async function clientesComCredito() {
  const [clientes, titulos, recebimentos] = await Promise.all([listarClientes(), listarTitulos(), listarRecebimentos()]);
  return clientes.map((c) => ({
    id: c.id, nome: c.nome, prazo_dias: c.prazo_dias, inativo: c.inativo,
    credito: resumo(titulos.filter((t) => t.cliente_id === c.id), recebimentos.filter((r) => r.cliente_id === c.id), hoje()).credito,
  }));
}
