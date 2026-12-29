"use client";
import { EllipsisVertical } from "lucide-react";
import { useEffect, useRef } from "react";

/** Menu de três pontos das linhas de tabela. */
export function Mais({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const fora = (e: Event) => { if (ref.current && !ref.current.contains(e.target as Node)) ref.current.open = false; };
    document.addEventListener("click", fora);
    return () => document.removeEventListener("click", fora);
  }, []);
  return (
    <details ref={ref} className="mais" name="mais">
      <summary aria-label="Mais ações" title="Mais ações"><EllipsisVertical size={18} /></summary>
      <div>{children}</div>
    </details>
  );
}
