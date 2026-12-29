import { redirect } from "next/navigation";
import { CampoPeriodo, Filtros } from "@/components/Filtros";
import { Grafico, type Formato } from "@/components/Grafico";
import { Indicador } from "@/components/Indicador";
import { exigir } from "@/lib/auth";
import { entradas, resumoCliente } from "@/lib/contas";
import { listarAbates, listarClientes, listarRecebimentos, listarTitulos, listarVendas, type Abate } from "@/lib/dados";
import { data, hoje, numero, reais } from "@/lib/format";
import { CINZA, CORES, paleta, precoCobrado } from "@/lib/graficos";
import { baldes, dentro, periodo, variacao, type Intervalo } from "@/lib/periodo";
import { paginaInicial, pode, veFinanceiro } from "@/lib/permissoes";
import { animais } from "@/lib/planilha";

const kg = (l: Abate[]) => l.reduce((s, a) => s + Number(a.peso_kg), 0);
const METRICAS: Record<string, { nome: string; formato: Formato; de: (l: Abate[]) => number }> = {
  animais: { nome: "Animais", formato: "numero", de: (l) => animais(l) },
  quilos: { nome: "Quilos", formato: "kg", de: kg },
  arrobas: { nome: "Arrobas", formato: "arroba", de: (l) => kg(l) / 15 },
};

export default async function Painel({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await exigir();
  if (!pode(p, "painel", "ver")) redirect(paginaInicial(p));
  const fin = veFinanceiro(p);
  const s = await searchParams;
  const agora = hoje();
  const per = periodo(s, agora, "ano");
  const ver = s.ver && s.ver in METRICAS ? s.ver : "animais";
  const metrica = METRICAS[ver];
  const [abates, clientes, titulos, recebimentos, vendas] = await Promise.all([
    listarAbates({ cliente: s.cliente }, fin), listarClientes(), fin ? listarTitulos(s.cliente) : [], fin ? listarRecebimentos(s.cliente) : [], fin ? listarVendas({ cliente: s.cliente }) : [],
  ]);
  const caixa = entradas(titulos, recebimentos);
  const soma = (l: { valor: number }[]) => l.reduce((n, x) => n + Number(x.valor), 0);
  const nos = <T,>(l: T[], d: (x: T) => string, i: Intervalo) => l.filter((x) => dentro(d(x), i));
  const atual = { abates: nos(abates, (a) => a.data, per), titulos: nos(titulos, (t) => t.data, per), caixa: nos(caixa, (c) => c.data, per) };
  const antes = per.anterior && { abates: nos(abates, (a) => a.data, per.anterior), titulos: nos(titulos, (t) => t.data, per.anterior), caixa: nos(caixa, (c) => c.data, per.anterior) };
  const faixas = baldes(per);
  const porFaixa = <T,>(l: T[], d: (x: T) => string, f: (l: T[]) => number, lista = faixas) => lista.map((b) => f(nos(l, d, b)));
  const serieAbates = (f: (l: Abate[]) => number) => porFaixa(atual.abates, (a) => a.data, f);
  const compara = (f: (l: Abate[]) => number) => (antes ? variacao(f(atual.abates), f(antes.abates)) : undefined);
  const medio = (l: Abate[]) => (animais(l) ? kg(l) / animais(l) : 0);
  const n = animais(atual.abates);
  const preco = (l: Abate[]) => precoCobrado(l.map((a) => ({ p: Number(a.peso_kg), v: Number(a.abate_valores?.valor ?? 0), porArroba: a.abate_valores?.unidade === "arroba" })));
  const precoGeral = fin ? preco(atual.abates) : null;
  const filtro = new URLSearchParams({ de: per.de, ate: per.ate, ...(s.cliente && { cliente: s.cliente }) }).toString();
  const verAbates = pode(p, "abates", "ver") ? `/abates?periodo=personalizado&${filtro}` : undefined;
  const verReceber = fin && pode(p, "financeiro", "ver") ? `/receber?${new URLSearchParams(s.cliente ? { cliente: s.cliente } : {})}` : undefined;
  const exportar = pode(p, "painel", "exportar");
  const cores = paleta(clientes.map((c) => c.id));
  const porCliente = clientes.map((c) => ({ nome: c.nome, cor: cores.get(c.id)!, v: metrica.de(atual.abates.filter((a) => a.cliente_id === c.id)), r: soma(atual.titulos.filter((t) => t.cliente_id === c.id)) }));
  const ranking = (campo: "v" | "r") => porCliente.filter((c) => c[campo] > 0).sort((a, b) => b[campo] - a[campo]).slice(0, 10);
  // Comparação alinhada pela posição: 1º dia (ou mês) de cada período.
  const faixasAntes = per.anterior ? baldes(per.anterior) : [];
  const comparar = (nome: string, agoraV: number[], antesV: number[]) => [
    { nome, cor: CORES[0], v: agoraV },
    ...(antesV.some((v) => v) ? [{ nome: "Período anterior", cor: CORES[1], v: faixas.map((_, i) => antesV[i] ?? null) }] : []),
  ];
  const saldo = resumoCliente(titulos, agora);
  const precoClientes = fin ? clientes.map((c) => ({ nome: c.nome, cor: cores.get(c.id)!, v: preco(atual.abates.filter((a) => a.cliente_id === c.id)) }))
    .filter((c) => c.v != null).sort((a, b) => b.v! - a.v!) : [];

  // Bucho, couro e os demais itens vendidos à parte do abate.
  const itens = nos(vendas, (v) => v.data, per).flatMap((v) => v.venda_itens.map((i) => ({ d: v.data, produto: i.produto, un: i.unidade, q: Number(i.quantidade), valor: Number(i.total) })));
  const produtos = [...new Set(itens.map((i) => i.produto))].map((nome) => {
    const l = itens.filter((i) => i.produto === nome);
    const q = l.reduce((n, i) => n + i.q, 0);
    return { nome, l, total: soma(l), rotulo: `${nome} (${numero(q, q % 1 ? 1 : 0)} ${l[0].un})` };
  }).sort((a, b) => b.total - a.total);
  const serieProduto = (l: typeof itens) => porFaixa(l, (i) => i.d, soma);
  const demais = produtos.slice(6).flatMap((x) => x.l);
  const coresProduto = produtos.map((_, i) => CORES[i] ?? CINZA);

  return (
    <>
      <div className="topo"><h1>Painel</h1><span className="nota">{data(per.de)} a {data(per.ate)}{abates[0] && ` · último abate ${data(abates[0].data)}`}</span></div>
      <Filtros>
        <CampoPeriodo preset={per.preset} de={per.de} ate={per.ate} />
        <label>Cliente<select name="cliente" defaultValue={s.cliente ?? ""}><option value="">Todos</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
        <label>Produção em<select name="ver" defaultValue={ver}>{Object.entries(METRICAS).map(([k, m]) => <option key={k} value={k}>{m.nome}</option>)}</select></label>
      </Filtros>

      {fin && <>
        <h2 className="secao">Financeiro</h2>
        <div className="grade kpis indicadores">
          <Indicador nome="Faturamento" valor={reais(soma(atual.titulos))} delta={antes ? variacao(soma(atual.titulos), soma(antes.titulos)) : undefined} evolucao={porFaixa(atual.titulos, (t) => t.data, soma)} href={verAbates} />
          <Indicador nome="Recebido no período" valor={reais(soma(atual.caixa))} delta={antes ? variacao(soma(atual.caixa), soma(antes.caixa)) : undefined} evolucao={porFaixa(atual.caixa, (c) => c.data, soma)} href={verReceber} />
          <Indicador nome="Preço médio da arroba" valor={precoGeral == null ? "—" : reais(precoGeral)} delta={antes ? variacao(precoGeral ?? 0, preco(antes.abates) ?? 0) : undefined} evolucao={serieAbates((l) => preco(l) ?? 0).filter((v) => v)} href={verAbates} />
          <Indicador nome="A receber hoje" valor={reais(saldo.falta)} href={verReceber} tom="avencer" />
          <Indicador nome="Vencido hoje" valor={reais(saldo.vencido)} href={verReceber && `${verReceber}&aba=vencidas`} tom="vencida" />
        </div>
      </>}
      <h2 className="secao">Operação</h2>
      <div className="grade kpis indicadores">
        <Indicador nome="Animais abatidos" valor={numero(n, n % 1 ? 1 : 0)} delta={compara((l) => animais(l))} evolucao={serieAbates((l) => animais(l))} href={verAbates} />
        <Indicador nome="Peso total" valor={`${numero(kg(atual.abates))} kg`} delta={compara(kg)} nota={`${numero(kg(atual.abates) / 15)} @`} evolucao={serieAbates(kg)} href={verAbates} />
        <Indicador nome="Peso médio por animal" valor={n ? `${numero(medio(atual.abates), 1)} kg` : "—"} delta={compara(medio)} evolucao={serieAbates(medio).filter((v) => v)} href={verAbates} />
      </div>

      <div className="duas">
        {fin && <Grafico largo titulo="Faturamento e recebimentos" rotulos={faixas.map((f) => f.rotulo)} formato="reais" semTotal exportar={exportar} tipos={["area", "linha", "barras", "tabela"]}
          series={[{ nome: "Faturado", cor: CORES[0], v: porFaixa(atual.titulos, (t) => t.data, soma) }, { nome: "Recebido", cor: CORES[1], v: porFaixa(atual.caixa, (c) => c.data, soma) }]} />}
        {fin && <Grafico titulo="Preço médio da arroba por cliente" nota={`Média geral: ${precoGeral == null ? "—" : reais(precoGeral)}`} rotulos={[...precoClientes.map((c) => c.nome), "Média geral"]} cores={[...precoClientes.map((c) => c.cor), CINZA]} series={[{ nome: "Preço da arroba", cor: CORES[0], v: [...precoClientes.map((c) => c.v), precoGeral] }]} formato="reais" semTotal exportar={exportar} tipos={["horizontal", "barras", "tabela"]} />}
        {fin && <Grafico titulo="Preço médio da arroba: evolução" nota="Média de todos os clientes do filtro" rotulos={faixas.map((f) => f.rotulo)} series={[{ nome: "Preço da arroba", cor: CORES[0], v: serieAbates((l) => preco(l) as number) }]} formato="reais" semTotal exportar={exportar} tipos={["linha", "barras", "tabela"]} />}
        <Grafico titulo={`${metrica.nome}: evolução`} nota="Comparado com o período anterior" rotulos={faixas.map((f) => f.rotulo)} formato={metrica.formato} semTotal exportar={exportar} tipos={["barras", "linha", "area", "tabela"]}
          series={comparar(metrica.nome, serieAbates(metrica.de), per.anterior ? porFaixa(antes!.abates, (a) => a.data, metrica.de, faixasAntes) : [])} />
        <Grafico titulo={`${metrica.nome} por cliente`} rotulos={ranking("v").map((c) => c.nome)} cores={ranking("v").map((c) => c.cor)} series={[{ nome: metrica.nome, cor: CORES[0], v: ranking("v").map((c) => c.v) }]} formato={metrica.formato} exportar={exportar} tipos={["horizontal", "rosca", "tabela"]} />
        {fin && <Grafico titulo="Faturamento por cliente" rotulos={ranking("r").map((c) => c.nome)} cores={ranking("r").map((c) => c.cor)} series={[{ nome: "Faturamento", cor: CORES[0], v: ranking("r").map((c) => c.r) }]} formato="reais" exportar={exportar} tipos={["rosca", "horizontal", "tabela"]} />}
      </div>

      {fin && <>
        <h2 className="secao">Bucho, couro e outros itens</h2>
        <div className="duas">
          <Grafico titulo="Vendas por item" nota={`Total: ${reais(soma(itens))} · quantidade ao lado do nome`} rotulos={produtos.map((x) => x.rotulo)} cores={coresProduto} series={[{ nome: "Valor vendido", cor: CORES[0], v: produtos.map((x) => x.total) }]} formato="reais" exportar={exportar} tipos={["horizontal", "rosca", "tabela"]} />
          <Grafico titulo="Itens: evolução" nota="Valor vendido no período" rotulos={faixas.map((f) => f.rotulo)} formato="reais" exportar={exportar} tipos={["empilhado", "linha", "tabela"]}
            series={[...produtos.slice(0, 6).map((x, i) => ({ nome: x.nome, cor: CORES[i], v: serieProduto(x.l) })), ...(demais.length ? [{ nome: "Demais", cor: CINZA, v: serieProduto(demais) }] : [])]} />
        </div>
      </>}
    </>
  );
}
