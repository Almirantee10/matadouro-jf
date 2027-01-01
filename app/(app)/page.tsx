import { redirect } from "next/navigation";
import { Cabecalho, Cartao } from "@/components/Cabecalho";
import { Comparativo } from "@/components/Comparativo";
import { Grafico } from "@/components/Grafico";
import { StatusConta } from "@/components/StatusConta";
import { exigir } from "@/lib/auth";
import { numero, reais } from "@/lib/format";
import { kg, painel, preco, qtd, valorDe, type Busca } from "@/lib/painel";
import { paginaInicial, pode } from "@/lib/permissoes";
import { animais } from "@/lib/planilha";

export default async function VisaoGeral({ searchParams }: { searchParams: Promise<Busca> }) {
  const u = await exigir();
  if (!pode(u, "painel", "ver")) redirect(paginaInicial(u));
  const { fin, s, per, abates, clientes, faixas, porFaixa, compradores, texto, exportar } = await painel(searchParams);
  const n = animais(abates), peso = kg(abates), valor = valorDe(abates), medio = preco(abates);
  const meses = faixas.filter((b) => abates.some((a) => a.data >= b.de && a.data <= b.ate)).length || 1;

  return (
    <>
      <Cabecalho titulo="Visão geral" resumo={`Resumo da operação de abate, ${texto}`} per={per} clientes={clientes} cliente={s.cliente} />
      <StatusConta nome={u.nome} usuario={u.username} />
      <div className="numeros cinco">
        {fin && <Cartao nome="Faturamento" valor={valor >= 1e6 ? `R$ ${numero(valor / 1e6, 2)} mi` : reais(valor)} nota="venda de gado no período" />}
        <Cartao nome="Animais abatidos" valor={qtd(n)} nota={`média de ${numero(n / meses)} por ${per.de.slice(0, 7) === per.ate.slice(0, 7) ? "período" : "mês"}`} />
        <Cartao nome="Carne pesada" valor={peso >= 10000 ? `${numero(peso / 1000, 1)} t` : `${numero(peso)} kg`} nota={`${numero(peso / 15)} arrobas`} />
        <Cartao nome="Peso médio" valor={n ? `${numero(peso / n, 1)} kg` : "—"} nota="carcaça por animal" />
        {fin && <Cartao nome="Preço médio da @" valor={medio == null ? "—" : reais(medio)} nota={s.cliente ? "do cliente escolhido" : "todos os clientes"} />}
      </div>

      {per.anos && <>
        {fin && <Comparativo titulo="Faturamento: comparação entre anos" anos={per.anos} itens={abates} data={(a) => a.data} medida={valorDe} formato="reais" exportar={exportar} />}
        <Comparativo titulo="Animais abatidos: comparação entre anos" anos={per.anos} itens={abates} data={(a) => a.data} medida={animais} exportar={exportar} />
      </>}

      <div className={fin ? "lado-a-lado" : undefined}>
        <Grafico titulo={fin ? "Faturamento por mês" : "Animais por mês"} nota={fin ? "Venda de gado, por cliente" : "Por cliente"} rotulos={faixas.map((b) => b.rotulo)} formato={fin ? "reais" : "numero"} exportar={exportar} tipos={["empilhado", "linha", "tabela"]}
          series={compradores.map((c) => ({ nome: c.nome, cor: c.cor, v: porFaixa(c.l, (a) => a.data, fin ? valorDe : animais) }))} />
        {fin && <section className="cartao">
          <div><h2>Participação por cliente</h2><p className="nota">Sobre o faturamento do período</p></div>
          <div className="participacao">{compradores.map((c) => (
            <div key={c.id}>
              <p><span>{c.nome}</span><span>{numero(valor ? (c.valor / valor) * 100 : 0, 1)}%</span></p>
              <span className="trilha"><i style={{ width: `${valor ? (c.valor / valor) * 100 : 0}%`, background: c.cor }} /></span>
              <p className="nota"><span>{qtd(c.animais)} animais</span><span>{reais(c.valor)}</span></p>
            </div>
          ))}{!compradores.length && <p className="nota">Sem dados para este filtro.</p>}</div>
        </section>}
      </div>
    </>
  );
}
