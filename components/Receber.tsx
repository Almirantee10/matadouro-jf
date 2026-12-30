"use client";
import { Check } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { registrarRecebimento } from "@/app/(app)/clientes/[id]/actions";
import { enviarComprovante } from "@/lib/comprovante";
import { lerNumero, numero, reais } from "@/lib/format";
import { avisar } from "./Aviso";
import type { Estado } from "./Formulario";
import { Moeda } from "./Moeda";
import { useNaoSalvo } from "./useNaoSalvo";

export const FORMAS = ["Pix", "Dinheiro", "Transferência", "Boleto", "Cheque", "Cartão"];

/** Baixa de um cliente: total ou parcial, com desconto, juros e comprovante. */
export function FormRecebimento({ cliente, nome, original, saldo, hoje, contas, sugerido, movimento, aoSalvar, aoMexer }: {
  cliente: string; nome: string; original: number; saldo: number; hoje: string; contas: string[]; sugerido?: number; aoSalvar?: () => void; aoMexer?: (v: boolean) => void;
  /** Pagamento de um movimento do extrato: a sobra segue para os outros em aberto. */
  movimento?: { ids: string[]; texto: string; falta: number };
}) {
  const inicial = sugerido ? numero(sugerido, 2) : "";
  const [tipo, setTipo] = useState("recebimento");
  const [v, setV] = useState({ valor: inicial, desconto: "", juros: "" });
  const [estado, setEstado] = useState<Estado>({});
  const [mexido, setMexido] = useState(false);
  const [enviando, iniciar] = useTransition();
  const ref = useRef<HTMLFormElement>(null);
  useNaoSalvo(mexido && !enviando);
  const marcar = (x: boolean) => { setMexido(x); aoMexer?.(x); };
  const abatido = (lerNumero(v.valor) ?? 0) + (lerNumero(v.desconto) ?? 0) - (lerNumero(v.juros) ?? 0);
  const resta = Math.round((saldo - abatido) * 100) / 100;

  return (
    <form ref={ref} className="form-baixa" onInput={() => marcar(true)} onSubmit={(e) => {
      e.preventDefault();
      const form = e.currentTarget, dados = new FormData(form);
      const arquivo = dados.get("comprovante") as File | null;
      dados.delete("comprovante");
      iniciar(async () => {
        const r = await registrarRecebimento(cliente, dados).catch(() => ({ erro: "Não foi possível salvar. Tente novamente." }) as Estado);
        setEstado(r);
        if (!r.ok) return;
        const falha = arquivo?.size ? await enviarComprovante(cliente, arquivo) : null;
        avisar(falha ? `${r.ok} O comprovante não foi anexado: ${falha}` : r.ok, falha ? "erro" : "ok");
        form.reset(); setV({ valor: "", desconto: "", juros: "" }); setTipo("recebimento"); marcar(false);
        aoSalvar?.();
      });
    }}>
      <dl className="resumo-baixa"><div><dt>Cliente</dt><dd>{nome}</dd></div>
        {movimento ? <div><dt>Falta neste movimento</dt><dd>{reais(movimento.falta)}</dd></div> : <div><dt>Valor original</dt><dd>{reais(original)}</dd></div>}
        <div><dt>Saldo pendente do cliente</dt><dd>{reais(saldo)}</dd></div></dl>
      {movimento && <><input type="hidden" name="alvo" value={movimento.ids.join(",")} /><input type="hidden" name="tipo" value="recebimento" /></>}
      <div className="grade">
        {!movimento && <label>Tipo<select name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="recebimento">Recebimento</option><option value="adiantamento">Adiantamento</option></select></label>}
        <label>Valor recebido (R$)<Moeda name="valor" required value={v.valor} onChange={(e) => setV({ ...v, valor: e.target.value })} /></label>
        <label>Data do recebimento<input type="date" name="data" defaultValue={hoje} max={hoje} required /></label>
        <label>Forma de pagamento<select name="forma" defaultValue=""><option value="">—</option>{FORMAS.map((f) => <option key={f}>{f}</option>)}</select></label>
        <label>Conta de entrada<select name="conta" required defaultValue=""><option value="">Escolha a conta</option>{contas.map((c) => <option key={c}>{c}</option>)}</select></label>
        {tipo === "recebimento" && <>
          <label>Desconto (R$)<Moeda name="desconto" value={v.desconto} onChange={(e) => setV({ ...v, desconto: e.target.value })} /></label>
          <label>Juros e multa (R$)<Moeda name="juros" value={v.juros} onChange={(e) => setV({ ...v, juros: e.target.value })} /></label>
        </>}
        <label>Observações<input name="observacao" /></label>
        <label>Comprovante (opcional)<input type="file" name="comprovante" accept="application/pdf,image/*" /></label>
      </div>
      {!contas.length && <p className="erro">Cadastre uma conta em Cadastros → Contas de recebimento.</p>}
      {tipo === "recebimento" && saldo > 0 && <div className="acoes"><button type="button" className="claro pequeno" onClick={() => { setV({ ...v, valor: numero((movimento?.falta ?? saldo) - (lerNumero(v.desconto) ?? 0) + (lerNumero(v.juros) ?? 0), 2) }); marcar(true); }}>{movimento ? "Receber este movimento" : "Receber tudo"}</button>
        {abatido > 0 && !movimento && <span className="nota" role="status">{resta < 0 ? `${reais(-resta)} acima do saldo: fica como crédito do cliente e abate o próximo lançamento.` : `Saldo depois: ${reais(resta)}`}</span>}</div>}
      {movimento && abatido > movimento.falta + 0.005 && <p className="nota" role="status">{reais(abatido - movimento.falta)} passa deste movimento e vai para os próximos em aberto.{resta < 0 ? ` Sobram ${reais(-resta)} como crédito do cliente.` : ""}</p>}
      <p className="nota">{movimento ? "O valor quita este movimento; o que passar vai para as contas que vencem antes." : "O pagamento quita primeiro as contas deste cliente que vencem antes."}</p>
      {estado.erro && <p className="erro" role="alert">{estado.erro}</p>}
      {estado.repetido && <label className="linha"><input type="checkbox" name="repetir" />É outro pagamento, registrar mesmo assim</label>}
      <div><button disabled={enviando}><Check size={17} />{enviando ? "Salvando…" : "Registrar recebimento"}</button></div>
    </form>
  );
}
