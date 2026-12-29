"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Menu({ itens, nome, sair }: { itens: { href: string; nome: string }[]; nome: string; sair: () => Promise<void> }) {
  const atual = usePathname();
  const ativo = [...itens].sort((a, b) => b.href.length - a.href.length).find((i) => atual === i.href || atual.startsWith(i.href + "/"))?.href;
  return (
    <nav className="menu">
      <img src="/logo.png" alt="Grupo JF" />
      {itens.map((i) => <Link key={i.href} href={i.href} aria-current={i.href === ativo ? "page" : undefined}>{i.nome}</Link>)}
      <form action={sair}><button>Sair</button></form>
      <p className="rodape">{nome}<br />Desenvolvido por No Negócio</p>
    </nav>
  );
}
