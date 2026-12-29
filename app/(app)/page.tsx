import { redirect } from "next/navigation";
import { exigir } from "@/lib/auth";
import { listarAbates, listarClientes, listarTitulos, type Abate } from "@/lib/dados";
import { data, hoje, MESES, numero, reais } from "@/lib/format";
import { paginaInicial, pode, veFinanceiro } from "@/lib/permissoes";
import { animais } from "@/lib/planilha";

const METRICAS = {
  animais: { nome: "Animais", fmt: (v: number) => numero(v, v % 1 ? 1 : 0), de: (l: Abate[]) => animais(l) },
  quilos: { nome: "Quilos", fmt: (v: number) => numero(v), de: (l: Abate[]) => l.reduce((s, a) => s + Number(a.peso_kg), 0) },
  arrobas: { nome: "Arrobas", fmt: (v: number) => numero(v), de: (l: Abate[]) => l.reduce((s, a) => s + Number(a.peso_kg) / 15, 0) },
  faturamento: { nome: "Faturamento", fmt: reais, de: (l: Abate[]) => l.reduce((s, a) => s + Number(a.abate_valores?.valor ?? 0), 0) },
};

export default async function Painel({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await exigir();
  if (!pode(p, "painel", "ver")) redirect(paginaInicial(p));
  const fin = veFinanceiro(p);
  const s = await searchParams;
  const ano = /^\d{4}$/.test(s.ano ?? "") ? s.ano! : hoje().slice(0, 4);
  const chave = (s.ver && s.ver in METRICAS && (fin || s.ver !== "faturamento") ? s.ver : "animais") as keyof typeof METRICAS;
  const metrica = METRICAS[chave];
  const [lista, clientes, todos] = await Promise.all([
    listarAbates({ de: `${ano}-01-01`, ate: `${ano}-12-31`, cliente: s.cliente }, fin), listarClientes(), fin ? listarTitulos(s.cliente) : [],
  ]);
  const titulos = todos.filter((t) => t.data.startsWith(ano));
  const soma = (f: (t: (typeof titulos)[number]) => number) => titulos.reduce((n, t) => n + Number(f(t)), 0);

  const porMes = MESES.map((m, i) => ({ m, v: metrica.de(lista.filter((a) => Number(a.data.slice(5, 7)) === i + 1)) }));
  const maxMes = Math.max(...porMes.map((x) => x.v), 1);
  const porCliente = clientes.map((c) => ({ nome: c.nome, v: metrica.de(lista.filter((a) => a.cliente_id === c.id)) }))
    .filter((c) => c.v > 0).sort((a, b) => b.v - a.v);
  const maxCli = porCliente[0]?.v ?? 1;
  const n = animais(lista);
  const kg = METRICAS.quilos.de(lista);
  const kpis = [
    ["Animais abatidos", METRICAS.animais.fmt(n)],
    ["Arrobas", numero(kg / 15)],
    ["Peso médio por animal", n ? `${numero(kg / n, 1)} kg` : "—"],
    ...(fin ? [["Faturamento com abates", reais(METRICAS.faturamento.de(lista))], ["Outras vendas e serviços", reais(soma((t) => (t.tipo === "venda" ? t.valor : 0)))], ["Recebido", reais(soma((t) => t.pago))], ["Em aberto", reais(soma((t) => t.falta))]] : []),
  ];

  return (
    <>
      <div className="topo"><h1>Painel {ano}</h1>{lista[0] && <span className="nota">Último abate: {data(lista[0].data)}</span>}</div>
      <form className="cartao grade filtros">
        <label>Ano<input name="ano" type="number" min="2020" max="2100" defaultValue={ano} /></label>
        <label>Cliente<select name="cliente" defaultValue={s.cliente ?? ""}><option value="">Todos</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
        <label>Ver gráficos em<select name="ver" defaultValue={chave}>{Object.entries(METRICAS).filter(([k]) => fin || k !== "faturamento").map(([k, m]) => <option key={k} value={k}>{m.nome}</option>)}</select></label>
        <button>Aplicar</button>
      </form>
      <div className="grade kpis">{kpis.map(([nome, v]) => <div className="cartao" key={nome}><span className="nota">{nome}</span><span className="kpi">{v}</span></div>)}</div>
      <div className="duas">
        <section className="cartao">
          <h2>{metrica.nome} por mês</h2>
          <div className="barras">{porMes.map((x) => (
            <div className="barra" key={x.m} title={`${x.m}: ${metrica.fmt(x.v)}`}>
              <span>{x.v ? Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(x.v) : ""}</span>
              <i style={{ height: `${(x.v / maxMes) * 75}%` }} />{x.m}
            </div>
          ))}</div>
        </section>
        <section className="cartao">
          <h2>{metrica.nome} por cliente</h2>
          {porCliente.length === 0 && <p className="nota">Sem abates neste filtro.</p>}
          <div className="ranking">{porCliente.map((c) => (
            <div key={c.nome}><span>{c.nome}</span><span><i style={{ display: "block", width: `${(c.v / maxCli) * 100}%` }} /></span><b>{metrica.fmt(c.v)}</b></div>
          ))}</div>
        </section>
      </div>
    </>
  );
}
