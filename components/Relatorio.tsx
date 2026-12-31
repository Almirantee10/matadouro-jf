"use client";
import { FileDown, Printer, Send, Sheet } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { salvarWhatsapp } from "@/app/(app)/whatsapp";
import { data, hoje } from "@/lib/format";
import { lerTela, paraPlanilha, pdf, resumoTexto } from "@/lib/relatorio";

/** Telas de formulário não têm relatório. */
const SEM = /^\/(abates\/.+|vendas\/.+|importar|usuarios|produtos|acougue|fazenda|assinatura|senha)$/;
const modulo = (c: string) => (/^\/(receber|extrato|contas|clientes\/.+)/.test(c) ? "financeiro" : c.startsWith("/clientes") ? "clientes" : /^\/(abates|planilha)/.test(c) ? "abates" : c.startsWith("/vendas") ? "vendas" : c === "/historico" ? "admin" : "painel");

export function Relatorio({ modulos, admin, whatsapp }: { modulos: string[]; admin: boolean; whatsapp: string }) {
  const caminho = usePathname();
  const [numero, setNumero] = useState(whatsapp);
  const [erro, setErro] = useState("");
  const [gerando, setGerando] = useState(false);
  // Carrega o gerador antes do toque: o compartilhamento do iPhone exige resposta rápida.
  useEffect(() => { void import("jspdf"); void import("jspdf-autotable"); }, []);
  const m = modulo(caminho);
  if (SEM.test(caminho) || !(admin || modulos.includes(m))) return null;

  const tela = () => lerTela(document.getElementById("conteudo")!);
  const nomeArquivo = (t: string) => `${t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${hoje()}`;
  const baixar = (blob: Blob, nome: string) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = nome; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };

  async function enviarPdf() {
    setErro("");
    setGerando(true);
    const r = tela();
    let arquivo: File;
    try {
      // Um quadro de folga para o botão mudar antes do trabalho pesado.
      await new Promise((ok) => setTimeout(ok, 30));
      arquivo = new File([await pdf(r, data(hoje()))], `${nomeArquivo(r.titulo)}.pdf`, { type: "application/pdf" });
    } catch { setErro("Não foi possível gerar o PDF. Toque de novo."); return; } finally { setGerando(false); }
    if (navigator.canShare?.({ files: [arquivo] })) {
      try { await navigator.share({ files: [arquivo], title: r.titulo }); } catch (e) { if ((e as Error).name !== "AbortError") setErro("Toque de novo para compartilhar."); }
    } else {
      baixar(arquivo, arquivo.name);
      setErro("PDF baixado. Anexe o arquivo na conversa do WhatsApp.");
    }
  }
  async function cadastrar() {
    const n = prompt("Seu número de WhatsApp com DDD (ex.: 63 99999-9999):", numero);
    if (n == null) return "";
    const r = await salvarWhatsapp(n);
    if (r.erro) { setErro(r.erro); return ""; }
    setNumero(r.numero!); setErro("");
    return r.numero!;
  }
  async function meuWhatsapp() {
    const texto = encodeURIComponent(resumoTexto(tela()).slice(0, 1800));
    const n = numero || (await cadastrar());
    if (n) location.href = `https://wa.me/${n.length <= 11 ? "55" + n : n}?text=${texto}`;
  }

  return (
    <div className="relatorio sem-impressao" aria-label="Relatório desta tela">
      <button type="button" className="claro pequeno" onClick={() => window.print()}><Printer size={15} aria-hidden />Imprimir / PDF</button>
      <button type="button" className="claro pequeno" onClick={enviarPdf} disabled={gerando} aria-busy={gerando}><FileDown size={15} aria-hidden />{gerando ? "Gerando…" : "Enviar PDF"}</button>
      <button type="button" className="claro pequeno" onClick={meuWhatsapp}><Send size={15} aria-hidden />Meu WhatsApp</button>
      <button type="button" className="claro pequeno" onClick={async () => { const r = tela(); (await import("@/lib/excel")).baixarExcel(nomeArquivo(r.titulo), paraPlanilha(r)); }}><Sheet size={15} aria-hidden />Excel</button>
      {numero && <button type="button" className="claro pequeno trocar" onClick={cadastrar}>Trocar número</button>}
      {erro && <span className="nota" role="status">{erro}</span>}
    </div>
  );
}
