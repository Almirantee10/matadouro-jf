import { Suspense } from "react";
import { Aviso } from "@/components/Aviso";
import { Relatorio } from "@/components/Relatorio";
import { Menu, type ItemMenu } from "@/components/Menu";
import { exigir } from "@/lib/auth";
import { assinatura } from "@/lib/asaas";
import { AvisoAssinatura } from "@/components/AvisoAssinatura";
import { data, hoje } from "@/lib/format";
import { servidor } from "@/lib/supabase";
import { pode, veFinanceiro } from "@/lib/permissoes";
import { sair } from "../entrar/actions";

export default async function Casca({ children }: { children: React.ReactNode }) {
  const p = await exigir();
  const admin = p.nivel === "administrador";
  const item = (visivel: boolean, grupo: string, href: string, nome: string, icone: ItemMenu["icone"]) => (visivel ? [{ grupo, href, nome, icone }] : []);
  const itens: ItemMenu[] = [
    ...item(pode(p, "painel", "ver"), "Painéis", "/", "Visão geral", "painel"),
    ...item(pode(p, "painel", "ver") && veFinanceiro(p), "Painéis", "/preco", "Preço da arroba", "preco"),
    ...item(pode(p, "painel", "ver"), "Painéis", "/painel/abates", "Abates", "abates"),
    ...item(pode(p, "painel", "ver"), "Painéis", "/painel/clientes", "Clientes", "clientes"),
    ...item(pode(p, "painel", "ver") && veFinanceiro(p) && pode(p, "financeiro", "ver"), "Painéis", "/acertos", "Acertos", "acertos"),
    ...item(pode(p, "painel", "ver") && veFinanceiro(p), "Painéis", "/subprodutos", "Subprodutos", "subprodutos"),
    ...item(pode(p, "painel", "ver"), "Painéis", "/graficos", "Montar gráfico", "graficos"),
    ...item(pode(p, "abates", "criar"), "Operacional", "/abates/novo", "Lançar abate e venda", "lancar"),
    ...item(veFinanceiro(p) && pode(p, "vendas", "criar"), "Operacional", "/vendas/nova", "Lançar subprodutos", "lancarsub"),
    ...item(veFinanceiro(p) && pode(p, "vendas", "ver"), "Operacional", "/vendas", "Lançamentos de subprodutos", "lancamentossub"),
    ...item(pode(p, "abates", "ver"), "Operacional", "/abates", "Lançamentos", "lancamentos"),
    ...item(pode(p, "abates", "ver") || (veFinanceiro(p) && pode(p, "vendas", "ver")), "Operacional", "/planilha", "Planilha", "planilha"),
    ...item(veFinanceiro(p) && pode(p, "financeiro", "ver"), "Financeiro", "/receber", "Contas a receber", "receber"),
    ...item(veFinanceiro(p) && pode(p, "financeiro", "ver"), "Financeiro", "/extrato", "Histórico do cliente", "extrato"),
    ...item(pode(p, "clientes", "ver"), "Cadastros", "/clientes", "Cadastro de clientes", "cadastro"),
    ...item(veFinanceiro(p) && pode(p, "financeiro", "ver"), "Cadastros", "/contas", "Contas de recebimento", "contas"),
    ...item(veFinanceiro(p) && pode(p, "financeiro", "ver"), "Cadastros", "/produtos", "Cadastro de produtos", "produtos"),
    ...item(admin, "Gerenciamento", "/usuarios", "Usuários", "usuarios"),
    ...item(admin, "Gerenciamento", "/importar", "Importar planilha", "importar"),
    ...item(admin, "Gerenciamento", "/historico", "Histórico", "historico"),
    { area: "acougue", grupo: "", href: "/acougue", nome: "Em breve", icone: "embreve" },
    { area: "fazenda", grupo: "", href: "/fazenda", nome: "Em breve", icone: "embreve" },
    // A assinatura vale para a plataforma inteira: fica fora das áreas.
    ...(admin ? [{ area: "geral" as const, grupo: "", href: "/assinatura", nome: "Assinatura", icone: "assinatura" as const }] : []),
  ];
  const conta = await assinatura();
  const sb = await servidor();
  const { data: ultimo } = await sb.from("abates").select("data").is("excluido_em", null).order("data", { ascending: false }).limit(1);
  return (
    <div className="casca">
      <a className="pular" href="#conteudo">Ir para o conteúdo</a>
      <Suspense><Menu itens={itens} nome={p.nome} ate={ultimo?.[0] ? data(ultimo[0].data) : undefined} sair={sair} /><Aviso /></Suspense>
      <main id="conteudo">
        <header className="timbre">
          <img src="/logo-impressao.png" alt="Grupo JF" width={200} height={152} />
          <div><b>Grupo JF</b><span>Emitido em {data(hoje())}</span></div>
        </header>
        {conta && conta.situacao !== "ativa" && <AvisoAssinatura conta={conta} admin={admin} />}
        <Relatorio modulos={(["painel", "abates", "vendas", "financeiro", "clientes"] as const).filter((m) => pode(p, m, "exportar"))} admin={admin} whatsapp={p.whatsapp ?? ""} />
        {children}
      </main>
    </div>
  );
}
