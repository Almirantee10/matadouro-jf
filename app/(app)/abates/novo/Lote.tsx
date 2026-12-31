"use client";
import { Check, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { avisar } from "@/components/Aviso";
import type { Estado } from "@/components/Formulario";
import { Moeda } from "@/components/Moeda";
import { SelecionarCliente } from "@/components/SelecionarCliente";
import { useNaoSalvo } from "@/components/useNaoSalvo";
import { data, lerNumero, numero, reais } from "@/lib/format";
import type { ItemVenda } from "../../vendas/actions";
import { salvarLote, type Item } from "../actions";

const vazio = (): Item => ({ brinco: "", sexo: "", parte: "inteiro", peso: "" });
type Preco = { unidade: string; preco: string };
type ProdutoPreco = { nome: string; unidade: string; preco: number };
const PRODUTOS = ["Buchada", "Carne de dentro", "Sangria", "Limpeza", "Porco", "Banha", "Couro"];
const extraVazio = (): ItemVenda => ({ produto: "", quantidade: "", unidade: "kg", preco: "" });
const sem = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

export function Lote({ clientes, fin, hoje, criaCliente, vende, arroba = null, produtos = [] }: {
  clientes: { id: string; nome: string; usa_preco_agro?: boolean; prazo_dias?: number }[]; fin: boolean; hoje: string; criaCliente: boolean; vende: boolean;
  arroba?: number | null; produtos?: ProdutoPreco[];
}) {
  const rota = useRouter();
  const [dia, setDia] = useState(hoje);
  const [cliente, setCliente] = useState("");
  const [recebeEm, setRecebeEm] = useState("");
  const [preco, setPreco] = useState<Preco>({ unidade: "arroba", preco: arroba != null ? numero(arroba, 2) : "" });
  const [itens, setItens] = useState<Item[]>([vazio()]);
  const [extras, setExtras] = useState<ItemVenda[]>([]);
  const [estado, setEstado] = useState<Estado>({});
  const [revisando, setRevisando] = useState(false);
  const [enviando, iniciar] = useTransition();
  const sujo = itens.some((i) => i.peso || i.brinco) || extras.some((i) => i.produto || i.quantidade);
  useNaoSalvo(sujo && !enviando);

  const muda = (i: number, campo: keyof Item, v: string) => { setRevisando(false); setItens((l) => l.map((x, j) => (j === i ? { ...x, [campo]: v } : x))); };
  const acrescenta = () => setItens((l) => [...l, { ...vazio(), sexo: l.at(-1)?.sexo ?? "" }]);
  const pesos = itens.map((i) => lerNumero(i.peso) ?? 0);
  const kg = pesos.reduce((a, b) => a + b, 0);
  const animais = itens.reduce((n, i, j) => n + (pesos[j] ? (i.parte === "banda" ? 0.5 : 1) : 0), 0);
  // A casa de carne da Agro JF é sempre cobrada por arroba.
  const soAgro = !!clientes.find((c) => c.id === cliente)?.usa_preco_agro;
  // Sem data escolhida, vale o prazo do cliente.
  const prazo = clientes.find((c) => c.id === cliente)?.prazo_dias ?? 0;
  const vencimento = recebeEm || (dia ? new Date(Date.parse(dia) + prazo * 86400000).toISOString().slice(0, 10) : "");
  const unit = lerNumero(preco.preco) || 0;
  const unidade = soAgro ? "arroba" : preco.unidade;
  const total = unidade === "arroba" ? (kg / 15) * unit : unidade === "quilo" ? kg * unit : pesos.filter(Boolean).length * unit;
  const invalido = pesos.some((p, i) => itens[i].peso.trim() && (p <= 0 || p >= 2000));
  const qtd = numero(animais, animais % 1 ? 1 : 0);

  const mudaExtra = (i: number, campo: keyof ItemVenda, v: string) => {
    setRevisando(false);
    setExtras((l) => l.map((x, j) => {
      if (j !== i) return x;
      if (campo === "produto") {
        const p = produtos.find((p) => sem(p.nome) === sem(v));
        if (p && !x.preco) return { ...x, produto: v, preco: numero(p.preco, 2), unidade: p.unidade };
      }
      return { ...x, [campo]: v };
    }));
  };
  const linha = (i: ItemVenda) => Math.round((lerNumero(i.quantidade) ?? 0) * (lerNumero(i.preco) ?? 0) * 100) / 100;
  const usados = extras.filter((i) => i.produto.trim() || i.quantidade.trim());
  const totalExtras = usados.reduce((s, i) => s + linha(i), 0);

  const revisar = () => {
    if (!cliente) return setEstado({ erro: "Escolha o cliente." });
    if (!kg && !usados.length) return setEstado({ erro: "Digite o peso de um animal ou um item." });
    if (invalido) return setEstado({ erro: "Há um peso inválido na lista." });
    setEstado({}); setRevisando(true);
    setTimeout(() => document.getElementById("resumo")?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
  };
  const salvar = (outro: boolean) => iniciar(async () => {
    const r = await salvarLote({ data: dia, cliente, ...preco, itens, extras, vencimento }).catch(() => ({ erro: "Não foi possível salvar. Tente novamente." }) as Estado);
    setEstado(r);
    if (!r.ok) return;
    setItens([vazio()]); setExtras([]); setRecebeEm(""); setRevisando(false); avisar(r.ok);
    if (!outro) rota.push("/abates");
  });

  return (
    <form className="cartao" onSubmit={(e) => { e.preventDefault(); revisar(); }}>
      <fieldset>
        <legend>Identificação</legend>
        <div className="grade">
          <label>Data do abate<input type="date" value={dia} max={hoje} onChange={(e) => { setDia(e.target.value); setRevisando(false); }} required /></label>
          <SelecionarCliente clientes={clientes} valor={cliente} podeCriar={criaCliente} onChange={(id) => { setCliente(id); setRecebeEm(""); setRevisando(false); setPreco((p) => ({ ...p, preco: p.unidade === "arroba" && arroba != null ? numero(arroba, 2) : "" })); }} />
        </div>
      </fieldset>
      {fin && <fieldset>
        <legend>Valores</legend>
        <div className="grade">
          {!soAgro && <label>Cobrar por<select value={preco.unidade} onChange={(e) => { setPreco({ ...preco, unidade: e.target.value }); setRevisando(false); }}>
            <option value="arroba">Arroba</option><option value="quilo">Quilo</option><option value="animal">Animal</option>
          </select></label>}
          <label>Preço (R$)<Moeda value={preco.preco} onChange={(e) => { setPreco({ ...preco, preco: e.target.value }); setRevisando(false); }} /></label>
          <label>Data para recebimento<input type="date" value={vencimento} min={dia} required onChange={(e) => { setRecebeEm(e.target.value); setRevisando(false); }} /></label>
        </div>
      </fieldset>}
      <fieldset>
        <legend>Animais e pesagem</legend>
        <div className="rolagem">
          <table className="cartoes animais">
            <thead><tr><th>Brinco</th><th>Peso (kg)</th><th>Parte</th><th>Sexo</th><th className="num">@</th><th /></tr></thead>
            <tbody>{itens.map((item, i) => (
              <tr key={i}>
                <td data-rotulo="Brinco"><input aria-label="Brinco" value={item.brinco} onChange={(e) => muda(i, "brinco", e.target.value)} /></td>
                <td data-rotulo="Peso (kg)"><input aria-label="Peso em kg" inputMode="decimal" value={item.peso} aria-invalid={!!item.peso.trim() && (pesos[i] <= 0 || pesos[i] >= 2000)} onChange={(e) => muda(i, "peso", e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && i === itens.length - 1) { e.preventDefault(); acrescenta(); setTimeout(() => document.querySelector<HTMLInputElement>("table.animais tbody tr:last-child input")?.focus()); } }} /></td>
                <td data-rotulo="Parte"><select aria-label="Parte" value={item.parte} onChange={(e) => muda(i, "parte", e.target.value)}><option value="inteiro">Inteiro</option><option value="banda">Banda</option></select></td>
                <td data-rotulo="Sexo"><select aria-label="Sexo" value={item.sexo} onChange={(e) => muda(i, "sexo", e.target.value)}><option value="">—</option><option value="F">Fêmea</option><option value="M">Macho</option></select></td>
                <td className="num" data-rotulo="@">{numero(pesos[i] / 15, 2)}</td>
                <td><button type="button" className="perigo pequeno" aria-label="Remover linha" title="Remover linha" disabled={itens.length === 1} onClick={() => { setRevisando(false); setItens((l) => l.filter((_, j) => j !== i)); }}><Trash2 size={15} /></button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <div className="topo">
          <button type="button" className="claro" onClick={acrescenta}><Plus size={16} />Adicionar animal</button>
          <b>{qtd} animais · {numero(kg, 1)} kg · {numero(kg / 15, 2)} @{fin && ` · ${reais(total)}`}</b>
        </div>
      </fieldset>
      {vende && <fieldset>
        <legend>Outros itens da venda (bucho, couro…)</legend>
        <datalist id="produtos">{(produtos.length ? produtos.map((p) => p.nome) : PRODUTOS).map((x) => <option key={x} value={x} />)}</datalist>
        {!!extras.length && <div className="rolagem">
          <table className="cartoes">
            <thead><tr><th>Item</th><th>Quantidade</th><th>Unidade</th><th>Preço (R$)</th><th className="num">Total</th><th /></tr></thead>
            <tbody>{extras.map((item, i) => (
              <tr key={i}>
                <td data-rotulo="Item"><input aria-label="Item" list="produtos" value={item.produto} onChange={(e) => mudaExtra(i, "produto", e.target.value)} /></td>
                <td data-rotulo="Quantidade"><input aria-label="Quantidade" inputMode="decimal" value={item.quantidade} onChange={(e) => mudaExtra(i, "quantidade", e.target.value)} /></td>
                <td data-rotulo="Unidade"><select aria-label="Unidade" value={item.unidade} onChange={(e) => mudaExtra(i, "unidade", e.target.value)}>{["kg", "@", "cabeça", "L", "un"].map((u) => <option key={u}>{u}</option>)}</select></td>
                <td data-rotulo="Preço (R$)"><Moeda aria-label="Preço do item" value={item.preco} onChange={(e) => mudaExtra(i, "preco", e.target.value)} /></td>
                <td className="num" data-rotulo="Total">{reais(linha(item))}</td>
                <td><button type="button" className="perigo pequeno" aria-label="Remover item" title="Remover item" onClick={() => { setRevisando(false); setExtras((l) => l.filter((_, j) => j !== i)); }}><Trash2 size={15} /></button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>}
        <div className="topo">
          <button type="button" className="claro" onClick={() => { setRevisando(false); setExtras((l) => [...l, extraVazio()]); }}><Plus size={16} />Adicionar item</button>
          {!!usados.length && <b>Itens: {reais(totalExtras)}</b>}
        </div>
      </fieldset>}
      {estado.erro && <p className="erro" role="alert">{estado.erro}</p>}
      {revisando ? (
        <div className="revisao" id="resumo">
          <h2>Confira antes de salvar</h2>
          <dl className="resumo-baixa">
            <div><dt>Cliente</dt><dd>{clientes.find((c) => c.id === cliente)?.nome ?? "Cliente novo"}</dd></div>
            <div><dt>Data</dt><dd>{data(dia)}</dd></div>
            {fin && <div><dt>Receber em</dt><dd>{data(vencimento)}</dd></div>}
            <div><dt>Animais</dt><dd>{qtd}</dd></div>
            <div><dt>Peso total</dt><dd>{numero(kg, 1)} kg · {numero(kg / 15, 2)} @</dd></div>
            <div><dt>Peso médio</dt><dd>{animais ? `${numero(kg / animais, 1)} kg` : "—"}</dd></div>
            {fin && <div><dt>{usados.length ? "Valor dos animais" : "Valor total"}</dt><dd>{reais(total)}</dd></div>}
            {!!usados.length && <><div><dt>Outros itens</dt><dd>{usados.map((i) => i.produto).join(", ")} · {reais(totalExtras)}</dd></div>
            <div><dt>Valor total</dt><dd>{reais(total + totalExtras)}</dd></div></>}
          </dl>
          {fin && !!kg && !unit && <p className="etiqueta parcial">Sem preço: o lançamento ficará com valor zero.</p>}
          <div className="acoes">
            <button type="button" disabled={enviando} onClick={() => salvar(false)}><Check size={17} />{enviando ? "Salvando…" : "Salvar"}</button>
            <button type="button" disabled={enviando} onClick={() => salvar(true)}>Salvar e lançar outro</button>
            <button type="button" className="claro" disabled={enviando} onClick={() => setRevisando(false)}>Voltar</button>
          </div>
        </div>
      ) : <div><button>Revisar lançamento</button></div>}
    </form>
  );
}
