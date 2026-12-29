import { redirect } from "next/navigation";
import { Cabecalho, Cartao } from "@/components/Cabecalho";
import { Formulario } from "@/components/Formulario";
import { Moeda } from "@/components/Moeda";
import { listarTitulos } from "@/lib/dados";
import { data, hoje, reais } from "@/lib/format";
import { painel, valorDe, type Busca } from "@/lib/painel";
import { paginaInicial, pode } from "@/lib/permissoes";
import { dentro } from "@/lib/periodo";
import { servidor } from "@/lib/supabase";
import { salvarAcerto } from "./actions";

const MES = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
const soma = <T,>(l: T[], f: (x: T) => unknown) => l.reduce((t, x) => t + Number(f(x)), 0);

export default async function Acertos({ searchParams }: { searchParams: Promise<Busca> }) {
  const { p, s, per, abates, clientes, compradores, texto } = await painel(searchParams, "mes", true);
  if (!pode(p, "financeiro", "ver")) redirect(paginaInicial(p));
  const sb = await servidor();
  const [titulos, { data: linhas, error }] = await Promise.all([
    listarTitulos(s.cliente), sb.from("acertos").select("*").order("mes"),
  ]);
  if (error) throw new Error("Não foi possível carregar os acertos");
  const acertos = linhas as { id: string; mes: string; servicos: number; despesas: number; pago_em: string | null }[];
  // Situação dos abates do período, por cliente. A casa de carne acerta por encontro de contas.
  const situacao = compradores.map((c) => {
    const l = titulos.filter((t) => t.tipo === "abate" && t.cliente_id === c.id && dentro(t.data, per));
    return { ...c, pago: soma(l, (t) => t.pago), falta: soma(l, (t) => t.falta) };
  });
  const terceiros = situacao.filter((c) => !c.agro);
  const pagos = acertos.filter((a) => a.pago_em);

  return (
    <>
      <Cabecalho titulo="Acertos" resumo={`O que já entrou, o que falta e o fechamento do matadouro, ${texto}`} per={per} clientes={clientes} cliente={s.cliente} />
      <div className="numeros">
        <Cartao nome="Vendas de gado" valor={reais(valorDe(abates))} nota="no período" />
        <Cartao nome="Recebido de terceiros" valor={reais(soma(terceiros, (c) => c.pago))} nota="marcado como recebido" />
        <Cartao nome="Em aberto, terceiros" valor={reais(soma(terceiros, (c) => c.falta))} nota={terceiros.filter((c) => c.falta > 0).map((c) => c.nome).join(" e ") || "nada em aberto"} />
        <Cartao nome="Acerto do matadouro" valor={reais(soma(pagos, (a) => a.servicos - a.despesas))} nota={pagos.length ? `${pagos.length} ${pagos.length === 1 ? "mês pago" : "meses pagos"}` : undefined} />
      </div>
      <div className="duas">
        <section className="cartao">
          <div><h2>Recebimentos do período</h2><p className="nota">Situação por cliente, até {data(hoje() < per.ate ? hoje() : per.ate)}</p></div>
          <div className="participacao">{situacao.map((c) => (
            <div key={c.id}>
              <p><span><i className="ponto-cor" style={{ background: c.cor }} />{c.nome}</span><span>{reais(c.valor)}</span></p>
              {c.agro ? <p className="nota">Acerto mensal por encontro de contas</p> : <>
                <span className="trilha grossa"><i style={{ width: `${c.pago + c.falta ? (c.pago / (c.pago + c.falta)) * 100 : 0}%` }} /></span>
                <p className="nota"><span>✓ Recebido {reais(c.pago)}</span><span>Em aberto {reais(c.falta)}</span></p>
              </>}
            </div>
          ))}{!situacao.length && <p className="nota">Sem lançamentos no período.</p>}</div>
        </section>
        <section className="cartao">
          <div><h2>Acerto mensal do matadouro</h2><p className="nota">Serviços a receber, menos as despesas</p></div>
          <div className="rolagem"><table>
            <thead><tr><th>Mês</th><th className="num">Serviços</th><th className="num">Despesas</th><th className="num">Valor final</th><th className="num">Pago em</th></tr></thead>
            <tbody>{acertos.map((a) => (
              <tr key={a.id}><td>{MES[Number(a.mes.slice(5, 7)) - 1]}{a.mes.slice(0, 4) !== hoje().slice(0, 4) && `/${a.mes.slice(0, 4)}`}</td><td className="num">{reais(Number(a.servicos))}</td><td className="num">{reais(Number(a.despesas))}</td><td className="num"><b>{reais(a.servicos - a.despesas)}</b></td><td className="num">{a.pago_em ? data(a.pago_em).slice(0, 5) : "em aberto"}</td></tr>
            ))}
              <tr><td><b>Total</b></td><td className="num"><b>{reais(soma(acertos, (a) => a.servicos))}</b></td><td className="num"><b>{reais(soma(acertos, (a) => a.despesas))}</b></td><td className="num"><b>{reais(soma(acertos, (a) => a.servicos - a.despesas))}</b></td><td /></tr>
            </tbody>
          </table></div>
          {pode(p, "financeiro", "criar") && <details className="avancados">
            <summary>Lançar ou corrigir um mês</summary>
            <Formulario acao={salvarAcerto} botao="Salvar acerto">
              <div className="grade">
                <label>Mês<input type="month" name="mes" required /></label>
                <label>Serviços a receber<Moeda name="servicos" required /></label>
                <label>Despesas<Moeda name="despesas" /></label>
                <label>Pago em<input type="date" name="pago_em" /></label>
              </div>
            </Formulario>
          </details>}
        </section>
      </div>
    </>
  );
}
