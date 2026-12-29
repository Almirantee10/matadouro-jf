"use client";
import { Plus } from "lucide-react";
import { useState, useTransition } from "react";
import { criarClienteRapido } from "@/app/(app)/clientes/actions";
import { avisar } from "./Aviso";

const sem = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

/** Campo de cliente com pesquisa e cadastro rápido. */
export function SelecionarCliente({ clientes, valor, onChange, podeCriar }: {
  clientes: { id: string; nome: string }[]; valor: string; onChange: (id: string) => void; podeCriar?: boolean;
}) {
  const [novos, setNovos] = useState<{ id: string; nome: string }[]>([]);
  const [texto, setTexto] = useState<string | null>(null);
  const [marcado, setMarcado] = useState(0);
  const [criando, iniciar] = useTransition();
  const todos = [...clientes, ...novos.filter((n) => !clientes.some((c) => c.id === n.id))];
  const escolhido = todos.find((c) => c.id === valor);
  const aberto = texto !== null;
  const opcoes = todos.filter((c) => sem(c.nome).includes(sem(texto ?? "")));
  const novo = !!podeCriar && !!texto?.trim() && !todos.some((c) => sem(c.nome) === sem(texto));
  const escolher = (id: string) => { onChange(id); setTexto(null); };
  const criar = () => iniciar(async () => {
    const nome = texto!.trim();
    const r = await criarClienteRapido(nome);
    if (!r.id) return avisar(r.erro ?? "Não foi possível cadastrar.", "erro");
    setNovos((l) => [...l, { id: r.id!, nome }]);
    escolher(r.id);
    avisar("Cliente cadastrado.");
  });

  return (
    <label className="combo">Cliente
      <input role="combobox" aria-expanded={aberto} aria-controls="lista-clientes" autoComplete="off" required placeholder="Digite para pesquisar" value={texto ?? escolhido?.nome ?? ""}
        onFocus={(e) => e.target.select()}
        onClick={() => { if (!aberto) { setTexto(""); setMarcado(0); } }}
        onChange={(e) => { setTexto(e.target.value); setMarcado(0); if (valor) onChange(""); }}
        onBlur={() => setTimeout(() => setTexto(null), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); if (!aberto) setTexto(""); else setMarcado(Math.min(marcado + 1, opcoes.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setMarcado(Math.max(marcado - 1, 0)); }
          else if (e.key === "Enter" && aberto) { e.preventDefault(); if (opcoes[marcado]) escolher(opcoes[marcado].id); else if (novo) criar(); }
          else if (e.key === "Tab" && texto?.trim() && opcoes[marcado]) escolher(opcoes[marcado].id);
          else if (e.key === "Escape") setTexto(null);
        }} />
      {aberto && <span className="combo-lista" id="lista-clientes" role="listbox">
        {opcoes.map((c, i) => <button type="button" tabIndex={-1} role="option" aria-selected={i === marcado} key={c.id} onMouseDown={(e) => e.preventDefault()} onClick={(e) => { e.preventDefault(); escolher(c.id); }}>{c.nome}</button>)}
        {novo && <button type="button" tabIndex={-1} disabled={criando} onMouseDown={(e) => e.preventDefault()} onClick={(e) => { e.preventDefault(); criar(); }}><Plus size={15} />Cadastrar “{texto!.trim()}”</button>}
        {!opcoes.length && !novo && <em>Nenhum cliente encontrado.</em>}
      </span>}
    </label>
  );
}
