import { Suspense } from "react";
import { Aviso } from "@/components/Aviso";
import { Menu, type ItemMenu } from "@/components/Menu";
import { exigir } from "@/lib/auth";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { sair } from "../entrar/actions";

export default async function Casca({ children }: { children: React.ReactNode }) {
  const p = await exigir();
  const admin = p.nivel === "administrador";
  const item = (visivel: boolean, grupo: string, href: string, nome: string, icone: ItemMenu["icone"]) => (visivel ? [{ grupo, href, nome, icone }] : []);
  const itens: ItemMenu[] = [
    ...item(pode(p, "painel", "ver"), "Visão geral", "/", "Painel", "painel"),
    ...item(pode(p, "painel", "ver"), "Visão geral", "/graficos", "Gráficos", "graficos"),
    ...item(pode(p, "abates", "criar"), "Operacional", "/abates/novo", "Lançar abate", "lancar"),
    ...item(pode(p, "abates", "ver"), "Operacional", "/abates", "Abates", "abates"),
    ...item(pode(p, "abates", "ver") || (veFinanceiro(p) && pode(p, "vendas", "ver")), "Operacional", "/planilha", "Planilha", "planilha"),
    ...item(veFinanceiro(p) && pode(p, "vendas", "ver"), "Operacional", "/vendas", "Vendas", "vendas"),
    ...item(veFinanceiro(p) && pode(p, "financeiro", "ver"), "Financeiro", "/receber", "Contas a receber", "receber"),
    ...item(pode(p, "clientes", "ver"), "Cadastros", "/clientes", "Clientes", "clientes"),
    ...item(admin, "Gerenciamento", "/usuarios", "Usuários", "usuarios"),
    ...item(admin, "Gerenciamento", "/importar", "Importar planilha", "importar"),
    ...item(admin, "Gerenciamento", "/historico", "Histórico", "historico"),
  ];
  return (
    <div className="casca">
      <Suspense><Menu itens={itens} nome={p.nome} sair={sair} /><Aviso /></Suspense>
      <main>{children}</main>
    </div>
  );
}
