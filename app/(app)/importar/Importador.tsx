"use client";
import { useState } from "react";
import readXlsxFile from "read-excel-file/browser";
import { numero, reais } from "@/lib/format";
import { animais, lerAbas, type Linha } from "@/lib/planilha";
import { lerVendas, type Venda } from "@/lib/planilha-vendas";
import { importarLote, importarLoteVendas } from "./actions";

export function Importador() {
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [vendas, setVendas] = useState<Venda[]>([]);
  const [ignoradas, setIgnoradas] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ erro?: string; ok?: string }>({});
  const [ocupado, setOcupado] = useState(false);

  async function abrir(arquivo?: File) {
    setLinhas([]); setVendas([]); setIgnoradas([]); setMsg({});
    if (!arquivo) return;
    setOcupado(true);
    try {
      const abas = await readXlsxFile(arquivo);
      const r = lerAbas(abas);
      const v = lerVendas(abas);
      setLinhas(r.linhas); setVendas(v.vendas); setIgnoradas([...r.ignoradas, ...v.ignoradas]);
      if (!r.linhas.length && !v.vendas.length) setMsg({ erro: "Não encontrei abas de abate ou vendas neste arquivo." });
    } catch {
      setMsg({ erro: "Não consegui ler o arquivo. Envie uma planilha .xlsx." });
    }
    setOcupado(false);
  }

  async function importar() {
    setOcupado(true);
    const enviar = async <T,>(lista: T[], acao: (l: T[]) => Promise<{ erro?: string; novas?: number }>, nome: string) => {
      let novas = 0;
      for (let i = 0; i < lista.length; i += 200) {
        setMsg({ ok: `Importando ${nome}: ${i} de ${lista.length}…` });
        const r = await acao(lista.slice(i, i + 200)).catch(() => ({ erro: "falha de conexão", novas: 0 }));
        if (r.erro) throw new Error(r.erro);
        novas += r.novas ?? 0;
      }
      return novas;
    };
    try {
      const a = await enviar(linhas, importarLote, "abates");
      const v = await enviar(vendas, importarLoteVendas, "vendas e serviços");
      setMsg({ ok: `Pronto: ${a} abates e ${v} vendas novos. O que já existia não foi duplicado.` });
      setLinhas([]); setVendas([]);
    } catch (e) {
      setMsg({ erro: `A importação parou: ${(e as Error).message}. Pode importar de novo, nada será duplicado.` });
    }
    setOcupado(false);
  }

  return (
    <section className="cartao">
      <label>Planilha do matadouro (.xlsx)<input type="file" accept=".xlsx" disabled={ocupado} onChange={(e) => abrir(e.target.files?.[0])} /></label>
      {(linhas.length > 0 || vendas.length > 0) && <>
        <p><b>{linhas.length}</b> abates · {numero(animais(linhas), 1)} animais · {numero(linhas.reduce((s, l) => s + l.peso_kg, 0), 1)} kg</p>
        <p><b>{vendas.length}</b> vendas e serviços · {reais(vendas.reduce((s, v) => s + v.total, 0))}</p>
        <div><button onClick={importar} disabled={ocupado}>{ocupado ? "Importando…" : "Importar para o sistema"}</button></div>
      </>}
      {ignoradas.length > 0 && <details><summary>{ignoradas.length} linhas ignoradas</summary>{ignoradas.slice(0, 50).map((i) => <p key={i} className="nota">{i}</p>)}</details>}
      {msg.erro && <p className="erro" role="alert">{msg.erro}</p>}
      {msg.ok && <p className="ok" role="status">{msg.ok}</p>}
    </section>
  );
}
