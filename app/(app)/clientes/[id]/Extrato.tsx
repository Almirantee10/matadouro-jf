"use client";
import { ChevronDown, HandCoins, Pencil, X } from "lucide-react";
import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import { FormRecebimento } from "@/components/Receber";
import { data, numero, reais } from "@/lib/format";

export type Detalhe = { id: string; nome: string; peso?: number; preco?: number; valor: number; falta: number; href?: string };
export type LinhaExtrato = { chave: string; data: string; texto: string; debito: number; credito: number; saldo: number; falta: number; detalhes: Detalhe[] };

export function Extrato({ linhas, baixa }: {
  linhas: LinhaExtrato[];
  baixa?: { cliente: string; nome: string; saldo: number; hoje: string; contas: string[] };
}) {
  const [abertas, setAbertas] = useState<Set<string>>(new Set());
  const [receber, setReceber] = useState<LinhaExtrato | null>(null);
  const janela = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (receber && !janela.current?.open) janela.current?.showModal(); }, [receber]);
  const alternar = (k: string) => setAbertas((a) => { const n = new Set(a); if (!n.delete(k)) n.add(k); return n; });

  return (
    <>
      <table className="extrato">
        <thead><tr><th>Data</th><th>Movimento</th><th className="num">Compra</th><th className="num">Pagamento</th><th className="num">Saldo a receber</th>{baixa && <th className="sem-impressao" />}</tr></thead>
        <tbody>{linhas.map((m) => {
          const aberta = abertas.has(m.chave);
          const abates = m.detalhes.some((d) => d.peso != null);
          return (
            <Fragment key={m.chave}>
              <tr>
                <td>{data(m.data)}</td>
                <td>{m.detalhes.length
                  ? <button type="button" className="abrir" aria-expanded={aberta} onClick={() => alternar(m.chave)}>{m.texto}<ChevronDown size={16} aria-hidden /></button>
                  : m.texto}</td>
                <td className="num">{m.debito ? reais(m.debito) : ""}</td><td className="num">{m.credito ? reais(m.credito) : ""}</td>
                <td className="num">{m.saldo < 0 ? `crédito ${reais(-m.saldo)}` : reais(m.saldo)}</td>
                {baixa && <td className="sem-impressao">{m.falta > 0 && <button type="button" className="claro pequeno" onClick={() => setReceber(m)}><HandCoins size={15} aria-hidden />Registrar recebimento</button>}</td>}
              </tr>
              {aberta && <tr className="detalhe"><td colSpan={baixa ? 6 : 5}>
                <div className="rolagem"><table>
                  <thead><tr><th>{abates ? "Animal" : "Item"}</th>{abates && <><th className="num">Peso (kg)</th><th className="num">Arrobas</th><th className="num">Preço</th></>}<th className="num">Valor</th><th className="num">Falta</th><th className="sem-impressao" /></tr></thead>
                  <tbody>{m.detalhes.map((d) => (
                    <tr key={d.id}>
                      <td>{d.nome}</td>
                      {abates && <><td className="num">{numero(d.peso ?? 0, 1)}</td><td className="num">{numero((d.peso ?? 0) / 15, 2)}</td><td className="num">{d.preco ? reais(d.preco) : "—"}</td></>}
                      <td className="num">{reais(d.valor)}</td><td className="num">{d.falta > 0 ? reais(d.falta) : "Pago"}</td>
                      <td className="sem-impressao">{d.href && <Link className="botao claro pequeno" href={d.href}><Pencil size={14} aria-hidden />Editar</Link>}</td>
                    </tr>
                  ))}</tbody>
                </table></div>
              </td></tr>}
            </Fragment>
          );
        })}</tbody>
      </table>
      {baixa && receber && <dialog ref={janela} className="janela" aria-label="Registrar recebimento" onClose={() => setReceber(null)}>
        <div className="topo"><h2>Receber: {receber.texto} de {data(receber.data)}</h2><button type="button" className="claro pequeno" aria-label="Fechar" onClick={() => janela.current?.close()}><X size={16} /></button></div>
        <FormRecebimento cliente={baixa.cliente} nome={baixa.nome} original={0} saldo={baixa.saldo} hoje={baixa.hoje} contas={baixa.contas} sugerido={receber.falta}
          movimento={{ ids: receber.detalhes.filter((d) => d.falta > 0).map((d) => d.id), texto: receber.texto, falta: receber.falta }} aoSalvar={() => janela.current?.close()} />
      </dialog>}
    </>
  );
}
