"use client";
import { useState } from "react";
import { ACOES, MODULOS, type Perfil } from "@/lib/permissoes";

const marcado = (nivel: string, acao: string) => (nivel === "editor" ? acao !== "excluir" : acao === "ver");

export function Acessos({ atual }: { atual?: Perfil }) {
  const [nivel, setNivel] = useState<string>(atual?.nivel ?? "editor");
  const [modelo, setModelo] = useState(false);
  return (
    <>
      <div className="grade">
        <label>Nível<select name="nivel" value={nivel} onChange={(e) => { setNivel(e.target.value); setModelo(true); }}>
          <option value="administrador">Administrador (acesso total)</option><option value="editor">Editor</option><option value="visualizador">Visualizador</option>
        </select></label>
        <label className="linha"><input type="checkbox" name="ve_financeiro" defaultChecked={atual?.ve_financeiro} />Pode ver valores financeiros (necessário para Vendas e Contas a receber)</label>
      </div>
      {nivel !== "administrador" && (
        <div className="rolagem" key={modelo ? nivel : "salvo"}>
          <table>
            <thead><tr><th>Módulo</th>{ACOES.map((a) => <th key={a}>{a[0].toUpperCase() + a.slice(1)}</th>)}</tr></thead>
            <tbody>{MODULOS.map((m) => (
              <tr key={m.id}><td>{m.nome}</td>{ACOES.map((a) => (
                <td key={a}>{(m.acoes as readonly string[]).includes(a) &&
                  <input type="checkbox" name={`${m.id}.${a}`} aria-label={`${a} ${m.nome}`}
                    defaultChecked={!modelo && atual ? !!atual.permissoes?.[m.id]?.[a] : marcado(nivel, a)} />}</td>
              ))}</tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
