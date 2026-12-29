"use client";
import { useState, useTransition } from "react";
import type { Estado } from "@/components/Formulario";
import { lerNumero, reais } from "@/lib/format";
import { salvarVenda, type ItemVenda } from "./actions";

const PRODUTOS = ["Buchada", "Carne de dentro", "Sangria", "Limpeza", "Porco", "Banha", "Couro", "Gado abatido"];
const vazio = (): ItemVenda => ({ produto: "", quantidade: "", unidade: "kg", preco: "" });
export type Inicial = { id: string; cliente: string; data: string; vencimento: string; obs: string; itens: ItemVenda[] };

export function Venda({ clientes, hoje, inicial }: { clientes: { id: string; nome: string; prazo_dias: number; credito: number }[]; hoje: string; inicial?: Inicial }) {
  const [v, setV] = useState<Inicial>(inicial ?? { id: "", cliente: "", data: hoje, vencimento: hoje, obs: "", itens: [vazio()] });
  const [estado, setEstado] = useState<Estado>({});
  const [enviando, iniciar] = useTransition();
  const cli = clientes.find((c) => c.id === v.cliente);
  const comPrazo = (data: string, dias: number) => (data ? new Date(Date.parse(data) + dias * 86400000).toISOString().slice(0, 10) : "");
  const muda = (i: number, campo: keyof ItemVenda, valor: string) => setV((x) => ({ ...x, itens: x.itens.map((it, j) => (j === i ? { ...it, [campo]: valor } : it)) }));
  const linha = (i: ItemVenda) => Math.round((lerNumero(i.quantidade) ?? 0) * (lerNumero(i.preco) ?? 0) * 100) / 100;
  const total = v.itens.reduce((s, i) => s + linha(i), 0);

  return (
    <form className="cartao" onSubmit={(e) => { e.preventDefault(); iniciar(async () => setEstado((await salvarVenda({ ...v, id: v.id || null })) ?? {})); }}>
      <div className="grade">
        <label>Cliente<select required value={v.cliente} onChange={(e) => { const c = clientes.find((x) => x.id === e.target.value); setV({ ...v, cliente: e.target.value, vencimento: comPrazo(v.data, c?.prazo_dias ?? 0) }); }}>
          <option value="">Escolha</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select></label>
        <label>Data<input type="date" required value={v.data} onChange={(e) => setV({ ...v, data: e.target.value, vencimento: comPrazo(e.target.value, cli?.prazo_dias ?? 0) })} /></label>
        <label>Vencimento<input type="date" required value={v.vencimento} onChange={(e) => setV({ ...v, vencimento: e.target.value })} /></label>
      </div>
      {!!cli?.credito && <p className="etiqueta pendente">Este cliente tem {reais(cli.credito)} de crédito. Ele é usado automaticamente nas contas em aberto.</p>}
      <datalist id="produtos">{PRODUTOS.map((p) => <option key={p} value={p} />)}</datalist>
      <div className="rolagem">
        <table>
          <thead><tr><th>Item</th><th>Quantidade</th><th>Unidade</th><th>Preço (R$)</th><th className="num">Total</th><th /></tr></thead>
          <tbody>{v.itens.map((item, i) => (
            <tr key={i}>
              <td><input aria-label="Item" list="produtos" value={item.produto} onChange={(e) => muda(i, "produto", e.target.value)} style={{ minWidth: 160 }} /></td>
              <td><input aria-label="Quantidade" inputMode="decimal" value={item.quantidade} onChange={(e) => muda(i, "quantidade", e.target.value)} /></td>
              <td><select aria-label="Unidade" value={item.unidade} onChange={(e) => muda(i, "unidade", e.target.value)}>{["kg", "@", "cabeça", "L", "un"].map((u) => <option key={u}>{u}</option>)}</select></td>
              <td><input aria-label="Preço" inputMode="decimal" value={item.preco} onChange={(e) => muda(i, "preco", e.target.value)} /></td>
              <td className="num">{reais(linha(item))}</td>
              <td><button type="button" className="perigo pequeno" aria-label="Remover item" disabled={v.itens.length === 1} onClick={() => setV({ ...v, itens: v.itens.filter((_, j) => j !== i) })}>✕</button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <div className="topo">
        <button type="button" className="claro" onClick={() => setV({ ...v, itens: [...v.itens, vazio()] })}>+ Adicionar item</button>
        <b>Total: {reais(total)}</b>
      </div>
      <label>Observação<input value={v.obs} onChange={(e) => setV({ ...v, obs: e.target.value })} /></label>
      {estado.erro && <p className="erro" role="alert">{estado.erro}</p>}
      <div><button disabled={enviando}>{enviando ? "Salvando…" : "Salvar venda"}</button></div>
    </form>
  );
}
