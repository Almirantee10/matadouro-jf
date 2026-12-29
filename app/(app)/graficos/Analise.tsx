"use client";
import { useEffect, useState } from "react";
import { Grafico, type Formato, type Tipo } from "@/components/Grafico";
import type { Titulo } from "@/lib/contas";
import { agrupar, centavos, DIAS, diaSemana, MEDIDAS, mesDe, MESES, paleta, porEntidade, type Ab, type Medida, type Serie } from "@/lib/graficos";

export type Item = { d: string; c: string; produto: string; q: number; un: string; total: number };
type Dados = { abates: Ab[]; itens: Item[]; titulos: Titulo[]; nomes: [string, string][]; financeiro: boolean; exportar: boolean; hoje: string };

type Linha = { d: string; c: string };
type Opcao = { id: string; nome: string; grupo: string; formato: Formato; media?: boolean; linhas: Linha[]; de: (l: Linha[]) => number | null };
const opcao = <T extends Linha>(id: string, grupo: string, nome: string, formato: Formato, linhas: T[], de: (l: T[]) => number | null, media?: boolean): Opcao =>
  ({ id, grupo, nome, formato, linhas, de: de as Opcao["de"], media });
const soma = <T,>(l: T[], f: (x: T) => number) => centavos(l.reduce((s, x) => s + f(x), 0));

const EIXOS = { mes: "Mês", tri: "Trimestre", cliente: "Cliente", dia: "Dia da semana" } as const;
const FORMAS = { barras: "Barras", linha: "Linha", rosca: "Rosca", horizontal: "Deitadas", tabela: "Tabela" } as const;
type Escolha = { marcadas: string[]; por: keyof typeof EIXOS; forma: keyof typeof FORMAS; dividir: boolean };
const INICIAL: Escolha = { marcadas: [], por: "mes", forma: "barras", dividir: false };
const CHAVE = "montar-grafico";

export function Analise({ abates: todosAbates, itens: todosItens, titulos: todosTitulos, nomes: listaNomes, financeiro: fin, exportar, hoje }: Dados) {
  const nomes = new Map(listaNomes);
  const anos = [...new Set([...todosAbates, ...todosItens].map((x) => x.d.slice(0, 4)))].sort().reverse();
  const [ano, setAno] = useState(anos.includes(hoje.slice(0, 4)) ? hoje.slice(0, 4) : anos[0] ?? hoje.slice(0, 4));
  const [de, setDe] = useState(0);
  const [ate, setAte] = useState(11);
  const [cliente, setCliente] = useState("");
  const [e, setE] = useState<Escolha>(INICIAL);
  // A montagem fica guardada no aparelho.
  useEffect(() => {
    try { const g = JSON.parse(localStorage.getItem(CHAVE) ?? "null"); if (Array.isArray(g?.marcadas)) setE({ ...INICIAL, ...g }); } catch {}
  }, []);
  const muda = (parte: Partial<Escolha>) => { const nova = { ...e, ...parte }; setE(nova); localStorage.setItem(CHAVE, JSON.stringify(nova)); };

  // A cor de cada cliente vem do total de todos os tempos, então não muda com o filtro.
  const peso = new Map<string, number>();
  for (const a of todosAbates) peso.set(a.c, (peso.get(a.c) ?? 0) + a.p);
  for (const i of todosItens) if (!peso.has(i.c)) peso.set(i.c, 0);
  const cores = paleta([...peso.keys()].sort((a, b) => peso.get(b)! - peso.get(a)! || a.localeCompare(b)));

  const ini = Math.min(de, ate), fim = Math.max(de, ate);
  const noFiltro = (d: string, c: string) => d.startsWith(ano) && mesDe(d) >= ini && mesDe(d) <= fim && (!cliente || c === cliente);
  const abates = todosAbates.filter((a) => noFiltro(a.d, a.c));
  const itens = todosItens.filter((i) => noFiltro(i.d, i.c));
  const titulos = todosTitulos.filter((t) => noFiltro(t.data, t.cliente_id)).map((t) => ({ d: t.data, c: t.cliente_id, pago: Number(t.pago), falta: Number(t.falta) }));

  const medidas = (Object.keys(MEDIDAS) as Medida[]).filter((m) => fin || (m !== "faturamento" && m !== "preco"))
    .map((m) => opcao(m, m === "faturamento" || m === "preco" ? "Dinheiro" : "Abate", MEDIDAS[m].nome, MEDIDAS[m].formato, abates, MEDIDAS[m].de, MEDIDAS[m].media));
  const opcoes: Opcao[] = [
    ...medidas,
    ...(fin ? [
      opcao("recebido", "Dinheiro", "Recebido", "reais", titulos, (l) => soma(l, (t) => t.pago)),
      opcao("aberto", "Dinheiro", "Em aberto", "reais", titulos, (l) => soma(l, (t) => t.falta)),
      opcao("itens", "Dinheiro", "Venda de outros itens", "reais", itens, (l) => soma(l, (i) => i.total)),
      // Cada item vendido (bucho, couro…) vira uma opção, em quantidade.
      ...[...new Set(todosItens.map((i) => i.produto))].sort().map((p) => {
        const kg = todosItens.every((i) => i.produto !== p || i.un === "kg");
        return opcao(`item:${p}`, "Outros itens (quantidade)", p, kg ? "kg" : "numero", itens.filter((i) => i.produto === p), (l) => soma(l, (i) => i.q));
      }),
    ] : []),
  ];
  const grupos = [...new Set(opcoes.map((o) => o.grupo))];
  const marcadas = e.marcadas.map((id) => opcoes.find((o) => o.id === id)).filter((o): o is Opcao => !!o);
  const meses = MESES.slice(ini, fim + 1);

  function grafico(o: Opcao) {
    const titulo = `${o.nome} por ${EIXOS[e.por].toLowerCase()}`;
    const porCliente = e.por === "cliente";
    const vistos = [...cores.keys()].filter((id) => o.linhas.some((x) => x.c === id));
    const eixo = porCliente ? { r: vistos.map((id) => nomes.get(id) ?? "?"), pos: (x: Linha) => vistos.indexOf(x.c) }
      : e.por === "mes" ? { r: meses, pos: (x: Linha) => mesDe(x.d) - ini }
      : e.por === "tri" ? { r: ["1º tri", "2º tri", "3º tri", "4º tri"], pos: (x: Linha) => Math.floor(mesDe(x.d) / 3) }
      : { r: DIAS, pos: (x: Linha) => diaSemana(x.d) };
    const dividir = e.dividir && !porCliente;
    const series: Serie[] = dividir
      ? porEntidade(o.linhas, (x) => x.c, cores, nomes, eixo.r.length, eixo.pos, o.de)
      : [{ nome: o.nome, cor: "#A83240", v: agrupar(o.linhas, eixo.r.length, eixo.pos).map((g) => (g.length ? o.de(g) : null)) }];
    // Média não se soma: não vira rosca nem barra empilhada. Linha entre clientes não faz sentido.
    let forma: Tipo = e.forma;
    if (forma === "rosca" && o.media) forma = "barras";
    if (forma === "linha" && porCliente) forma = "barras";
    if (forma === "barras" && dividir && !o.media) forma = "empilhado";
    return <Grafico key={`${o.id}-${forma}`} titulo={titulo} rotulos={eixo.r} series={series} cores={porCliente ? vistos.map((id) => cores.get(id)!) : undefined}
      formato={o.formato} semTotal={o.media} tipos={[forma]} exportar={exportar} />;
  }

  const botao = (ativo: boolean, chave: string, rotulo: string, ao: () => void) =>
    <button type="button" key={chave} aria-pressed={ativo} className={ativo ? "pequeno" : "pequeno claro"} onClick={ao}>{rotulo}</button>;

  return (
    <>
      <div className="topo"><h1>Montar gráfico</h1>{!!marcadas.length && <button type="button" className="claro sem-impressao" onClick={() => window.print()}>Imprimir ou salvar PDF</button>}</div>
      <div className="cartao grade filtros sem-impressao">
        <label>Ano<select value={ano} onChange={(x) => setAno(x.target.value)}>{anos.map((a) => <option key={a}>{a}</option>)}</select></label>
        <label>De<select value={de} onChange={(x) => setDe(Number(x.target.value))}>{MESES.map((m, i) => <option key={m} value={i}>{m}</option>)}</select></label>
        <label>Até<select value={ate} onChange={(x) => setAte(Number(x.target.value))}>{MESES.map((m, i) => <option key={m} value={i}>{m}</option>)}</select></label>
        <label>Cliente<select value={cliente} onChange={(x) => setCliente(x.target.value)}><option value="">Todos</option>{[...cores.keys()].sort((a, b) => (nomes.get(a) ?? "").localeCompare(nomes.get(b) ?? "")).map((id) => <option key={id} value={id}>{nomes.get(id)}</option>)}</select></label>
      </div>
      <div className="cartao montagem sem-impressao">
        <h2>1. O que você quer ver</h2>
        {grupos.map((g) => <div key={g}><p className="nota">{g}</p><div className="acoes">{opcoes.filter((o) => o.grupo === g).map((o) =>
          botao(e.marcadas.includes(o.id), o.id, o.nome, () => muda({ marcadas: e.marcadas.includes(o.id) ? e.marcadas.filter((m) => m !== o.id) : [...e.marcadas, o.id] })))}</div></div>)}
        <h2>2. Separar por</h2>
        <div className="acoes">{(Object.keys(EIXOS) as Escolha["por"][]).map((k) => botao(e.por === k, k, EIXOS[k], () => muda({ por: k })))}</div>
        {e.por !== "cliente" && <label className="linha"><input type="checkbox" checked={e.dividir} onChange={(x) => muda({ dividir: x.target.checked })} />Mostrar cada cliente com uma cor</label>}
        <h2>3. Tipo de gráfico</h2>
        <div className="acoes">{(Object.keys(FORMAS) as Escolha["forma"][]).map((k) => botao(e.forma === k, k, FORMAS[k], () => muda({ forma: k })))}</div>
        {!!e.marcadas.length && <div><button type="button" className="claro pequeno" onClick={() => muda(INICIAL)}>Limpar tudo</button></div>}
      </div>
      {marcadas.length ? <div className="duas">{marcadas.map(grafico)}</div> : <p className="cartao nota">Toque em um item do passo 1 e o gráfico aparece aqui.</p>}
    </>
  );
}
