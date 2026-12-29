import { exigirAdmin } from "@/lib/auth";
import { Importador } from "./Importador";

export default async function Importar() {
  await exigirAdmin();
  return <><h1>Importar planilha</h1><p className="nota">Lê as abas de abate, buchada, carne de dentro, porco e banha, sangria e couros. Importar o mesmo arquivo de novo não duplica lançamentos.</p><Importador /></>;
}
