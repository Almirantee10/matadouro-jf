"use client";
import { lerNumero, numero } from "@/lib/format";

/** Campo de dinheiro: teclado numérico e formato brasileiro ao sair do campo. */
export function Moeda({ onBlur, ...p }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input inputMode="decimal" placeholder="0,00" {...p} onBlur={(e) => {
    const n = lerNumero(e.target.value);
    if (n != null) {
      const texto = numero(n, 2);
      if (texto !== e.target.value) {
        // Avisa o React também quando o campo é controlado.
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(e.target, texto);
        e.target.dispatchEvent(new Event("input", { bubbles: true }));
      }
    }
    onBlur?.(e);
  }} />;
}
