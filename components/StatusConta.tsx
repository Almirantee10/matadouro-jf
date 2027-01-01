"use client";
import { Wifi, WifiOff } from "lucide-react";
import { useEffect, useState } from "react";

/** Mostra quem está logado e se a conexão está online ou offline. */
export function StatusConta({ nome, usuario }: { nome: string; usuario: string }) {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    setOnline(navigator.onLine);
    const liga = () => setOnline(true), desliga = () => setOnline(false);
    window.addEventListener("online", liga);
    window.addEventListener("offline", desliga);
    return () => { window.removeEventListener("online", liga); window.removeEventListener("offline", desliga); };
  }, []);

  return (
    <p className="status-conta">
      Logado como <b>{nome}</b> ({usuario})
      <span className={`etiqueta ${online ? "" : "vencida"}`}>
        {online ? <Wifi size={13} aria-hidden /> : <WifiOff size={13} aria-hidden />} {online ? "Online" : "Offline"}
      </span>
    </p>
  );
}
