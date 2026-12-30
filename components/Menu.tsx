"use client";
import { Beef, ChartColumn, CircleDollarSign, Contact, List, Package, Scale, ClipboardList, FileUp, CreditCard, HandCoins, History, Landmark, LayoutDashboard, LogOut, MenuIcon, PanelLeft, PlusCircle, ReceiptText, ShoppingCart, Table2, UserCog, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

const ICONES = { painel: LayoutDashboard, graficos: ChartColumn, lancar: PlusCircle, abates: Beef, preco: CircleDollarSign, acertos: Scale, subprodutos: Package, lancamentos: List, cadastro: Contact, planilha: Table2, vendas: ShoppingCart, receber: HandCoins, clientes: Users, usuarios: UserCog, importar: FileUp, historico: History, extrato: ReceiptText, contas: Landmark, assinatura: CreditCard };
export type ItemMenu = { href: string; nome: string; grupo: string; icone: keyof typeof ICONES };

export function Menu({ itens, nome, ate, sair }: { itens: ItemMenu[]; nome: string; ate?: string; sair: () => Promise<void> }) {
  const atual = usePathname();
  const busca = useSearchParams().toString();
  const rota = useRouter();
  const [aberto, setAberto] = useState(false);
  const [recolhido, setRecolhido] = useState(false);
  const ativo = [...itens].sort((a, b) => b.href.length - a.href.length).find((i) => atual === i.href || atual.startsWith(i.href + "/"))?.href;

  useEffect(() => { setRecolhido(localStorage.getItem("menu") === "recolhido"); }, []);
  useEffect(() => { setAberto(false); }, [atual]);
  // Guarda os filtros de cada tela para quem volta a ela pelo menu.
  useEffect(() => {
    const limpa = new URLSearchParams(busca);
    ["ok", "editar", "pagina"].forEach((k) => limpa.delete(k));
    sessionStorage.setItem(`filtros:${atual}`, limpa.toString());
  }, [atual, busca]);

  const alternar = () => { localStorage.setItem("menu", recolhido ? "aberto" : "recolhido"); setRecolhido(!recolhido); };
  const grupos = [...new Set(itens.map((i) => i.grupo))];

  return (
    <nav className={["menu", aberto && "aberto", recolhido && "recolhido"].filter(Boolean).join(" ")} aria-label="Menu principal">
      <div className="menu-topo">
        <img src="/logo.webp" alt="Grupo JF" width={340} height={258} />
        <div className="marca"><b>Matadouro JF</b><span>Painel de Abates</span></div>
        <span className="menu-titulo">{itens.find((i) => i.href === ativo)?.nome}</span>
        <button type="button" className="so-celular" aria-expanded={aberto} aria-label={aberto ? "Fechar menu" : "Abrir menu"} onClick={() => setAberto(!aberto)}>{aberto ? <X size={22} /> : <MenuIcon size={22} />}</button>
      </div>
      <button type="button" className="menu-fundo" aria-label="Fechar menu" tabIndex={aberto ? 0 : -1} aria-hidden={!aberto} onClick={() => setAberto(false)} />
      <div className="menu-itens" onClick={(e) => { if ((e.target as Element).closest("a")) setAberto(false); }}>
        {grupos.map((g) => (
          <div key={g} className="menu-grupo">
            <p>{g}</p>
            {itens.filter((i) => i.grupo === g).map((i) => {
              const Icone = ICONES[i.icone];
              return (
                <Link key={i.href} href={i.href} title={i.nome} aria-current={i.href === ativo ? "page" : undefined}
                  onClick={(e) => { const f = sessionStorage.getItem(`filtros:${i.href}`); if (f && !e.metaKey && !e.ctrlKey && !e.defaultPrevented) { e.preventDefault(); rota.push(`${i.href}?${f}`); } }}>
                  <Icone size={18} aria-hidden /><span>{i.nome}</span>
                </Link>
              );
            })}
          </div>
        ))}
        <form action={sair}><button title="Sair"><LogOut size={18} aria-hidden /><span>Sair</span></button></form>
        <button type="button" className="so-computador" onClick={alternar} title={recolhido ? "Expandir menu" : "Recolher menu"} aria-label={recolhido ? "Expandir menu" : "Recolher menu"}><PanelLeft size={18} aria-hidden /><span>Recolher</span></button>
        <p className="rodape">{ate && <>Dados até<br /><b>{ate}</b><br /><br /></>}{nome}<br />Desenvolvido por No Negócio</p>
      </div>
      {/* Atalho do que mais se faz, perto do polegar. */}
      {itens.filter((i) => i.icone === "lancar" && i.href !== atual).map((i) => <Link key="atalho" className="atalho-lancar" href={i.href}><PlusCircle size={20} aria-hidden />Lançar</Link>)}
    </nav>
  );
}
