"use client";
import { ArrowDown, ArrowUp, Search, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Grafico } from "@/components/Grafico";
import { Indicador } from "@/components/Indicador";
import { FormRecebimento } from "@/components/Receber";
import { ATRASOS, atrasoDe, situacao, type Conta, type Recebimento, type Situacao } from "@/lib/contas";
import type { Extrato } from "@/lib/extrato";
import { data, MESES, numero, reais } from "@/lib/format";
import { CORES } from "@/lib/graficos";
import { somarDias } from "@/lib/periodo";

const ABAS = { todas: "Todas", avencer: "A vencer", vencidas: "Vencidas", recebidas: "Recebidas", parciais: "Recebidas parcialmente" } as const;
type Aba = keyof typeof ABAS;
const NA_ABA: Record<Aba, (c: Conta) => boolean> = {
  todas: () => true,
  avencer: (c) => c.falta - c.vencido > 0.004,
  vencidas: (c) => c.vencido > 0,
  recebidas: (c) => c.falta <= 0,
  parciais: (c) => c.falta > 0 && c.pago > 0,
};
const SITUACAO: Record<Situacao, [string, string]> = { recebida: ["Recebida", ""], vencida: ["Vencida", "vencida"], parcial: ["Parcial", "parcial"], avencer: ["A vencer", "avencer"] };
const POR_PAGINA = 25;
type Coluna = "cliente" | "referencia" | "lancamento" | "vencimento" | "valor" | "pago" | "falta";
type Recorte = { rotulo: string; serve: (c: Conta) => boolean };

export function Painel({ extratos, umCliente, saldos, abaInicial, hoje, nomes, contas, base, caixa, recebidoNoPeriodo, recebimentos, telefones, podeReceber, exportar, contasCaixa }: {
  extratos: Extrato[]; umCliente: boolean; saldos: Record<string, { falta: number; original: number }>;
  abaInicial?: string; hoje: string; nomes: Record<string, string>; contas: Conta[];
  base: { valor: number; pago: number; falta: number; vencimento: string }[]; caixa: { data: string; valor: number }[]; recebidoNoPeriodo: number;
  recebimentos: Recebimento[]; telefones: Record<string, string>; podeReceber: boolean; exportar: boolean; contasCaixa: string[];
}) {
  const [aba, setAba] = useState<Aba>(abaInicial && abaInicial in ABAS ? (abaInicial as Aba) : "todas");
  const [busca, setBusca] = useState("");
  const [minimo, setMinimo] = useState("");
  const [venceDe, setVenceDe] = useState("");
  const [venceAte, setVenceAte] = useState("");
  const [recorte, setRecorte] = useState<Recorte | null>(null);
  const [ordem, setOrdem] = useState<{ por: Coluna; desc: boolean }>({ por: "vencimento", desc: false });
  const [pagina, setPagina] = useState(1);
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [aberta, setAberta] = useState<string | null>(null);
  const [porFaixa, setPorFaixa] = useState<"dia" | "semana" | "mes">("semana");
  useEffect(() => setPagina(1), [aba, busca, minimo, venceDe, venceAte, recorte]);

  const soma = <T,>(l: T[], f: (x: T) => number) => Math.round(l.reduce((n, x) => n + f(x), 0) * 100) / 100;
  const nome = (c: Conta) => nomes[c.cliente_id] ?? "Cliente";
  const falta = soma(contas, (c) => c.falta), vencido = soma(contas, (c) => c.vencido);
  const itens = useMemo(() => contas.flatMap((c) => c.itens), [contas]);
  const em7 = soma(itens.filter((i) => i.vencimento >= hoje && i.vencimento <= somarDias(hoje, 7)), (i) => i.falta);
  const jaVenceu = soma(itens.filter((i) => i.vencimento < hoje), (i) => i.valor);
  const inadimplencia = jaVenceu ? (vencido / jaVenceu) * 100 : 0;

  // Mostra a tabela já recortada pelo que foi tocado no gráfico ou cartão.
  const mostrar = (a: Aba, r: Recorte | null = null) => {
    setAba(a); setRecorte(r);
    setTimeout(() => document.getElementById("tabela")?.scrollIntoView({ behavior: "smooth" }));
  };

  // Previsão: o que ainda vai vencer, por dia, semana ou mês.
  const faixas = Array.from({ length: porFaixa === "dia" ? 14 : porFaixa === "semana" ? 8 : 6 }, (_, n) => {
    if (porFaixa === "mes") {
      const d = new Date(Date.UTC(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)) - 1 + n, 1));
      const de = d.toISOString().slice(0, 10), ate = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
      return { de: de < hoje ? hoje : de, ate, rotulo: MESES[d.getUTCMonth()] };
    }
    const passo = porFaixa === "dia" ? 1 : 7;
    const de = somarDias(hoje, n * passo), ate = somarDias(de, passo - 1);
    return { de, ate, rotulo: `${de.slice(8)}/${de.slice(5, 7)}` };
  });
  const previsao = faixas.map((f) => soma(itens.filter((i) => i.vencimento >= f.de && i.vencimento <= f.ate), (i) => i.falta));

  // Previsto x recebido nos últimos 12 meses com movimento.
  const meses = [...new Set([...itens.map((i) => i.vencimento.slice(0, 7)), ...caixa.map((c) => c.data.slice(0, 7))])].filter((m) => m <= hoje.slice(0, 7)).sort().slice(-12);
  const rotuloMes = (m: string) => `${MESES[Number(m.slice(5)) - 1]}/${m.slice(2, 4)}`;

  const baseHoje = [soma(base, (t) => t.pago), soma(base.filter((t) => t.vencimento < hoje), (t) => t.falta), soma(base.filter((t) => t.vencimento >= hoje), (t) => t.falta)];
  const atraso = ATRASOS.map((_, n) => soma(itens.filter((i) => i.falta > 0 && atrasoDe(i.vencimento, hoje) === n), (i) => i.falta));
  const clientes = Object.entries(contas.reduce<Record<string, { falta: number; vencido: number }>>((m, c) => {
    const x = (m[c.cliente_id] ??= { falta: 0, vencido: 0 }); x.falta += c.falta; x.vencido += c.vencido; return m;
  }, {})).filter(([, x]) => x.falta > 0).sort((a, b) => b[1].falta - a[1].falta).slice(0, 10);

  const termo = busca.trim().toLowerCase();
  const lista = contas.filter((c) => NA_ABA[aba](c) && (!recorte || recorte.serve(c))
    && (!minimo || c.falta >= Number(minimo)) && (!venceDe || c.vencimento >= venceDe) && (!venceAte || c.vencimento <= venceAte)
    && (!termo || `${nome(c)} ${c.referencia}`.toLowerCase().includes(termo)))
    .sort((a, b) => {
      const v = (c: Conta) => (ordem.por === "cliente" ? nome(c) : c[ordem.por]);
      const x = v(a), y = v(b);
      return (typeof x === "number" ? x - (y as number) : String(x).localeCompare(String(y))) * (ordem.desc ? -1 : 1);
    });
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  const atual = Math.min(pagina, paginas);
  const naTela = lista.slice((atual - 1) * POR_PAGINA, atual * POR_PAGINA);
  const selecionadas = lista.filter((c) => marcadas.has(c.chave));
  const totalizar = selecionadas.length ? selecionadas : lista;
  const conta = contas.find((c) => c.chave === aberta);
  // Com o detalhe na tela, o relatório segue o que está na lista (busca, abas e marcadas).
  const noRelatorio = new Set(totalizar.map((c) => c.cliente_id));
  const detalhes = extratos.filter((e) => noRelatorio.has(e.cliente_id));
  const extratoDeUm = umCliente && detalhes.length === 1;

  const Th = ({ por, children, num }: { por: Coluna; children: React.ReactNode; num?: boolean }) => (
    <th className={num ? "num" : undefined} aria-sort={ordem.por === por ? (ordem.desc ? "descending" : "ascending") : "none"}>
      <button type="button" className="ordenar" onClick={() => setOrdem({ por, desc: ordem.por === por && !ordem.desc })}>{children}{ordem.por === por && (ordem.desc ? <ArrowDown size={12} /> : <ArrowUp size={12} />)}</button>
    </th>
  );

  return (
    <>
      <div className={extratos.length ? "interno sem-impressao" : "interno"}>
      <div className="grade kpis indicadores seis">
        {([["Saldo a receber", reais(falta), "avencer", "todas", undefined], ["Recebido no período", reais(recebidoNoPeriodo), "ok", "recebidas", undefined],
          ["A vencer", reais(soma(contas, (c) => c.falta) - vencido), "avencer", "avencer", undefined], ["Vencido", reais(vencido), "vencida", "vencidas", undefined],
          ["Vence em 7 dias", reais(em7), "parcial", "avencer", "de hoje até " + data(somarDias(hoje, 7))], ["Inadimplência", `${numero(inadimplencia, 1)}%`, "vencida", "vencidas", "vencido ÷ tudo que já venceu"]] as const).map(([n, v, tom, a, nota]) => (
          <button type="button" key={n} className="sem-moldura" onClick={() => mostrar(a)}><Indicador nome={n} valor={v} tom={tom} nota={nota} /></button>
        ))}
      </div>

      <div className="duas">
        <div className="pilha-grafico">
          <div className="acoes sem-impressao"><span className="nota">Previsão por</span>{(["dia", "semana", "mes"] as const).map((k) => <button type="button" key={k} className={porFaixa === k ? "pequeno" : "claro pequeno"} onClick={() => setPorFaixa(k)}>{k === "dia" ? "Dia" : k === "semana" ? "Semana" : "Mês"}</button>)}</div>
          <Grafico titulo="Previsão de recebimentos" nota="Saldo que ainda vai vencer" rotulos={faixas.map((f) => f.rotulo)} series={[{ nome: "Previsto", cor: CORES[1], v: previsao }]} formato="reais" exportar={exportar} tipos={["barras", "tabela"]}
            aoTocar={(i) => previsao[i] && mostrar("avencer", { rotulo: `vence de ${data(faixas[i].de)} a ${data(faixas[i].ate)}`, serve: (c) => c.itens.some((x) => x.falta > 0 && x.vencimento >= faixas[i].de && x.vencimento <= faixas[i].ate) })} />
        </div>
        <Grafico titulo="Previsto x recebido" nota="Previsto pela data de vencimento; recebido pela data do pagamento" rotulos={meses.map(rotuloMes)} formato="reais" semTotal exportar={exportar} tipos={["barras", "linha", "area", "tabela"]}
          series={[{ nome: "Previsto", cor: CORES[1], v: meses.map((m) => soma(itens.filter((i) => i.vencimento.startsWith(m)), (i) => i.valor)) }, { nome: "Recebido", cor: CORES[0], v: meses.map((m) => soma(caixa.filter((c) => c.data.startsWith(m)), (c) => c.valor)) }]}
          aoTocar={(i) => mostrar("todas", { rotulo: `com vencimento em ${rotuloMes(meses[i])}`, serve: (c) => c.itens.some((x) => x.vencimento.startsWith(meses[i])) })} />
        <Grafico titulo="Distribuição das contas" nota="Base: lançamentos do período escolhido" rotulos={["Recebido", "Vencido", "A vencer"]} cores={["#2E7D4F", "#B3261E", "#2B7FC4"]} series={[{ nome: "Valor", cor: CORES[0], v: baseHoje }]} formato="reais" exportar={exportar} tipos={["rosca", "horizontal", "tabela"]}
          aoTocar={(i) => { const aDe = (["Recebido", "Vencido", "A vencer"] as const).filter((_, n) => baseHoje[n] > 0)[i]; mostrar(aDe === "Vencido" ? "vencidas" : aDe === "A vencer" ? "avencer" : "recebidas"); }} />
        <Grafico titulo="Tempo de atraso" nota="Saldo vencido por faixa de dias" rotulos={ATRASOS.map((a) => a.nome)} series={[{ nome: "Vencido", cor: "#B3261E", v: atraso }]} formato="reais" exportar={exportar} tipos={["barras", "horizontal", "tabela"]}
          aoTocar={(i) => atraso[i] && mostrar("vencidas", { rotulo: `atraso de ${ATRASOS[i].nome.toLowerCase()}`, serve: (c) => c.itens.some((x) => x.falta > 0 && atrasoDe(x.vencimento, hoje) === i) })} />
        <Grafico largo titulo="Clientes com maior saldo" rotulos={clientes.map(([id]) => nomes[id] ?? "Cliente")} formato="reais" semTotal exportar={exportar} tipos={["horizontal", "barras", "tabela"]}
          series={[{ nome: "Em aberto", cor: "#2F7FD1", v: clientes.map(([, x]) => x.falta) }, { nome: "Vencido", cor: "#B3261E", v: clientes.map(([, x]) => x.vencido) }]}
          aoTocar={(i) => mostrar("todas", { rotulo: nomes[clientes[i][0]] ?? "cliente", serve: (c) => c.cliente_id === clientes[i][0] && c.falta > 0 })} />
      </div>
      </div>

      <section className={extratoDeUm ? "cartao sem-impressao" : "cartao"} id="tabela">
        <div className="abas" role="tablist">
          {(Object.keys(ABAS) as Aba[]).map((a) => <button type="button" role="tab" aria-selected={aba === a} key={a} onClick={() => { setAba(a); setRecorte(null); }}>{ABAS[a]} <small>{contas.filter(NA_ABA[a]).length}</small></button>)}
        </div>
        <div className="topo">
          <label className="busca"><Search size={16} aria-hidden /><input aria-label="Pesquisar" placeholder="Pesquisar cliente ou referência" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
        </div>
        <details className="avancados">
          <summary>Filtros avançados</summary>
          <div className="grade filtros">
            <label>Saldo mínimo (R$)<input type="number" min="0" value={minimo} onChange={(e) => setMinimo(e.target.value)} /></label>
            <label>Vence de<input type="date" value={venceDe} onChange={(e) => setVenceDe(e.target.value)} /></label>
            <label>Vence até<input type="date" value={venceAte} onChange={(e) => setVenceAte(e.target.value)} /></label>
          </div>
        </details>
        {recorte && <div><button type="button" className="claro pequeno" onClick={() => setRecorte(null)}>Mostrando: {recorte.rotulo} <X size={14} /></button></div>}
        <p className="totais"><b>{totalizar.length}</b> {selecionadas.length ? "selecionadas" : "contas"} · original {reais(soma(totalizar, (c) => c.valor))} · recebido {reais(soma(totalizar, (c) => c.pago))} · <b>saldo {reais(soma(totalizar, (c) => c.falta))}</b></p>
        <div className="rolagem">
          <table className="cartoes contas" data-pagina>
            <thead><tr>
              <th><input type="checkbox" aria-label="Selecionar a página" checked={naTela.length > 0 && naTela.every((c) => marcadas.has(c.chave))} onChange={(e) => setMarcadas((m) => { const n = new Set(m); naTela.forEach((c) => (e.target.checked ? n.add(c.chave) : n.delete(c.chave))); return n; })} /></th>
              <Th por="cliente">Cliente</Th><Th por="referencia">Mês pendente</Th><Th por="lancamento">Último lançamento</Th><Th por="vencimento">Vencimento</Th><Th por="valor" num>Original</Th><Th por="pago" num>Recebido</Th><Th por="falta" num>Saldo</Th><th>Situação</th><th>Ações</th>
            </tr></thead>
            <tbody>{naTela.map((c) => (
              <tr key={c.chave} onClick={(e) => { if (!(e.target as HTMLElement).closest("input,button,a")) setAberta(c.chave); }}>
                <td className="sel-cartao"><input type="checkbox" aria-label={`Selecionar ${nome(c)}, ${c.referencia}`} checked={marcadas.has(c.chave)} onChange={(e) => setMarcadas((m) => { const n = new Set(m); e.target.checked ? n.add(c.chave) : n.delete(c.chave); return n; })} /></td>
                <td className="titulo-cartao">{nome(c)}</td><td data-rotulo="Mês pendente">{c.referencia}</td><td data-rotulo="Último lançamento">{data(c.lancamento)}</td><td data-rotulo="Vencimento">{data(c.vencimento)}</td>
                <td className="num" data-rotulo="Original">{reais(c.valor)}</td><td className="num" data-rotulo="Recebido">{reais(c.pago)}</td><td className="num" data-rotulo="Saldo"><b>{reais(c.falta)}</b></td>
                <td data-rotulo="Situação"><span className={`etiqueta ${SITUACAO[situacao(c)][1]}`}>{SITUACAO[situacao(c)][0]}</span></td>
                <td><button type="button" className="claro pequeno" onClick={() => setAberta(c.chave)}>{c.falta > 0 && podeReceber ? "Receber" : "Ver"}</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        {!extratoDeUm && <table hidden data-relatorio={`Contas a receber: ${ABAS[aba]}${recorte ? `, ${recorte.rotulo}` : ""}${busca ? `, busca "${busca}"` : ""}`}>
          <thead><tr><th>Cliente</th><th>Mês pendente</th><th>Último lançamento</th><th>Vencimento</th><th>Original</th><th>Recebido</th><th>Saldo</th><th>Situação</th></tr></thead>
          <tbody>{totalizar.map((c) => <tr key={c.chave}><td>{nome(c)}</td><td>{c.referencia}</td><td>{data(c.lancamento)}</td><td>{data(c.vencimento)}</td><td>{reais(c.valor)}</td><td>{reais(c.pago)}</td><td>{reais(c.falta)}</td><td>{SITUACAO[situacao(c)][0]}</td></tr>)}</tbody>
        </table>}
        {lista.length === 0 && <p className="nota">Nenhuma conta neste filtro.</p>}
        {paginas > 1 && <div className="acoes">
          <button type="button" className="claro pequeno" disabled={atual === 1} onClick={() => setPagina(atual - 1)}>Anterior</button>
          <span className="nota">Página {atual} de {paginas}</span>
          <button type="button" className="claro pequeno" disabled={atual === paginas} onClick={() => setPagina(atual + 1)}>Próxima</button>
        </div>}
      </section>

      {detalhes.length > 0 && <section className="cartao extrato">
        <h2>Extrato detalhado</h2>
        <dl className="resumo-baixa">
          <div><dt>{extratoDeUm ? "Cliente" : "Clientes"}</dt><dd>{extratoDeUm ? nomes[detalhes[0].cliente_id] : detalhes.length}</dd></div>
          <div><dt>Saldo a receber</dt><dd>{reais(soma(detalhes, (e) => e.falta))}</dd></div>
        </dl>
        {detalhes.map((e) => {
          const fone = (telefones[e.cliente_id] ?? "").replace(/\D/g, "");
          return (
            <div key={e.cliente_id}>
              <h3>{nomes[e.cliente_id] ?? "Cliente"}</h3>
              {fone.length >= 10 && <p className="sem-impressao"><a className="botao claro pequeno" target="_blank" rel="noreferrer" href={`https://wa.me/${fone.startsWith("55") ? fone : "55" + fone}`}>Abrir conversa no WhatsApp</a></p>}
              <div className="rolagem"><table className="cartoes" data-relatorio={`Extrato: ${nomes[e.cliente_id] ?? "Cliente"}`}>
                <thead><tr><th>Data</th><th>Item</th><th>Brinco</th><th className="num">Peso (kg)</th><th className="num">Quantidade</th><th className="num">Preço</th><th className="num">Valor</th><th className="num">Recebido</th><th className="num">Saldo</th></tr></thead>
                <tbody>
                  {e.linhas.map((l, n) => <tr key={n}><td data-rotulo="Data">{data(l.data)}</td><td className="titulo-cartao">{l.item}</td><td data-rotulo="Brinco">{l.brinco}</td><td className="num" data-rotulo="Peso (kg)">{l.peso == null ? "" : l.peso.toLocaleString("pt-BR")}</td><td className="num" data-rotulo="Quantidade">{l.qtd}</td><td className="num" data-rotulo="Preço">{l.preco}</td><td className="num" data-rotulo="Valor">{reais(l.valor)}</td><td className="num" data-rotulo="Recebido">{l.pago == null ? "" : reais(l.pago)}</td><td className="num" data-rotulo="Saldo">{l.falta == null ? "" : reais(l.falta)}</td></tr>)}
                  <tr className="total"><td></td><td className="titulo-cartao">Total</td><td></td><td className="num" data-rotulo="Peso (kg)">{soma(e.linhas, (l) => l.peso ?? 0).toLocaleString("pt-BR")}</td><td></td><td></td><td className="num" data-rotulo="Valor">{reais(e.valor)}</td><td className="num" data-rotulo="Recebido">{reais(e.pago)}</td><td className="num" data-rotulo="Saldo">{reais(e.falta)}</td></tr>
                </tbody>
              </table></div>
            </div>
          );
        })}
      </section>}

      {conta && <Gaveta key={conta.chave} conta={conta} nome={nome(conta)} fechar={() => setAberta(null)} hoje={hoje} podeReceber={podeReceber} telefone={telefones[conta.cliente_id] ?? ""}
        saldoCliente={saldos[conta.cliente_id]?.falta ?? 0}
        originalCliente={saldos[conta.cliente_id]?.original ?? 0}
        historico={recebimentos.filter((r) => r.cliente_id === conta.cliente_id)} contasCaixa={contasCaixa} />}
    </>
  );
}

function Gaveta({ conta, nome, fechar, hoje, podeReceber, telefone, saldoCliente, originalCliente, historico, contasCaixa }: {
  contasCaixa: string[]; conta: Conta; nome: string; fechar: () => void; hoje: string; podeReceber: boolean; telefone: string; saldoCliente: number; originalCliente: number; historico: Recebimento[];
}) {
  const [receber, setReceber] = useState(false);
  const [sujo, setSujo] = useState(false);
  const sair = () => { if (!sujo || confirm("Há informações não salvas. Fechar mesmo assim?")) fechar(); };
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && sair();
    window.addEventListener("keydown", tecla);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", tecla); document.body.style.overflow = ""; };
  });
  const fone = telefone.replace(/\D/g, "");
  const texto = `Olá! Segue o resumo da sua conta no Matadouro JF (${conta.referencia}): total em aberto de ${reais(conta.falta)}.`;
  return (
    <div className="fundo-gaveta" onClick={(e) => e.target === e.currentTarget && sair()}>
      <aside className="gaveta" role="dialog" aria-modal="true" aria-label={`${nome}, ${conta.referencia}`}>
        <div className="topo"><div><h2>{nome}</h2><p className="nota">{conta.referencia}</p></div><button type="button" className="claro pequeno" onClick={sair} aria-label="Fechar"><X size={16} /></button></div>
        <dl className="resumo-baixa">
          <div><dt>Original</dt><dd>{reais(conta.valor)}</dd></div><div><dt>Recebido</dt><dd>{reais(conta.pago)}</dd></div><div><dt>Saldo</dt><dd>{reais(conta.falta)}</dd></div>
          <div><dt>Vencimento</dt><dd>{data(conta.vencimento)}</dd></div><div><dt>Situação</dt><dd><span className={`etiqueta ${SITUACAO[situacao(conta)][1]}`}>{SITUACAO[situacao(conta)][0]}</span></dd></div><div><dt>Cliente deve</dt><dd>{reais(saldoCliente)}</dd></div>
        </dl>
        <div className="acoes">
          {podeReceber && !receber && <button type="button" onClick={() => setReceber(true)}>Registrar recebimento</button>}
          <Link className="botao claro" href={`/receber?cliente=${conta.cliente_id}&saldo=aberto`} onClick={fechar}>Extrato para enviar</Link>
          <Link className="botao claro" href={`/clientes/${conta.cliente_id}`}>Ficha e histórico</Link>
          {fone.length >= 10 && conta.falta > 0 && <a className="botao claro" target="_blank" rel="noreferrer" href={`https://wa.me/${fone.startsWith("55") ? fone : "55" + fone}?text=${encodeURIComponent(texto)}`}>Cobrar no WhatsApp</a>}
        </div>
        {receber && <FormRecebimento cliente={conta.cliente_id} nome={nome} original={originalCliente} saldo={saldoCliente} sugerido={conta.falta} hoje={hoje} contas={contasCaixa} aoMexer={setSujo} aoSalvar={() => setReceber(false)} />}
        <h3>Lançamentos desta conta</h3>
        <div className="rolagem limitada"><table>
          <thead><tr><th>Data</th><th>Descrição</th><th className="num">Valor</th><th className="num">Saldo</th></tr></thead>
          <tbody>{conta.itens.map((i, n) => <tr key={n}><td>{data(i.data)}</td><td>{i.descricao}</td><td className="num">{reais(i.valor)}</td><td className="num">{reais(i.falta)}</td></tr>)}</tbody>
        </table></div>
        <h3>Pagamentos do cliente</h3>
        {historico.length ? <div className="rolagem limitada"><table>
          <thead><tr><th>Data</th><th>Forma ou conta</th><th className="num">Valor</th></tr></thead>
          <tbody>{historico.map((r) => <tr key={r.id}><td>{data(r.data)}</td><td>{r.forma ?? r.conta ?? "—"}</td><td className="num">{reais(r.valor)}</td></tr>)}</tbody>
        </table></div> : <p className="nota">Nenhum pagamento registrado.</p>}
      </aside>
    </div>
  );
}
