"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { enviarComprovante } from "@/lib/comprovante";

export function Anexar({ cliente }: { cliente: string }) {
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const rota = useRouter();

  async function enviar(input: HTMLInputElement) {
    const arquivo = input.files?.[0];
    if (!arquivo) return;
    setOcupado(true); setMsg("Enviando…");
    const erro = await enviarComprovante(cliente, arquivo);
    setMsg(erro ?? "Comprovante anexado.");
    input.value = ""; setOcupado(false);
    if (!erro) rota.refresh();
  }

  return (
    <>
      <label>Anexar comprovante (PDF ou foto)<input type="file" accept="application/pdf,image/*" disabled={ocupado} onChange={(e) => enviar(e.target)} /></label>
      {msg && <p className="nota" role="status">{msg}</p>}
    </>
  );
}
