"use client";
import { useState, useTransition } from "react";
import { avisar } from "@/components/Aviso";
import type { Estado } from "@/components/Formulario";

/** Um campo da grade: grava ao sair dele (ou ao marcar/escolher). Se recusado, volta ao valor anterior. */
export function Celula({ acao, valor, rotulo, tipo = "texto", opcoes, travado }: {
  acao: (v: string) => Promise<Estado>; valor: string; rotulo: string;
  tipo?: "texto" | "numero" | "data" | "lista" | "marca"; opcoes?: { v: string; n: string }[]; travado?: boolean;
}) {
  const [enviando, iniciar] = useTransition();
  const [volta, setVolta] = useState(0);
  const salvar = (novo: string) => {
    if (novo === valor) return;
    iniciar(async () => {
      const r = await acao(novo).catch(() => ({ erro: "Sem conexão. Nada foi salvo." }) as Estado);
      if (r.ok) avisar(r.ok);
      else { avisar(r.erro ?? "Não foi possível salvar.", "erro"); setVolta((v) => v + 1); }
    });
  };
  const comum = { "aria-label": rotulo, disabled: travado, "aria-busy": enviando, className: enviando ? "salvando" : undefined };
  const chave = `${valor}|${volta}`;
  if (tipo === "marca") return <input key={chave} type="checkbox" {...comum} defaultChecked={valor === "sim"} onChange={(e) => salvar(e.target.checked ? "sim" : "nao")} />;
  if (tipo === "lista") return <select key={chave} {...comum} defaultValue={valor} onChange={(e) => salvar(e.target.value)}>{opcoes!.map((o) => <option key={o.v} value={o.v}>{o.n}</option>)}</select>;
  return <input key={chave} {...comum} size={6} type={tipo === "data" ? "date" : "text"} inputMode={tipo === "numero" ? "decimal" : undefined} defaultValue={valor}
    onBlur={(e) => salvar(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { e.currentTarget.value = valor; e.currentTarget.blur(); } }} />;
}
