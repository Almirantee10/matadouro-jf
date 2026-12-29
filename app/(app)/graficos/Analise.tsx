"use client";
import { useState } from "react";
import { formatar, Grafico, type Tipo } from "@/components/Grafico";
import { FAIXAS, faixa, type Titulo } from "@/lib/contas";
import {
  acumulado, agrupar, animaisDe, centavos, CORES, DIAS, diaSemana, FAIXAS_PESO, faixaPeso, MEDIDAS, mesDe, MESES,
  paleta, porEntidade, precoArroba, precoCobrado, CINZA, quilos, type Ab, type Medida, type Serie,
} from "@/lib/graficos";

export type Item = { d: string; c: string; produto: string; q: number; total: number };
export type Entrada = { d: string; valor: number; conta: string; adiantamento: boolean };
type Dados = {
  abates: Ab[]; itens: Item[]; titulos: Titulo[]; entradas: Entrada[]; nomes: [string, string][];
  financeiro: boolean; exportar: boolean; hoje: string;
};

const ABAS = [["geral", "Visão geral"], ["operacional", "Operacional"], ["financeiro", "Financeiro"], ["preco", "Preço da arroba"], ["subprodutos", "Serviços e subprodutos"], ["montar", "Montar gráfico"]] as const;
type Aba = (typeof ABAS)[number][0];
const VERDE = CORES[0], AZUL = CORES[1], AMBAR = CORES[2];
const total = <T,>(l: T[], f: (x: T) => number) => centavos(l.reduce((s, x) => s + f(x), 0));

export function Analise(dados: Dados) {
  const { financeiro: fin, exportar, hoje } = dados;
  const nomes = new Map(dados.nomes);
  const anos = [...new Set([...dados.abates, ...dados.itens].map((x) => x.d.slice(0, 4)))].sort().reverse();
  const [aba, setAba] = useState<Aba>("geral");
  const [ano, setAno] = useState(anos.includes(hoje.slice(0, 4)) ? hoje.slice(0, 4) : anos[0] ?? hoje.slice(0, 4));
  const [de, setDe] = useState(0);
  const [ate, setAte] = useState(11);
  const [cliente, setCliente] = useState("");
  const [medida, setMedida] = useState<Medida>(fin ? "faturamento" : "animais");
  const [por, setPor] = useState<"mes" | "tri" | "cliente" | "dia">("mes");

  // A cor de cada cliente vem do total de todos os tempos, então não muda com o filtro.
  const peso = new Map<string, number>();
  for (const a of dados.abates) peso.set(a.c, (peso.get(a.c) ?? 0) + a.p);
  for (const i of dados.itens) if (!peso.has(i.c)) peso.set(i.c, 0);
  for (const t of dados.titulos) if (!peso.has(t.cliente_id)) peso.set(t.cliente_id, 0);
  const cores = paleta([...peso.keys()].sort((a, b) => peso.get(b)! - peso.get(a)! || a.localeCompare(b)));

  const ini = Math.min(de, ate), fim = Math.max(de, ate);
  const noFiltro = (d: string, c: string) => d.startsWith(ano) && mesDe(d) >= ini && mesDe(d) <= fim && (!cliente || c === cliente);
  const abates = dados.abates.filter((a) => noFiltro(a.d, a.c));
  const itens = dados.itens.filter((i) => noFiltro(i.d, i.c));
  const titulos = dados.titulos.filter((t) => noFiltro(t.data, t.cliente_id));
  const entradas = dados.entradas;
  const meses = MESES.slice(ini, fim + 1);
  const nm = meses.length;
  const pm = (d: string) => mesDe(d) - ini;
  const clientesVistos = [...cores.keys()].filter((id) => abates.some((a) => a.c === id));

  const porClienteMes = (valor: (l: Ab[]) => number | null) => porEntidade(abates, (a) => a.c, cores, nomes, nm, (a) => pm(a.d), valor);
  const unica = (nome: string, v: (number | null)[], cor = VERDE): Serie[] => [{ nome, cor, v }];
  const mensal = (valor: (l: Ab[]) => number | null) => agrupar(abates, nm, (a) => pm(a.d)).map((g) => (g.length ? valor(g) : null));
  const ranking = (valor: (l: Ab[]) => number | null) => ({
    rotulos: clientesVistos.map((id) => nomes.get(id) ?? "?"),
    cores: clientesVistos.map((id) => cores.get(id)!),
    valores: clientesVistos.map((id) => valor(abates.filter((a) => a.c === id))),
  });
  const semana = (nome: string) => unica(nome, agrupar(abates, 7, (a) => diaSemana(a.d)).map(animaisDe));
  const base = { exportar };

  const kpi = (rotulo: string, valor: string) => <div className="cartao" key={rotulo}><span className="nota">{rotulo}</span><span className="kpi">{valor}</span></div>;
  const kg = quilos(abates), an = animaisDe(abates);
  const fatAbates = total(abates, (a) => a.v), fatVendas = total(itens, (i) => i.total);
  const preco = precoArroba(abates);

  let kpis: React.ReactNode[] = [];
  let graficos: React.ReactNode = null;

  if (aba === "geral") {
    kpis = [
      kpi("Animais abatidos", formatar(an, "numero")), kpi("Arrobas", formatar(Math.round(kg / 15), "arroba")),
      kpi("Peso médio", an ? formatar(Math.round((kg / an) * 10) / 10, "kg") : "—"),
      ...(fin ? [kpi("Faturamento com abates", formatar(fatAbates, "reais")), kpi("Outras vendas", formatar(fatVendas, "reais")), kpi("Em aberto", formatar(total(titulos, (t) => Number(t.falta)), "reais"))] : []),
    ];
    const med = MEDIDAS[medida];
    const r = ranking(med.de);
    const dias = agrupar(abates, 7, (a) => diaSemana(a.d)).map((g) => (g.length ? med.de(g) : null));
    graficos = <>
      <Grafico {...base} largo titulo={`${med.nome} por mês`} nota="Por cliente" rotulos={meses} series={porClienteMes(med.de)} formato={med.formato} semTotal={med.media}
        tipos={med.media ? ["linha", "barras", "tabela"] : ["empilhado", "barras", "linha", "rosca", "calor", "tabela"]} />
      <Grafico {...base} titulo={`${med.nome} por cliente`} rotulos={r.rotulos} cores={r.cores} series={unica(med.nome, r.valores)} formato={med.formato} semTotal={med.media} tipos={med.media ? ["horizontal", "tabela"] : ["horizontal", "rosca", "tabela"]} />
      <Grafico {...base} titulo={`${med.nome} por dia da semana`} rotulos={DIAS} series={unica(med.nome, dias)} formato={med.formato} semTotal={med.media} tipos={["barras", "horizontal", "tabela"]} />
    </>;
  } else if (aba === "operacional") {
    const inteiros = abates.filter((a) => !a.banda);
    kpis = [
      kpi("Animais", formatar(an, "numero")), kpi("Carne pesada", formatar(Math.round(kg), "kg")), kpi("Arrobas", formatar(Math.round(kg / 15), "arroba")),
      kpi("Média por mês", formatar(Math.round((an / Math.max(1, mensal(animaisDe).filter(Boolean).length)) * 10) / 10, "numero")),
      kpi("Peso médio", an ? formatar(Math.round((kg / an) * 10) / 10, "kg") : "—"),
    ];
    const r = ranking(animaisDe);
    const sexos = [["F", "Fêmeas"], ["M", "Machos"], [null, "Sem informação"]] as const;
    graficos = <>
      <Grafico {...base} titulo="Animais abatidos por mês" nota="Uma banda conta como meio animal" rotulos={meses} series={porClienteMes(animaisDe)} tipos={["empilhado", "barras", "linha", "tabela"]} />
      <Grafico {...base} titulo="Participação nos abates" rotulos={r.rotulos} cores={r.cores} series={unica("Animais", r.valores)} tipos={["rosca", "horizontal", "tabela"]} />
      <Grafico {...base} titulo="Arrobas por mês" nota="Peso em kg dividido por 15" rotulos={meses} series={porClienteMes(MEDIDAS.arrobas.de)} formato="arroba" tipos={["empilhado", "barras", "linha", "tabela"]} />
      <Grafico {...base} titulo="Peso médio por animal" nota="Quilos por carcaça" rotulos={meses} series={porClienteMes(MEDIDAS.peso.de)} formato="kg" semTotal tipos={["linha", "barras", "tabela"]} />
      <Grafico {...base} titulo="Abates por dia da semana" rotulos={DIAS} series={semana("Animais")} tipos={["barras", "horizontal", "tabela"]} />
      <Grafico {...base} titulo="Distribuição de peso" nota="Animais inteiros por faixa de peso em kg" rotulos={FAIXAS_PESO} series={unica("Animais", agrupar(inteiros, 7, (a) => faixaPeso(a.p)).map((g) => g.length))} tipos={["barras", "horizontal", "tabela"]} />
      <Grafico {...base} largo titulo="Intensidade por cliente e mês" nota="Animais abatidos" rotulos={meses} series={porClienteMes(animaisDe)} tipos={["calor", "tabela"]} />
      <Grafico {...base} titulo="Inteiros e bandas" nota="Quantidade de lançamentos" rotulos={["Inteiros", "Bandas"]} cores={[VERDE, AMBAR]} series={unica("Lançamentos", [inteiros.length, abates.length - inteiros.length])} tipos={["rosca", "barras", "tabela"]} />
      {abates.some((a) => a.sexo) && <Grafico {...base} titulo="Abates por sexo" rotulos={sexos.map((s) => s[1])} cores={[VERDE, AZUL, "#7D8A83"]} series={unica("Animais", sexos.map(([s]) => animaisDe(abates.filter((a) => a.sexo === s))))} tipos={["rosca", "barras", "tabela"]} />}
    </>;
  } else if (aba === "financeiro") {
    const pagos = titulos.map((t) => Number(t.pago)), faltas = titulos.map((t) => Number(t.falta));
    const faturado = total(titulos, (t) => Number(t.valor));
    kpis = [
      kpi("Faturamento total", formatar(faturado, "reais")), kpi("Média por mês", formatar(centavos(faturado / nm), "reais")),
      kpi("Recebido", formatar(total(pagos, (x) => x), "reais")), kpi("Em aberto", formatar(total(faltas, (x) => x), "reais")),
      kpi("Vencido", formatar(total(titulos.filter((t) => t.vencimento < hoje), (t) => Number(t.falta)), "reais")),
    ];
    const tmes = agrupar(titulos, nm, (t) => pm(t.data));
    const porTipo = (tipo: Titulo["tipo"]) => tmes.map((g) => total(g.filter((t) => t.tipo === tipo), (t) => Number(t.valor)));
    const devedores = [...cores.keys()].map((id) => ({ id, v: total(titulos.filter((t) => t.cliente_id === id), (t) => Number(t.falta)) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 10);
    const abertos = titulos.filter((t) => Number(t.falta) > 0);
    const tris = [0, 1, 2, 3].map((q) => total(titulos.filter((t) => Math.floor(mesDe(t.data) / 3) === q), (t) => Number(t.valor)));
    const somaConta = (c: string) => total(entradas.filter((e) => e.conta === c), (e) => e.valor);
    const contas = [...new Set(entradas.map((e) => e.conta))].sort((a, b) => somaConta(b) - somaConta(a));
    const ent = entradas.filter((e) => e.d.startsWith(ano) && mesDe(e.d) >= ini && mesDe(e.d) <= fim);
    graficos = <>
      <Grafico {...base} largo titulo="Faturamento por mês" nota="Abates e outras vendas" rotulos={meses} series={[{ nome: "Abates", cor: VERDE, v: porTipo("abate") }, { nome: "Outras vendas", cor: AZUL, v: porTipo("venda") }]} formato="reais" tipos={["empilhado", "barras", "linha", "rosca", "tabela"]} />
      <Grafico {...base} titulo="Recebido e em aberto" nota="Pelo mês da venda" rotulos={meses} series={[{ nome: "Recebido", cor: VERDE, v: tmes.map((g) => total(g, (t) => Number(t.pago))) }, { nome: "Em aberto", cor: AMBAR, v: tmes.map((g) => total(g, (t) => Number(t.falta))) }]} formato="reais" tipos={["empilhado", "barras", "linha", "rosca", "tabela"]} />
      <Grafico {...base} titulo="Faturamento acumulado" rotulos={meses} series={unica("Acumulado", acumulado(tmes.map((g) => total(g, (t) => Number(t.valor)))))} formato="reais" semTotal tipos={["linha", "barras", "tabela"]} />
      <Grafico {...base} titulo="Contas em aberto por vencimento" rotulos={[...FAIXAS]} series={unica("Em aberto", FAIXAS.map((f) => total(abertos.filter((t) => faixa(t.vencimento, hoje) === f), (t) => Number(t.falta))), AMBAR)} formato="reais" tipos={["horizontal", "rosca", "tabela"]} />
      <Grafico {...base} titulo="Maiores devedores" nota="Saldo em aberto por cliente" rotulos={devedores.map((d) => nomes.get(d.id) ?? "?")} cores={devedores.map((d) => cores.get(d.id)!)} series={unica("Em aberto", devedores.map((d) => d.v), AMBAR)} formato="reais" tipos={["horizontal", "tabela"]} />
      <Grafico {...base} titulo="Faturamento por trimestre" rotulos={["1º tri", "2º tri", "3º tri", "4º tri"]} series={unica("Faturamento", tris)} formato="reais" tipos={["barras", "linha", "tabela"]} />
      <Grafico {...base} titulo="Recebimentos por conta" nota="Recebimentos e adiantamentos registrados no sistema ou marcados na planilha. Não filtra por cliente." rotulos={contas} series={unica("Recebido", contas.map((c) => total(ent.filter((e) => e.conta === c), (e) => e.valor)))} formato="reais" tipos={["horizontal", "rosca", "tabela"]} />
      {ent.some((e) => e.adiantamento) && <Grafico {...base} titulo="Adiantamentos de clientes" rotulos={meses} series={unica("Adiantamentos", agrupar(ent.filter((e) => e.adiantamento), nm, (e) => pm(e.d)).map((g) => total(g, (e) => e.valor)), AZUL)} formato="reais" tipos={["barras", "linha", "tabela"]} />}
    </>;
  } else if (aba === "preco") {
    const agro = precoArroba(abates, "pa");
    const ganho = (l: Ab[]) => total(l.filter((a) => a.va), (a) => a.v - a.va);
    // A diferença compara os mesmos lançamentos: os que têm os dois preços.
    const dif = (l: Ab[]) => { const dois = l.filter((x) => x.pc != null && x.pa != null); const c = precoArroba(dois, "pc"), a = precoArroba(dois, "pa"); return c != null && a != null ? centavos(c - a) : null; };
    const media = (campo: "pc" | "pa") => (l: Ab[]) => { const v = precoArroba(l, campo); return v == null ? null : centavos(v); };
    kpis = [
      kpi("Preço médio a terceiros", formatar(preco == null ? null : centavos(preco), "reais")), kpi("Preço médio Agro JF", formatar(agro == null ? null : centavos(agro), "reais")),
      kpi("Diferença por arroba", formatar(dif(abates), "reais")), kpi("Ganho na venda a terceiros", formatar(ganho(abates), "reais")),
    ];
    const r = ranking(precoCobrado);
    graficos = <>
      <Grafico {...base} largo titulo="Preço médio da arroba por mês" nota="Reais por arroba" rotulos={meses} series={[{ nome: "Terceiros", cor: VERDE, v: mensal(media("pc")) }, { nome: "Agro JF", cor: AZUL, v: mensal(media("pa")) }]} formato="reais" semTotal tipos={["linha", "barras", "tabela"]} />
      <Grafico {...base} titulo="Ganho na venda a terceiros" nota="Diferença sobre o preço Agro JF" rotulos={meses} series={unica("Ganho", mensal(ganho))} formato="reais" tipos={["barras", "linha", "tabela"]} />
      <Grafico {...base} titulo="Preço médio por cliente" nota="Valor cobrado ÷ arrobas, com a média geral" rotulos={[...r.rotulos, "Média geral"]} cores={[...r.cores, CINZA]} series={unica("Preço da arroba", [...r.valores, precoCobrado(abates)])} formato="reais" semTotal tipos={["horizontal", "tabela"]} />
      <Grafico {...base} titulo="Diferença por arroba" nota="Preço de terceiros menos preço Agro JF" rotulos={meses} series={unica("Diferença", mensal(dif))} formato="reais" semTotal tipos={["barras", "linha", "tabela"]} />
      <Grafico {...base} titulo="Arrobas vendidas por mês" nota="Volume que acompanhou o preço" rotulos={meses} series={unica("Arrobas", mensal((l) => Math.round(quilos(l) / 15)))} formato="arroba" tipos={["barras", "linha", "tabela"]} />
    </>;
  } else if (aba === "subprodutos") {
    const produtos = [...new Set(itens.map((i) => i.produto))].map((p) => ({ p, v: total(itens.filter((i) => i.produto === p), (i) => i.total) })).sort((a, b) => b.v - a.v);
    const de_ = (p: string) => itens.filter((i) => i.produto === p);
    const qtd = (p: string) => agrupar(de_(p), nm, (i) => pm(i.d)).map((g) => total(g, (i) => i.q));
    const couros = de_("Couro").sort((a, b) => a.d.localeCompare(b.d));
    const cargas = couros.map((i) => `${i.d.slice(8, 10)}/${i.d.slice(5, 7)}`);
    kpis = [kpi("Receita no período", formatar(fatVendas, "reais")), ...produtos.slice(0, 4).map((x) => kpi(x.p, formatar(x.v, "reais")))];
    graficos = <>
      <Grafico {...base} largo titulo="Receita por serviço e subproduto" nota="Participação no período" rotulos={produtos.map((x) => x.p)} series={unica("Receita", produtos.map((x) => x.v))} formato="reais" tipos={["horizontal", "rosca", "tabela"]} />
      <Grafico {...base} titulo="Buchada" nota="Quilos por mês" rotulos={meses} series={unica("Buchada", qtd("Buchada"))} formato="kg" tipos={["barras", "linha", "tabela"]} />
      <Grafico {...base} titulo="Carne de dentro" nota="Quilos por mês" rotulos={meses} series={unica("Carne de dentro", qtd("Carne de dentro"))} formato="kg" tipos={["barras", "linha", "tabela"]} />
      <Grafico {...base} titulo="Couros por carregamento" nota="Peças em cada carga" rotulos={cargas} series={unica("Peças", couros.map((i) => i.q))} tipos={["barras", "tabela"]} />
      <Grafico {...base} titulo="Preço do couro" nota="Reais por peça em cada carga" rotulos={cargas} series={unica("Preço", couros.map((i) => centavos(i.total / i.q)))} formato="reais" semTotal tipos={["linha", "barras", "tabela"]} />
    </>;
  } else {
    const med = MEDIDAS[medida];
    const porque = { mes: "por mês", tri: "por trimestre", cliente: "por cliente", dia: "por dia da semana" }[por];
    const eixo = por === "mes" ? { r: meses, pos: (a: Ab) => pm(a.d) } : por === "tri" ? { r: ["1º tri", "2º tri", "3º tri", "4º tri"], pos: (a: Ab) => Math.floor(mesDe(a.d) / 3) } : { r: DIAS, pos: (a: Ab) => diaSemana(a.d) };
    const r = ranking(med.de);
    const tipos: Tipo[] = med.media ? ["linha", "barras", "tabela"] : ["empilhado", "barras", "linha", "rosca", "horizontal", "calor", "tabela"];
    const periodo = med.de(abates);
    kpis = [kpi(med.media ? "Média do período" : "Total do período", formatar(periodo == null ? null : centavos(periodo), med.formato)), kpi("Lançamentos", formatar(abates.length, "numero"))];
    graficos = por === "cliente"
      ? <Grafico {...base} largo key="cli" titulo={`${med.nome} ${porque}`} rotulos={r.rotulos} cores={r.cores} series={unica(med.nome, r.valores)} formato={med.formato} semTotal={med.media} tipos={med.media ? ["barras", "horizontal", "tabela"] : ["barras", "horizontal", "rosca", "tabela"]} />
      : <Grafico {...base} largo key="eixo" titulo={`${med.nome} ${porque}`} rotulos={eixo.r} series={porEntidade(abates, (a) => a.c, cores, nomes, eixo.r.length, eixo.pos, med.de)} formato={med.formato} semTotal={med.media} tipos={tipos} />;
  }

  const medidas = (Object.keys(MEDIDAS) as Medida[]).filter((m) => fin || (m !== "faturamento" && m !== "preco"));
  const abas = ABAS.filter(([k]) => fin || ["geral", "operacional", "montar"].includes(k));
  const botao = <T extends string>(valor: T, atual: T, muda: (v: T) => void, rotulo: string) =>
    <button type="button" key={valor} aria-pressed={valor === atual} className={valor === atual ? "pequeno" : "pequeno claro"} onClick={() => muda(valor)}>{rotulo}</button>;

  return (
    <>
      <div className="topo"><h1>Gráficos</h1><button type="button" className="claro sem-impressao" onClick={() => window.print()}>Imprimir ou salvar PDF</button></div>
      <nav className="acoes sem-impressao" aria-label="Áreas">{abas.map(([k, n]) => botao<Aba>(k, aba, setAba, n))}</nav>
      <div className="cartao grade filtros sem-impressao">
        <label>Ano<select value={ano} onChange={(e) => setAno(e.target.value)}>{anos.map((a) => <option key={a}>{a}</option>)}</select></label>
        <label>De<select value={de} onChange={(e) => setDe(Number(e.target.value))}>{MESES.map((m, i) => <option key={m} value={i}>{m}</option>)}</select></label>
        <label>Até<select value={ate} onChange={(e) => setAte(Number(e.target.value))}>{MESES.map((m, i) => <option key={m} value={i}>{m}</option>)}</select></label>
        <label>Cliente<select value={cliente} onChange={(e) => setCliente(e.target.value)}><option value="">Todos</option>{[...cores.keys()].sort((a, b) => (nomes.get(a) ?? "").localeCompare(nomes.get(b) ?? "")).map((id) => <option key={id} value={id}>{nomes.get(id)}</option>)}</select></label>
      </div>
      <p className="nota so-impressao">{ABAS.find((a) => a[0] === aba)![1]} · {meses[0]} a {meses.at(-1)} de {ano} · {cliente ? nomes.get(cliente) : "todos os clientes"}</p>
      <div className="grade kpis">{kpis}</div>
      {(aba === "geral" || aba === "montar") && (
        <div className="acoes sem-impressao"><span className="nota">Ver em</span>{medidas.map((m) => botao<Medida>(m, medida, setMedida, MEDIDAS[m].nome))}</div>
      )}
      {aba === "montar" && (
        <div className="acoes sem-impressao"><span className="nota">Agrupar por</span>{([["mes", "Mês"], ["tri", "Trimestre"], ["cliente", "Cliente"], ["dia", "Dia da semana"]] as const).map(([k, n]) => botao<typeof por>(k, por, setPor, n))}</div>
      )}
      <div className="duas" key={aba}>{graficos}</div>
    </>
  );
}
