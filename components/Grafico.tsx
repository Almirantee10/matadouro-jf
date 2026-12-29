"use client";
import { useState } from "react";
import { celulaCsv } from "@/lib/csv";
import { numero, reais } from "@/lib/format";
import { CORES, type Serie } from "@/lib/graficos";

export type Tipo = "empilhado" | "barras" | "linha" | "horizontal" | "rosca" | "calor" | "tabela";
export type Formato = "reais" | "numero" | "kg" | "arroba" | "un";
const NOMES: Record<Tipo, string> = { empilhado: "Empilhadas", barras: "Barras", linha: "Linha", horizontal: "Deitadas", rosca: "Rosca", calor: "Mapa de calor", tabela: "Tabela" };

export function formatar(v: number | null | undefined, f: Formato) {
  if (v == null) return "—";
  if (f === "reais") return reais(v);
  const n = numero(v, Math.abs(v % 1) > 0.001 ? 1 : 0);
  return f === "kg" ? `${n} kg` : f === "arroba" ? `${n} @` : n;
}
const curto = (v: number) => Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(v);
const soma = (l: (number | null)[]) => l.reduce<number>((s, x) => s + (x ?? 0), 0);

export type Props = {
  titulo: string; nota?: string; rotulos: string[]; series: Serie[]; tipos: Tipo[]; formato?: Formato;
  /** Uma cor por rótulo, para gráfico de uma série só (ex.: por cliente). */
  cores?: string[];
  /** Médias e preços não podem ser somados. */
  semTotal?: boolean; exportar?: boolean; largo?: boolean;
};

export function Grafico({ titulo, nota, rotulos, series, tipos, formato = "numero", cores, semTotal, exportar, largo }: Props) {
  const [escolhido, setTipo] = useState<Tipo>(tipos[0]);
  const [ponto, setPonto] = useState<number | null>(null);
  const tipo = tipos.includes(escolhido) ? escolhido : tipos[0];
  const temDados = series.some((s) => s.v.some((x) => x));
  const corDe = (s: Serie, i: number) => (series.length === 1 && cores ? cores[i] : s.cor);
  const coluna = (i: number) => series.map((s) => s.v[i] ?? null);
  const todos = series.flatMap((s) => s.v.map((x) => x ?? 0));
  const max = Math.max(1e-9, ...(tipo === "empilhado" ? rotulos.map((_, i) => soma(coluna(i).map((x) => Math.max(0, x ?? 0)))) : todos));
  // Médias e preços em linha não precisam partir do zero; barras sempre partem.
  const positivos = todos.filter((x) => x > 0);
  const min = tipo === "linha" && semTotal && positivos.length ? Math.floor(Math.min(...positivos) * 0.9) : Math.min(0, ...todos);
  const pct = (v: number) => ((v - min) / (max - min)) * 100;

  function baixar() {
    const linhas = [["", ...series.map((s) => s.nome)], ...rotulos.map((r, i) => [r, ...series.map((s) => (s.v[i] == null ? "" : numero(s.v[i]!, 2)))])];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + linhas.map((l) => l.map(celulaCsv).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    a.download = `${titulo.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-")}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const detalhe = (i: number) =>
    `${rotulos[i]}: ` + (series.length === 1 ? formatar(series[0].v[i], formato)
      : series.filter((s) => s.v[i]).map((s) => `${s.nome} ${formatar(s.v[i], formato)}`).join(" · ") + (semTotal ? "" : ` · total ${formatar(soma(coluna(i)), formato)}`));
  const marca = (i: number) => ({ onMouseEnter: () => setPonto(i), onFocus: () => setPonto(i), onClick: () => setPonto(i), tabIndex: 0, "aria-label": detalhe(i) });

  let corpo: React.ReactNode;
  if (!temDados) corpo = <p className="nota">Sem dados para este filtro.</p>;
  else if (tipo === "tabela")
    corpo = (
      <div className="rolagem tabela-grafico">
        <table>
          <thead><tr><th />{series.map((s) => <th className="num" key={s.nome}>{s.nome}</th>)}{series.length > 1 && !semTotal && <th className="num">Total</th>}</tr></thead>
          <tbody>{rotulos.map((r, i) => (
            <tr key={r}><td>{r}</td>{series.map((s) => <td className="num" key={s.nome}>{formatar(s.v[i], formato)}</td>)}{series.length > 1 && !semTotal && <td className="num"><b>{formatar(soma(coluna(i)), formato)}</b></td>}</tr>
          ))}</tbody>
        </table>
      </div>
    );
  else if (tipo === "horizontal")
    corpo = (
      <div className="deitadas">{rotulos.map((r, i) => (
        <div key={r}>
          <span>{r}</span>
          <span className="trilho">{series.map((s) => <i key={s.nome} title={`${s.nome}: ${formatar(s.v[i], formato)}`} style={{ width: `${(Math.max(0, s.v[i] ?? 0) / max) * 100}%`, background: corDe(s, i) }} />)}</span>
          <b>{series.map((s) => formatar(s.v[i] ?? 0, formato)).join(" / ")}</b>
        </div>
      ))}</div>
    );
  else if (tipo === "rosca") {
    const fatias = series.length === 1 ? rotulos.map((n, i) => ({ n, v: series[0].v[i] ?? 0, cor: cores?.[i] ?? CORES[i % CORES.length] }))
      : series.map((s) => ({ n: s.nome, v: soma(s.v), cor: s.cor }));
    const total = soma(fatias.map((f) => f.v));
    let ja = 0;
    corpo = (
      <div className="rosca">
        <svg viewBox="0 0 42 42" role="img" aria-label={titulo}>
          {fatias.filter((f) => f.v > 0).map((f) => {
            const parte = (f.v / total) * 100, inicio = ja;
            ja += parte;
            return <circle key={f.n} r="15.9155" cx="21" cy="21" fill="none" stroke={f.cor} strokeWidth="6" strokeDasharray={`${Math.max(0, parte - 0.6)} ${100 - Math.max(0, parte - 0.6)}`} strokeDashoffset={25 - inicio}><title>{`${f.n}: ${formatar(f.v, formato)}`}</title></circle>;
          })}
        </svg>
        <ul>{fatias.filter((f) => f.v > 0).map((f) => <li key={f.n}><i style={{ background: f.cor }} />{f.n}<b>{formatar(f.v, formato)}</b><span>{numero((f.v / total) * 100, 1)}%</span></li>)}</ul>
      </div>
    );
  } else if (tipo === "calor")
    corpo = (
      <div className="rolagem">
        <table className="calor">
          <thead><tr><th />{rotulos.map((r) => <th key={r}>{r}</th>)}</tr></thead>
          <tbody>{series.map((s) => (
            <tr key={s.nome}><th>{s.nome}</th>{rotulos.map((r, i) => {
              // Cada linha tem sua própria escala, para o cliente menor também aparecer.
              const forca = (s.v[i] ?? 0) / Math.max(1e-9, ...s.v.map((x) => x ?? 0));
              return <td key={r} title={`${s.nome}, ${r}: ${formatar(s.v[i], formato)}`} style={{ background: `rgba(0,102,51,${forca * 0.85})`, color: forca > 0.55 ? "#fff" : undefined }}>{s.v[i] ? curto(s.v[i]!) : ""}</td>;
            })}</tr>
          ))}</tbody>
        </table>
      </div>
    );
  else
    corpo = (
      <div className="rolagem">
        <div className="plot" onMouseLeave={() => setPonto(null)} style={{ minWidth: rotulos.length * (tipo === "barras" ? Math.max(24, series.length * 12) : 24) }}>
          <span className="topo-escala">{curto(max)}</span>
          {min > 0 && <span className="base-escala">{curto(min)}</span>}
          {tipo === "linha" && (
            <svg className="linhas" viewBox={`0 0 ${rotulos.length * 10} 100`} preserveAspectRatio="none" aria-hidden>
              {series.map((s) => <path key={s.nome} stroke={s.cor} d={s.v.map((x, i) => (x == null ? "" : `${s.v[i - 1] == null ? "M" : "L"}${i * 10 + 5} ${100 - pct(x)}`)).join("")} />)}
            </svg>
          )}
          {rotulos.map((r, i) => (
            <div className={ponto === i ? "col ativa" : "col"} key={r} {...marca(i)}>
              <div className="area">
                {tipo === "linha" && series.map((s) => s.v[i] != null && <i className="ponto" key={s.nome} style={{ bottom: `${pct(s.v[i]!)}%`, background: s.cor }} />)}
                {tipo === "barras" && <div className="juntas">{series.map((s) => <span key={s.nome}><i style={{ bottom: `${pct(Math.min(0, s.v[i] ?? 0))}%`, height: `${(Math.abs(s.v[i] ?? 0) / (max - min)) * 100}%`, background: corDe(s, i) }} /></span>)}</div>}
                {tipo === "empilhado" && <div className="pilha">{series.map((s) => (s.v[i] ?? 0) > 0 && <i key={s.nome} style={{ height: `${(s.v[i]! / max) * 100}%`, background: corDe(s, i) }} />)}</div>}
              </div>
              <small>{r}</small>
            </div>
          ))}
        </div>
      </div>
    );

  return (
    <section className={largo ? "cartao largo" : "cartao"}>
      <div className="topo">
        <div><h2>{titulo}</h2>{nota && <p className="nota">{nota}</p>}</div>
        <div className="acoes sem-impressao">
          {tipos.length > 1 && <select className="curto" aria-label={`Formato de ${titulo}`} value={tipo} onChange={(e) => { setTipo(e.target.value as Tipo); setPonto(null); }}>{tipos.map((t) => <option key={t} value={t}>{NOMES[t]}</option>)}</select>}
          {exportar && temDados && <button type="button" className="claro pequeno" onClick={baixar}>Baixar</button>}
        </div>
      </div>
      {series.length > 1 && !["tabela", "rosca", "calor"].includes(tipo) && <ul className="legenda">{series.map((s) => <li key={s.nome}><i style={{ background: s.cor }} />{s.nome}</li>)}</ul>}
      {corpo}
      {temDados && ["barras", "empilhado", "linha"].includes(tipo) && <p className="nota leitura" aria-live="polite">{ponto == null || ponto >= rotulos.length ? "Toque ou passe o mouse para ver os valores." : detalhe(ponto)}</p>}
    </section>
  );
}
