"use client";
import { SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { Grafico, type Formato } from "@/components/Grafico";

export type Visao = { id: string; nome: string; formato: Formato; media?: boolean; v: (number | null)[] };

/** Gráficos de um cliente: um filtro recolhível escolhe o que aparece, cada medida no seu próprio gráfico. */
export function GraficosCliente({ cliente, cor, rotulos, visoes }: { cliente: string; cor: string; rotulos: string[]; visoes: Visao[] }) {
  const chave = `graficos:${cliente}`;
  const [marcadas, setMarcadas] = useState<string[]>([visoes[0].id]);
  // A escolha de cada cliente fica guardada no aparelho.
  useEffect(() => {
    try { const g = JSON.parse(localStorage.getItem(chave) ?? "null"); if (Array.isArray(g)) setMarcadas(g); } catch {}
  }, [chave]);
  const alternar = (id: string) => {
    const nova = marcadas.includes(id) ? marcadas.filter((m) => m !== id) : [...marcadas, id];
    setMarcadas(nova);
    localStorage.setItem(chave, JSON.stringify(nova));
  };
  const escolhidas = visoes.filter((x) => marcadas.includes(x.id));

  return (
    <div className="graficos-cliente">
      <details className="escolha">
        <summary><SlidersHorizontal size={15} aria-hidden /><span>O que aparece no gráfico: <b>{escolhidas.map((x) => x.nome).join(", ") || "nada"}</b></span></summary>
        <div>{visoes.map((x) => <label className="linha" key={x.id}><input type="checkbox" checked={marcadas.includes(x.id)} onChange={() => alternar(x.id)} />{x.nome}</label>)}</div>
      </details>
      {escolhidas.map((x) => <Grafico key={x.id} titulo={`${x.nome} por mês`} rotulos={rotulos} series={[{ nome: x.nome, cor, v: x.v }]} formato={x.formato} semTotal={x.media} tipos={[x.media ? "linha" : "barras"]} />)}
      {!escolhidas.length && <p className="nota">Marque ao menos um item no filtro.</p>}
    </div>
  );
}
