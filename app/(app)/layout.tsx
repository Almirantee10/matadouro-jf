import { Menu } from "@/components/Menu";
import { exigir } from "@/lib/auth";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { sair } from "../entrar/actions";

export default async function Casca({ children }: { children: React.ReactNode }) {
  const p = await exigir();
  const admin = p.nivel === "administrador";
  const itens = [
    pode(p, "painel", "ver") && { href: "/", nome: "Painel" },
    pode(p, "painel", "ver") && { href: "/graficos", nome: "Gráficos" },
    pode(p, "abates", "criar") && { href: "/abates/novo", nome: "Lançar abate" },
    pode(p, "abates", "ver") && { href: "/abates", nome: "Abates" },
    veFinanceiro(p) && pode(p, "vendas", "ver") && { href: "/vendas", nome: "Vendas" },
    veFinanceiro(p) && pode(p, "financeiro", "ver") && { href: "/receber", nome: "Contas a receber" },
    pode(p, "clientes", "ver") && { href: "/clientes", nome: "Clientes" },
    admin && { href: "/usuarios", nome: "Usuários" },
    admin && { href: "/importar", nome: "Importar planilha" },
    admin && { href: "/historico", nome: "Histórico" },
  ].filter((i) => !!i);
  return <div className="casca"><Menu itens={itens} nome={p.nome} sair={sair} /><main>{children}</main></div>;
}
