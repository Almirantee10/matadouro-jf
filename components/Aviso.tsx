"use client";
import { CircleAlert, CircleCheck } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

export type TipoAviso = "ok" | "erro";
/** Mostra um aviso no canto da tela. O de sucesso some sozinho. */
export const avisar = (texto: string, tipo: TipoAviso = "ok") => { window.dispatchEvent(new CustomEvent("aviso", { detail: { texto, tipo } })); };

export function Aviso() {
  const [aviso, setAviso] = useState<{ texto: string; tipo: TipoAviso } | null>(null);
  const busca = useSearchParams();
  const atual = usePathname();
  const rota = useRouter();

  useEffect(() => {
    const ouvir = (e: Event) => setAviso((e as CustomEvent).detail);
    window.addEventListener("aviso", ouvir);
    return () => window.removeEventListener("aviso", ouvir);
  }, []);
  // Ações que redirecionam mandam a mensagem em ?ok=
  useEffect(() => {
    const ok = busca.get("ok");
    if (!ok) return;
    setAviso({ texto: ok, tipo: "ok" });
    const resto = new URLSearchParams(busca);
    resto.delete("ok");
    rota.replace(resto.size ? `${atual}?${resto}` : atual, { scroll: false });
  }, [busca, atual, rota]);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), aviso.tipo === "ok" ? 3000 : 6000);
    return () => clearTimeout(t);
  }, [aviso]);

  return (
    <div className="aviso-area" aria-live="polite">
      {aviso && <button type="button" className={`aviso ${aviso.tipo}`} onClick={() => setAviso(null)}>{aviso.tipo === "ok" ? <CircleCheck size={18} /> : <CircleAlert size={18} />}{aviso.texto}</button>}
    </div>
  );
}
