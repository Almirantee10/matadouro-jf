"use client";
import { useState, useTransition } from "react";
import type { Estado } from "@/components/Formulario";
import { avisar } from "@/components/Aviso";
import { Moeda } from "@/components/Moeda";
import { SelecionarCliente } from "@/components/SelecionarCliente";
import { useNaoSalvo } from "@/components/useNaoSalvo";
import { lerNumero, numero, reais } from "@/lib/format";
import { salvarVenda, type ItemVenda } from "./actions";

const PRODUTOS = ["Buchada", "Carne de dentro", "Sangria", "Limpeza", "Porco", "Banha", "Couro", "Gado abatido"];
const vazio = (): ItemVenda => ({ produto: "", quantidade: "", unidade: "kg", preco: "" });
const sem = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
export type Inicial = { id: string; cliente: string; data: string; vencimento: string; obs: string; itens: ItemVenda[] };
export type ProdutoPreco = { nome: string; unidade: string; preco: number };

export function Venda({ clientes, hoje, inicial, criaCliente, produtos = [] }: {
  clientes: { id: string; nome: string; prazo_dias: number; credito: number }[]; hoje: string; inicial?: Inicial; criaCliente?: boolean; produtos?: ProdutoPreco[];
}) {
  const [v, setV] = useState<Inicial>(inicial ?? { id: "", cliente: "", data: hoje, vencimento: hoje, obs: "", itens: [vazio()] });
  const [estado, setEstado] = useState<Estado>({});
  const [enviando, iniciar] = useTransition();
  const [mexido, setMexido] = useState(false);
  useNaoSalvo(mexido && !enviando);
  const salvar = (outra: boolean) => {
    setMexido(false);
    iniciar(async () => {
      const r = (await salvarVenda({ ...v, id: v.id || null }, outra)) ?? {};
      setEstado(r);
      if (r.erro) return setMexido(true);
      if (r.ok) { avisar(r.ok); setV({ id: "", cliente: "", data: v.data, vencimento: v.data, obs: "", itens: [vazio()] }); }
    });
  };
  const cli = clientes.find((c) => c.id === v.cliente);
  const comPrazo = (data: string, dias: number) => (data ? new Date(Date.parse(data) + dias * 86400000).toISOString().slice(0, 10) : "");
  const muda = (i: number, campo: keyof ItemVenda, valor: string) => setV((x) => ({
    ...x,
    itens: x.itens.map((it, j) => {
      if (j !== i) return it;
      if (campo === "produto") {
        const p = produtos.find((p) => sem(p.nome) === sem(valor));
        if (p && !it.preco) return { ...it, produto: valor, preco: numero(p.preco, 2), unidade: p.unidade };
      }
      return { ...it, [campo]: valor };
    }),
  }));
  const linha = (i: ItemVenda) => Math.round((lerNumero(i.quantidade) ?? 0) * (lerNumero(i.preco) ?? 0) * 100) / 100;
  const total = v.itens.reduce((s, i) => s + linha(i), 0);

  return (
    <form className="cartao" onInput={() => setMexido(true)} onSubmit={(e) => { e.preventDefault(); if (!v.cliente) return setEstado({ erro: "Escolha o cliente." }); salvar(false); }}>
      <div className="grade">
        <SelecionarCliente clientes={clientes} valor={v.cliente} podeCriar={criaCliente} onChange={(id) => { const c = clientes.find((x) => x.id === id); setMexido(true); setV((x) => ({ ...x, cliente: id, vencimento: comPrazo(x.data, c?.prazo_dias ?? 0) })); }} />
        <label>Data<input type="date" required value={v.data} onChange={(e) => setV({ ...v, data: e.target.value, vencimento: comPrazo(e.target.value, cli?.prazo_dias ?? 0) })} /></label>
        <label>Vencimento<input type="date" required value={v.vencimento} onChange={(e) => setV({ ...v, vencimento: e.target.value })} /></label>
      </div>
      {!!cli?.credito && <p className="etiqueta pendente">Este cliente tem {reais(cli.credito)} de crédito. Ele é usado automaticamente nas contas em aberto.</p>}
      <datalist id="produtos">{(produtos.length ? produtos.map((p) => p.nome) : PRODUTOS).map((p) => <option key={p} value={p} />)}</datalist>
      {!!produtos.length && <p className="nota">Ao escolher um item cadastrado, o preço vem do <a href="/produtos">Cadastro de produtos</a>; pode trocar na hora, se for diferente.</p>}
      <div className="rolagem">
        <table>
          <thead><tr><th>Item</th><th>Quantidade</th><th>Unidade</th><th>Preço (R$)</th><th className="num">Total</th><th /></tr></thead>
          <tbody>{v.itens.map((item, i) => (
            <tr key={i}>
              <td><input aria-label="Item" list="produtos" value={item.produto} onChange={(e) => muda(i, "produto", e.target.value)} style={{ minWidth: 160 }} /></td>
              <td><input aria-label="Quantidade" inputMode="decimal" value={item.quantidade} onChange={(e) => muda(i, "quantidade", e.target.value)} /></td>
              <td><select aria-label="Unidade" value={item.unidade} onChange={(e) => muda(i, "unidade", e.target.value)}>{["kg", "@", "cabeça", "L", "un"].map((u) => <option key={u}>{u}</option>)}</select></td>
              <td><Moeda aria-label="Preço" value={item.preco} onChange={(e) => muda(i, "preco", e.target.value)} /></td>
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
      <div className="acoes">
        <button disabled={enviando}>{enviando ? "Salvando…" : "Salvar venda"}</button>
        {!v.id && <button type="button" className="claro" disabled={enviando} onClick={(e) => { if (e.currentTarget.form!.reportValidity()) salvar(true); }}>Salvar e lançar outra</button>}
      </div>
    </form>
  );
}
