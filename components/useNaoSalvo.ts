"use client";
import { useEffect } from "react";

/** Pede confirmação antes de sair da tela com algo digitado e não salvo. */
export function useNaoSalvo(sujo: boolean) {
  useEffect(() => {
    if (!sujo) return;
    const fechar = (e: BeforeUnloadEvent) => e.preventDefault();
    const clique = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.("a[href]");
      if (a && !a.getAttribute("target") && !confirm("Há informações não salvas. Sair mesmo assim?")) { e.preventDefault(); e.stopPropagation(); }
    };
    window.addEventListener("beforeunload", fechar);
    document.addEventListener("click", clique, true);
    return () => { window.removeEventListener("beforeunload", fechar); document.removeEventListener("click", clique, true); };
  }, [sujo]);
}
