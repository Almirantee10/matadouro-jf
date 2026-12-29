"use client";
export function Imprimir() {
  return <button type="button" className="claro" onClick={() => window.print()}>Imprimir ou salvar PDF</button>;
}
