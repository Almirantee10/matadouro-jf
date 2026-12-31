import { ChevronDown } from "lucide-react";

/** Cartão que começa recolhido; toque no título para detalhar. */
export function Expansivel({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <details className="cartao expansivel">
      <summary>
        <h2>{titulo}</h2>
        <span className="nota fechada">Toque para expandir</span>
        <span className="nota aberta">Toque para recolher</span>
        <ChevronDown className="seta" size={18} aria-hidden />
      </summary>
      <div className="conteudo">{children}</div>
    </details>
  );
}
