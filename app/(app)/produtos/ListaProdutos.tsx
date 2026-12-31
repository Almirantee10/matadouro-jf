"use client";
import { useState, useTransition } from "react";
import { avisar } from "@/components/Aviso";
import { Formulario } from "@/components/Formulario";
import { Moeda } from "@/components/Moeda";
import type { Produto } from "@/lib/dados";
import { lerNumero, numero } from "@/lib/format";
import { ativarProduto, criarProduto, salvarPrecoProduto } from "./actions";

const UNIDADES = ["kg", "@", "cabeça", "L", "un"];

function Linha({ p }: { p: Produto }) {
  const [preco, setPreco] = useState(numero(p.preco, 2));
  const [unidade, setUnidade] = useState(p.unidade);
  const [enviando, iniciar] = useTransition();
  const salvar = () => {
    const n = lerNumero(preco);
    if (n == null || n < 0) return avisar("Preço inválido.", "erro");
    iniciar(async () => { await salvarPrecoProduto(p.id, n, unidade); avisar("Preço atualizado."); });
  };
  return (
    <tr>
      <td className="titulo-cartao">{p.nome}</td>
      <td data-rotulo="Unidade">{p.tipo === "arroba" ? "arroba" : (
        <select aria-label={`Unidade de ${p.nome}`} value={unidade} onChange={(e) => setUnidade(e.target.value)}>
          {UNIDADES.map((u) => <option key={u}>{u}</option>)}
        </select>
      )}</td>
      <td data-rotulo="Preço (R$)"><Moeda aria-label={`Preço de ${p.nome}`} value={preco} onChange={(e) => setPreco(e.target.value)} /></td>
      <td data-rotulo="Situação"><span className={p.ativo ? "etiqueta" : "etiqueta pendente"}>{p.ativo ? "Ativo" : "Desativado"}</span></td>
      <td className="acoes-cartao">
        <button type="button" className="claro pequeno" disabled={enviando} onClick={salvar}>Salvar</button>
        <button type="button" className={p.ativo ? "perigo pequeno" : "claro pequeno"} disabled={enviando}
          onClick={() => iniciar(async () => { await ativarProduto(p.id, !p.ativo); avisar(p.ativo ? "Produto desativado." : "Produto ativado."); })}>
          {p.ativo ? "Desativar" : "Ativar"}
        </button>
      </td>
    </tr>
  );
}

export function ListaProdutos({ produtos, cria }: { produtos: Produto[]; cria: boolean }) {
  const arroba = produtos.filter((p) => p.tipo === "arroba");
  const subprodutos = produtos.filter((p) => p.tipo === "subproduto");
  return (
    <>
      <section className="cartao">
        <h2>Arroba</h2>
        <p className="nota">Esse é o preço que entra pronto em "Lançar abate e venda"; pode trocar na hora do lançamento, se for diferente.</p>
        <div className="rolagem">
          <table className="cartoes">
            <thead><tr><th>Produto</th><th>Unidade</th><th>Preço (R$)</th><th>Situação</th><th /></tr></thead>
            <tbody>{arroba.map((p) => <Linha key={p.id} p={p} />)}</tbody>
          </table>
        </div>
      </section>
      <section className="cartao">
        <h2>Subprodutos</h2>
        <p className="nota">Esses preços entram prontos em "Lançar subprodutos" e nos itens da venda do abate; pode trocar na hora do lançamento, se for diferente.</p>
        <div className="rolagem">
          <table className="cartoes">
            <thead><tr><th>Produto</th><th>Unidade</th><th>Preço (R$)</th><th>Situação</th><th /></tr></thead>
            <tbody>{subprodutos.map((p) => <Linha key={p.id} p={p} />)}</tbody>
          </table>
        </div>
        {!subprodutos.length && <p className="nota">Nenhum subproduto cadastrado.</p>}
      </section>
      {cria && <Formulario acao={criarProduto} botao="Cadastrar produto" limpar>
        <h2>Novo subproduto</h2>
        <div className="grade">
          <label>Nome<input name="nome" required maxLength={60} placeholder="Ex.: Tripa, Osso" /></label>
          <label>Unidade<select name="unidade" defaultValue="kg">{UNIDADES.map((u) => <option key={u}>{u}</option>)}</select></label>
          <label>Preço (R$)<Moeda name="preco" required /></label>
        </div>
      </Formulario>}
    </>
  );
}
