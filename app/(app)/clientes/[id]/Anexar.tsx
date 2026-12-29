"use client";
import { createBrowserClient } from "@supabase/ssr";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function Anexar({ cliente }: { cliente: string }) {
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const rota = useRouter();

  async function enviar(input: HTMLInputElement) {
    const arquivo = input.files?.[0];
    if (!arquivo) return;
    if (arquivo.size > 10 * 1024 * 1024) return setMsg("O arquivo passa de 10 MB.");
    setOcupado(true); setMsg("Enviando…");
    const sb = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    const caminho = `${cliente}/${crypto.randomUUID()}.${arquivo.name.split(".").pop()!.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
    const envio = await sb.storage.from("comprovantes").upload(caminho, arquivo);
    const erro = envio.error ?? (await sb.from("anexos").insert({ cliente_id: cliente, nome: arquivo.name, caminho })).error;
    setMsg(erro ? "Não foi possível enviar. Use PDF ou imagem de até 10 MB." : "Comprovante anexado.");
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
