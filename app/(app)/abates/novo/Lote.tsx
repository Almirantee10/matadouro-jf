"use client";
import { useState, useTransition } from "react";
import { lerNumero, numero, reais } from "@/lib/format";
import { salvarLote, type Item } from "../actions";
import type { Estado } from "@/components/Formulario";

const vazio = (): Item => ({ brinco: "", sexo: "", parte: "inteiro", peso: "" });
export type Preco = { unidade: string; preco: string; precoAgro: string };

export function Lote({ clientes, precos, fin, hoje }: { clientes: { id: string; nome: string }[]; precos: Record<string, Preco>; fin: boolean; hoje: string }) {
  const [dia, setDia] = useState(hoje);
  const [cliente, setCliente] = useState("");
  const [preco, setPreco] = useState<Preco>({ unidade: "arroba", preco: "", precoAgro: "" });
  const [itens, setItens] = useState<Item[]>([vazio()]);
  const [estado, setEstado] = useState<Estado>({});
  const [enviando, iniciar] = useTransition();

  const muda = (i: number, campo: keyof Item, v: string) => setItens((l) => l.map((x, j) => (j === i ? { ...x, [campo]: v } : x)));
  const acrescenta = () => setItens((l) => [...l, { ...vazio(), sexo: l.at(-1)?.sexo ?? "" }]);
  const pesos = itens.map((i) => lerNumero(i.peso) ?? 0);
  const kg = pesos.reduce((a, b) => a + b, 0);
  const animais = itens.reduce((n, i, j) => n + (pesos[j] ? (i.parte === "banda" ? 0.5 : 1) : 0), 0);
  const unit = lerNumero(preco.preco) || lerNumero(preco.precoAgro) || 0;
  const unidade = lerNumero(preco.preco) ? preco.unidade : "arroba";
  const total = unidade === "arroba" ? (kg / 15) * unit : unidade === "quilo" ? kg * unit : pesos.filter(Boolean).length * unit;

  const salvar = () => iniciar(async () => {
    const r = await salvarLote({ data: dia, cliente, ...preco, itens });
    setEstado(r);
    if (r.ok) setItens([vazio()]);
  });

  return (
    <form className="cartao" onSubmit={(e) => { e.preventDefault(); salvar(); }}>
      <div className="grade">
        <label>Data do abate<input type="date" value={dia} onChange={(e) => setDia(e.target.value)} required /></label>
        <label>Cliente<select value={cliente} required onChange={(e) => { setCliente(e.target.value); setPreco(precos[e.target.value] ?? { unidade: "arroba", preco: "", precoAgro: "" }); }}>
          <option value="">Escolha</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select></label>
        {fin && <>
          <label>Cobrar por<select value={preco.unidade} onChange={(e) => setPreco({ ...preco, unidade: e.target.value })}>
            <option value="arroba">Arroba</option><option value="quilo">Quilo</option><option value="animal">Animal</option>
          </select></label>
          <label>Preço do cliente (R$)<input inputMode="decimal" value={preco.preco} onChange={(e) => setPreco({ ...preco, preco: e.target.value })} /></label>
          <label>Preço da @ Agro JF (R$)<input inputMode="decimal" value={preco.precoAgro} onChange={(e) => setPreco({ ...preco, precoAgro: e.target.value })} /></label>
        </>}
      </div>
      <div className="rolagem">
        <table>
          <thead><tr><th>Brinco</th><th>Peso (kg)</th><th>Parte</th><th>Sexo</th><th className="num">@</th><th /></tr></thead>
          <tbody>{itens.map((item, i) => (
            <tr key={i}>
              <td><input aria-label="Brinco" value={item.brinco} onChange={(e) => muda(i, "brinco", e.target.value)} /></td>
              <td><input aria-label="Peso em kg" inputMode="decimal" value={item.peso} onChange={(e) => muda(i, "peso", e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && i === itens.length - 1) { e.preventDefault(); acrescenta(); setTimeout(() => document.querySelector<HTMLInputElement>("tbody tr:last-child input")?.focus()); } }} /></td>
              <td><select aria-label="Parte" value={item.parte} onChange={(e) => muda(i, "parte", e.target.value)}><option value="inteiro">Inteiro</option><option value="banda">Banda</option></select></td>
              <td><select aria-label="Sexo" value={item.sexo} onChange={(e) => muda(i, "sexo", e.target.value)}><option value="">—</option><option value="F">Fêmea</option><option value="M">Macho</option></select></td>
              <td className="num">{numero(pesos[i] / 15, 2)}</td>
              <td><button type="button" className="perigo pequeno" aria-label="Remover linha" disabled={itens.length === 1} onClick={() => setItens((l) => l.filter((_, j) => j !== i))}>✕</button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <div className="topo">
        <button type="button" className="claro" onClick={acrescenta}>+ Adicionar animal</button>
        <b>{numero(animais, animais % 1 ? 1 : 0)} animais · {numero(kg, 1)} kg · {numero(kg / 15, 2)} @{fin && ` · ${reais(total)}`}</b>
      </div>
      {estado.erro && <p className="erro" role="alert">{estado.erro}</p>}
      {estado.ok && <p className="ok" role="status">{estado.ok}</p>}
      <div><button disabled={enviando}>{enviando ? "Salvando…" : "Salvar lançamentos"}</button></div>
    </form>
  );
}
