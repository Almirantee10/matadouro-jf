"use client";
import { useEffect } from "react";

/** Dificulta ver o código e salvar a página. Selecionar e copiar continuam livres, assim como o teclado de navegação. */
export function Protecao() {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const c = e.code, mod = e.ctrlKey || e.metaKey;
      if (c === "F12" || (mod && (e.shiftKey || e.altKey) && ["KeyI", "KeyJ", "KeyC"].includes(c)) || (mod && (c === "KeyU" || c === "KeyS"))) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const arrasto = (e: Event) => (e.target as Element).tagName === "IMG" && e.preventDefault();
    document.addEventListener("keydown", tecla, true);
    document.addEventListener("dragstart", arrasto);
    return () => {
      document.removeEventListener("keydown", tecla, true);
      document.removeEventListener("dragstart", arrasto);
    };
  }, []);
  return null;
}
