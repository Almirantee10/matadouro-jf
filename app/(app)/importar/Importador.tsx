"use client";
import { useState } from "react";
import readXlsxFile from "read-excel-file/browser";
import { numero } from "@/lib/format";
import { animais, lerAbas, type Linha } from "@/lib/planilha";
import { importarLote } from "./actions";

export function Importador() {
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [ignoradas, setIgnoradas] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ erro?: string; ok?: string }>({});
  const [ocupado, setOcupado] = useState(false);

  async function abrir(arquivo?: File) {
    setLinhas([]); setIgnoradas([]); setMsg({});
    if (!arquivo) return;
    setOcupado(true);
    try {
      const r = lerAbas(await readXlsxFile(arquivo));
      setLinhas(r.linhas); setIgnoradas(r.ignoradas);
      if (!r.linhas.length) setMsg({ erro: "Não encontrei abas de abate neste arquivo." });
    } catch {
      setMsg({ erro: "Não consegui ler o arquivo. Envie uma planilha .xlsx." });
    }
    setOcupado(false);
  }

  async function importar() {
    setOcupado(true);
    let novas = 0;
    for (let i = 0; i < linhas.length; i += 200) {
      setMsg({ ok: `Importando ${i} de ${linhas.length}…` });
      const r = await importarLote(linhas.slice(i, i + 200)).catch(() => ({ erro: "Falha de conexão", novas: 0 }));
      if (r.erro) { setMsg({ erro: `A importação parou: ${r.erro}. Pode importar de novo, nada será duplicado.` }); setOcupado(false); return; }
      novas += r.novas ?? 0;
    }
    setMsg({ ok: `Pronto: ${novas} lançamentos novos, ${linhas.length - novas} já existiam.` });
    setLinhas([]); setOcupado(false);
  }

  return (
    <section className="cartao">
      <label>Planilha de abates (.xlsx)<input type="file" accept=".xlsx" disabled={ocupado} onChange={(e) => abrir(e.target.files?.[0])} /></label>
      {linhas.length > 0 && <>
        <p><b>{linhas.length}</b> lançamentos · {numero(animais(linhas), 1)} animais · {numero(linhas.reduce((s, l) => s + l.peso_kg, 0), 1)} kg · {new Set(linhas.map((l) => l.cliente)).size} clientes</p>
        <div><button onClick={importar} disabled={ocupado}>{ocupado ? "Importando…" : "Importar para o sistema"}</button></div>
      </>}
      {ignoradas.length > 0 && <details><summary>{ignoradas.length} linhas ignoradas</summary>{ignoradas.slice(0, 50).map((i) => <p key={i} className="nota">{i}</p>)}</details>}
      {msg.erro && <p className="erro" role="alert">{msg.erro}</p>}
      {msg.ok && <p className="ok" role="status">{msg.ok}</p>}
    </section>
  );
}
