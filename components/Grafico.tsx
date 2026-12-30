"use client";
import { useEffect, useState } from "react";
import { numero, reais } from "@/lib/format";
import { CORES, type Serie } from "@/lib/graficos";

export type Tipo = "area" | "empilhado" | "barras" | "linha" | "horizontal" | "rosca" | "pizza" | "calor" | "tabela";
export type Formato = "reais" | "numero" | "kg" | "arroba" | "un";
const NOMES: Record<Tipo, string> = { area: "Área", empilhado: "Empilhadas", barras: "Barras", linha: "Linha", horizontal: "Deitadas", rosca: "Rosca", pizza: "Pizza", calor: "Mapa de calor", tabela: "Tabela" };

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
  /** Chamado ao tocar numa barra, fatia ou mês (ex.: filtrar uma tabela). */
  aoTocar?: (indice: number) => void;
};

export function Grafico({ titulo, nota, rotulos, series: todas, tipos, formato = "numero", cores, semTotal, exportar, largo, aoTocar }: Props) {
  const [escolhido, setTipo] = useState<Tipo>(tipos[0]);
  const [ponto, setPonto] = useState<number | null>(null);
  const [cheio, setCheio] = useState(false);
  const [ocultas, setOcultas] = useState<string[]>([]);
  const tipo = tipos.includes(escolhido) ? escolhido : tipos[0];
  // Tocar na legenda esconde ou mostra um cliente.
  const visiveis = todas.filter((s) => !ocultas.includes(s.nome));
  const series = visiveis.length ? visiveis : todas;
  const temDados = todas.some((s) => s.v.some((x) => x));

  // Ampliado: ocupa a tela, trava a rolagem de trás e fecha com Esc.
  useEffect(() => {
    if (!cheio) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setCheio(false);
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", tecla);
    return () => { document.body.style.overflow = ""; window.removeEventListener("keydown", tecla); };
  }, [cheio]);
  const corDe = (s: Serie, i: number) => (series.length === 1 && cores ? cores[i] : s.cor);
  const coluna = (i: number) => series.map((s) => s.v[i] ?? null);
  const todos = series.flatMap((s) => s.v.map((x) => x ?? 0));
  const max = Math.max(1e-9, ...(tipo === "empilhado" ? rotulos.map((_, i) => soma(coluna(i).map((x) => Math.max(0, x ?? 0)))) : todos));
  // Médias e preços em linha não precisam partir do zero; barras sempre partem.
  const positivos = todos.filter((x) => x > 0);
  const emLinha = tipo === "linha" || tipo === "area";
  const min = tipo === "linha" && semTotal && positivos.length ? Math.floor(Math.min(...positivos) * 0.9) : Math.min(0, ...todos);
  const pct = (v: number) => ((v - min) / (max - min)) * 100;

  async function baixar() {
    const { baixarExcel } = await import("@/lib/excel");
    await baixarExcel(titulo.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-"), {
      titulo, colunas: ["Item", ...todas.map((s) => s.nome)],
      formatos: ["texto", ...todas.map(() => (formato === "reais" ? "reais" as const : "numero" as const))],
      linhas: rotulos.map((r, i) => [r, ...todas.map((s) => s.v[i])]),
    });
  }

  // Números sobre o gráfico. Valores grandes em reais saem em milhares ("397"), como no painel impresso.
  const mil = formato === "reais" && !emLinha && max >= 10000 || formato === "reais" && emLinha && max >= 10000;
  const fatia = (v: number) => (mil ? numero(v / 1000, v < 100000 ? 1 : 0) : numero(v, Math.abs(v % 1) > 0.001 ? (formato === "reais" ? 2 : 1) : 0));
  // No cartão: totais das barras e as pontas das linhas. Ampliado: tudo.
  const mostraPonto = (i: number, v: (number | null)[]) => cheio || i === v.findIndex((x) => x) || i === v.reduce<number>((u, x, j) => (x ? j : u), 0);
  const rot = (v: number) => (cheio ? formatar(v, formato) : fatia(v)); // ampliado: número inteiro, em pé
  const emCima = (i: number) => (tipo === "empilhado" ? soma(coluna(i)) : series.length === 1 ? series[0].v[i] ?? 0 : 0);

  const detalhe = (i: number) =>
    `${rotulos[i]}: ` + (series.length === 1 ? formatar(series[0].v[i], formato)
      : series.filter((s) => s.v[i]).map((s) => `${s.nome} ${formatar(s.v[i], formato)}`).join(" · ") + (semTotal ? "" : ` · total ${formatar(soma(coluna(i)), formato)}`));
  const marca = (i: number) => ({ onMouseEnter: () => setPonto(i), onFocus: () => setPonto(i), onClick: () => { setPonto(i); aoTocar?.(i); }, tabIndex: 0, "aria-label": detalhe(i) });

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
        <div key={r} className={ponto === i ? "ativa" : undefined} {...marca(i)}>
          <span>{r}</span>
          <span className="trilho">{series.map((s) => <i key={s.nome} title={`${s.nome}: ${formatar(s.v[i], formato)}`} style={{ width: `${(Math.max(0, s.v[i] ?? 0) / max) * 100}%`, background: corDe(s, i) }} />)}</span>
          <b>{series.map((s) => formatar(s.v[i] ?? 0, formato)).join(" / ")}</b>
        </div>
      ))}</div>
    );
  else if (tipo === "rosca" || tipo === "pizza") {
    const fatias = series.length === 1 ? rotulos.map((n, i) => ({ n, v: series[0].v[i] ?? 0, cor: cores?.[i] ?? CORES[i % CORES.length] }))
      : series.map((s) => ({ n: s.nome, v: soma(s.v), cor: s.cor }));
    const total = soma(fatias.map((f) => f.v));
    let ja = 0;
    // Pizza é a rosca com o traço até o centro: metade do raio, traço da largura do raio.
    const e = tipo === "pizza" ? 0.5 : 1, vao = tipo === "pizza" ? 0 : 0.6;
    corpo = (
      <div className="rosca">
        <svg viewBox="0 0 42 42" role="img" aria-label={titulo}>
          {fatias.filter((f) => f.v > 0).map((f) => {
            const parte = (f.v / total) * 100, inicio = ja;
            ja += parte;
            return <circle key={f.n} className={ponto === fatias.indexOf(f) ? "ativa" : undefined} onClick={() => { setPonto(fatias.indexOf(f)); aoTocar?.(fatias.indexOf(f)); }} r={15.9155 * e} cx="21" cy="21" fill="none" stroke={f.cor} strokeWidth={tipo === "pizza" ? 15.9155 : 6} strokeDasharray={`${Math.max(0, parte - vao) * e} ${(100 - Math.max(0, parte - vao)) * e}`} strokeDashoffset={(25 - inicio) * e}><title>{`${f.n}: ${formatar(f.v, formato)}`}</title></circle>;
          })}
        </svg>
        <ul>{fatias.filter((f) => f.v > 0).map((f) => <li key={f.n} className={ponto === fatias.indexOf(f) ? "ativa" : undefined} onClick={() => { setPonto(fatias.indexOf(f)); aoTocar?.(fatias.indexOf(f)); }}><i style={{ background: f.cor }} />{f.n}<b>{formatar(f.v, formato)}</b><span>{numero((f.v / total) * 100, 1)}%</span></li>)}</ul>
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
              return <td key={r} className={ponto === i ? "ativa" : undefined} onClick={() => setPonto(i)} title={`${s.nome}, ${r}: ${formatar(s.v[i], formato)}`} style={{ background: `rgba(168,50,64,${forca * 0.85})`, color: forca > 0.55 ? "#fff" : undefined }}>{s.v[i] ? curto(s.v[i]!) : ""}</td>;
            })}</tr>
          ))}</tbody>
        </table>
      </div>
    );
  else
    corpo = (
      <div className="rolagem">
        <div className="plot" onMouseLeave={() => !cheio && setPonto(null)} style={{ minWidth: rotulos.length * (tipo === "barras" ? Math.max(24, series.length * 12) : 24) }}>
          {mil && !cheio && <span className="topo-escala">em mil R$</span>}
          {min > 0 && <span className="base-escala">{curto(min)}</span>}
          {emLinha && (
            <svg className="linhas" viewBox={`0 0 ${rotulos.length * 10} 100`} preserveAspectRatio="none" aria-hidden>
              {tipo === "area" && series.map((s) => <path key={"a" + s.nome} className="preenche" style={{ fill: s.cor }} d={`M5 100${s.v.map((x, i) => `L${i * 10 + 5} ${100 - pct(x ?? 0)}`).join("")}L${(s.v.length - 1) * 10 + 5} 100Z`} />)}
              {series.map((s) => <path key={s.nome} stroke={s.cor} d={s.v.map((x, i) => (x == null ? "" : `${s.v[i - 1] == null ? "M" : "L"}${i * 10 + 5} ${100 - pct(x)}`)).join("")} />)}
            </svg>
          )}
          {rotulos.map((r, i) => (
            <div className={ponto === i ? "col ativa" : "col"} key={r} {...marca(i)}>
              <div className="area">
                {emLinha && series.map((s) => s.v[i] != null && <i className="ponto" key={s.nome} style={{ bottom: `${pct(s.v[i]!)}%`, background: s.cor }} />)}
                {emLinha && (series.length <= 2 || cheio) && series.map((s, j) => s.v[i] ? mostraPonto(i, s.v) && <em key={"v" + s.nome} className={`valor na-linha${j ? " abaixo" : ""}`} style={{ bottom: `${pct(s.v[i]!)}%`, color: series.length > 1 ? s.cor : undefined }}>{rot(s.v[i]!)}</em> : null)}
                {tipo === "barras" && <div className="juntas">{series.map((s) => <span key={s.nome}><i style={{ bottom: `${pct(Math.min(0, s.v[i] ?? 0))}%`, height: `${(Math.abs(s.v[i] ?? 0) / (max - min)) * 100}%`, background: corDe(s, i) }} />{cheio && series.length > 1 && !!s.v[i] && <em className="valor de-barra" style={{ bottom: `${pct(Math.max(0, s.v[i]!))}%` }}>{rot(s.v[i]!)}</em>}</span>)}</div>}
                {tipo === "empilhado" && <div className="pilha">{series.map((s) => (s.v[i] ?? 0) > 0 && <i key={s.nome} style={{ height: `${(s.v[i]! / max) * 100}%`, background: corDe(s, i) }}>{cheio && series.length > 1 && s.v[i]! / max > 0.07 && <em>{fatia(s.v[i]!)}</em>}</i>)}</div>}
                {!emLinha && !!emCima(i) && (cheio || rotulos.length <= 13) && <em className={!cheio && rotulos.length > 7 && rot(emCima(i)).length > 5 ? "valor muitos" : "valor"} style={{ bottom: `${pct(Math.max(0, emCima(i)))}%` }}>{rot(emCima(i))}</em>}
              </div>
              <small>{r}</small>
            </div>
          ))}
        </div>
      </div>
    );

  const porColuna = ["barras", "empilhado", "linha", "area", "horizontal", "calor"].includes(tipo);
  const selecionado = ponto != null && ponto < rotulos.length ? ponto : Math.max(0, rotulos.reduce((ultimo, _, i) => (series.some((s) => s.v[i]) ? i : ultimo), 0));
  const passo = (n: number) => setPonto((selecionado + n + rotulos.length) % rotulos.length);

  return (
    <section className={["cartao", largo && "largo", cheio && "cheio"].filter(Boolean).join(" ")} {...(cheio ? { role: "dialog", "aria-modal": true, "aria-label": titulo } : {})}>
      {temDados && tipo !== "tabela" && <table hidden data-grafico={titulo}><thead><tr><th> </th>{series.map((x) => <th key={x.nome}>{x.nome}</th>)}</tr></thead>
        <tbody>{rotulos.map((r, i) => <tr key={r + i}><td>{r}</td>{series.map((x) => <td key={x.nome}>{formatar(x.v[i], formato)}</td>)}</tr>)}</tbody></table>}
      <div className="topo">
        <div><h2>{titulo}</h2>{nota && <p className="nota">{nota}</p>}</div>
        <div className="acoes sem-impressao">
          {tipos.length > 1 && <select className="curto" aria-label={`Formato de ${titulo}`} value={tipo} onChange={(e) => { setTipo(e.target.value as Tipo); setPonto(null); }}>{tipos.map((t) => <option key={t} value={t}>{NOMES[t]}</option>)}</select>}
          {exportar && temDados && <button type="button" className="claro pequeno" onClick={baixar}>Baixar</button>}
          {temDados && <button type="button" className={cheio ? "pequeno" : "claro pequeno"} onClick={(e) => {
            // O gráfico ampliado cresce a partir de onde foi tocado.
            if (!cheio && e.clientX) document.documentElement.style.setProperty("--toque", `${e.clientX}px ${e.clientY}px`);
            setCheio(!cheio);
          }}>{cheio ? "✕ Fechar" : "⤢ Ampliar"}</button>}
        </div>
      </div>
      {todas.length > 1 && !["tabela", "rosca", "pizza", "calor"].includes(tipo) && (
        <ul className="legenda">{todas.map((s) => (
          <li key={s.nome}><button type="button" aria-pressed={!ocultas.includes(s.nome)} onClick={() => setOcultas(ocultas.includes(s.nome) ? ocultas.filter((n) => n !== s.nome) : [...ocultas, s.nome])}><i style={{ background: s.cor }} />{s.nome}</button></li>
        ))}</ul>
      )}
      {corpo}
      {temDados && !cheio && ["barras", "empilhado", "linha", "area"].includes(tipo) && <p className="nota leitura" aria-live="polite">{ponto == null || ponto >= rotulos.length ? "Toque para ver os valores." : detalhe(ponto)}</p>}
      {temDados && cheio && porColuna && (
        <div className="detalhe" aria-live="polite">
          <div className="detalhe-topo">
            <button type="button" className="claro pequeno" aria-label="Anterior" onClick={() => passo(-1)}>‹</button>
            <b>{rotulos[selecionado]}</b>
            <button type="button" className="claro pequeno" aria-label="Próximo" onClick={() => passo(1)}>›</button>
          </div>
          <ul>
            {series.map((s, i) => <li key={s.nome}><i style={{ background: series.length === 1 && cores ? cores[selecionado] : s.cor, visibility: series.length > 1 || cores ? "visible" : "hidden" }} />{s.nome}<b>{formatar(s.v[selecionado], formato)}</b></li>)}
            {series.length > 1 && !semTotal && <li className="total">Total<b>{formatar(soma(coluna(selecionado)), formato)}</b></li>}
          </ul>
        </div>
      )}
    </section>
  );
}
