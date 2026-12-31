import Link from "next/link";
import type { Conta } from "@/lib/asaas";
import { data, reais } from "@/lib/format";

export function AvisoAssinatura({ conta, admin }: { conta: Conta; admin: boolean }) {
  const texto = {
    sem: "Comece os 7 dias grátis para lançar e alterar dados. Por enquanto o sistema está só para consulta.",
    teste: `Teste grátis até ${data(conta.ate ?? "")}. A primeira mensalidade é de ${reais(conta.valor)}.`,
    cancelada: `Assinatura cancelada. Você pode usar o sistema até ${data(conta.ate ?? "")}. Depois dessa data, fica só para consulta.`,
    atrasada: "A mensalidade venceu. Pague para não ficar só para consulta.",
    bloqueada: "Assinatura vencida: o sistema está só para consulta até o pagamento.",
  }[conta.situacao as "sem" | "teste" | "cancelada" | "atrasada" | "bloqueada"];
  return (
    <p className={`aviso-assinatura sem-impressao${conta.situacao === "teste" ? "" : " forte"}`} role="status">
      <span>{texto}</span>
      {admin ? <Link className="botao claro pequeno" href="/assinatura">Ver assinatura</Link> : <span>Avise o administrador.</span>}
    </p>
  );
}
