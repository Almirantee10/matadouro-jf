import { CreditCard, RotateCcw, XCircle } from "lucide-react";
import { Confirmar, Formulario } from "@/components/Formulario";
import { ajustarPreco, assinatura, cobrancaLigada } from "@/lib/asaas";
import { aberto, FIM_GRATIS, pago, PRECO, PROMO, TOLERANCIA_DIAS } from "@/lib/assinatura";
import { exigir } from "@/lib/auth";
import { data, reais } from "@/lib/format";
import { cancelarAssinatura, comecarAssinatura, renovarAssinatura } from "./actions";

const SITUACAO = { sem: ["Não iniciada", "pendente"], teste: ["Período grátis", "avencer"], ativa: ["Ativa", ""], atrasada: ["Pagamento atrasado", "vencida"], cancelada: ["Cancelada", "inativo"], bloqueada: ["Bloqueada", "vencida"] } as const;

export default async function Assinatura() {
  const p = await exigir();
  const admin = p.nivel === "administrador";
  await ajustarPreco();
  const a = await assinatura(true);

  if (!a) return (
    <>
      <h1>Assinatura</h1>
      <p className="nota">{cobrancaLigada() ? "Não foi possível consultar a cobrança agora. O sistema continua liberado." : "A cobrança ainda não foi ativada."}</p>
    </>
  );

  return (
    <>
      <h1>Assinatura</h1>
      <div className="grade kpis">
        <div className="cartao"><span className="nota">Situação</span><span><span className={`etiqueta ${SITUACAO[a.situacao][1]}`}>{SITUACAO[a.situacao][0]}</span></span></div>
        <div className="cartao"><span className="nota">Próxima cobrança</span><span className="kpi">{a.proxima ? data(a.proxima) : "—"}</span></div>
        <div className="cartao"><span className="nota">Valor</span><span className="kpi">{reais(a.valor)}</span></div>
        {a.ate && <div className="cartao"><span className="nota">{a.ativa ? "Assinatura vence em" : "Você pode usar até"}</span><span className="kpi">{data(a.ate)}</span></div>}
      </div>
      <section className="cartao">
        <p>Grátis até {data(FIM_GRATIS)}. Depois, {reais(PROMO)} por mês nos 6 primeiros meses e {reais(PRECO)} por mês a partir do sétimo. Pagamento por Pix, boleto ou cartão.</p>
        <p className="nota">Com mais de {TOLERANCIA_DIAS} dias de atraso, o sistema fica só para consulta até o pagamento. Nada é apagado.</p>
        {!admin ? <p className="nota">Só o administrador pode pagar, renovar ou cancelar.</p> : <div className="acoes">
          {a.link && <a className="botao" href={a.link} target="_blank" rel="noreferrer"><CreditCard size={17} aria-hidden />Pagar assinatura</a>}
          {!a.ativa && a.inicio && <Confirmar acao={renovarAssinatura} texto={<><RotateCcw size={16} />Renovar assinatura</>} pergunta="Renovar a assinatura? Uma nova cobrança mensal será criada." />}
          {a.ativa && <Confirmar acao={cancelarAssinatura} className="perigo" texto={<><XCircle size={16} />Cancelar assinatura</>} pergunta={`Cancelar a assinatura? As próximas cobranças deixam de existir e o acesso completo vale até ${data(a.ate!)}.`} />}
        </div>}
      </section>
      {admin && a.situacao === "sem" && <Formulario acao={comecarAssinatura} botao="Assinar">
        <h2>Dados de quem vai pagar</h2>
        <div className="grade">
          <label>Nome ou razão social<input name="nome" required /></label>
          <label>CPF ou CNPJ<input name="documento" required inputMode="numeric" /></label>
          <label>E-mail para receber as cobranças<input name="email" type="email" /></label>
        </div>
      </Formulario>}
      {a.pagamentos.length > 0 && <section className="cartao rolagem">
        <h2>Cobranças</h2>
        <table>
          <thead><tr><th>Vencimento</th><th className="num">Valor</th><th>Situação</th></tr></thead>
          <tbody>{[...a.pagamentos].sort((x, y) => y.dueDate.localeCompare(x.dueDate)).map((c) => (
            <tr key={c.id}><td>{data(c.dueDate)}</td><td className="num">{reais(c.value)}</td>
              <td>{pago(c) ? <span className="etiqueta">Paga</span> : aberto(c) && c.invoiceUrl ? <a href={c.invoiceUrl} target="_blank" rel="noreferrer">Em aberto: pagar</a> : "—"}</td></tr>
          ))}</tbody>
        </table>
      </section>}
    </>
  );
}
