// Lê o que está filtrado na tela e monta o relatório em PDF ou Excel.
import type { Formato, Planilha } from "./excel";
import { lerNumero } from "./format";

export type Bloco = { titulo: string; colunas: string[]; linhas: string[][] };
export type Relatorio = { titulo: string; filtros: string; resumo: [string, string][]; blocos: Bloco[] };

const texto = (e: Element | null | undefined) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();

function celula(c: Element) {
  const campo = c.querySelector<HTMLInputElement>("input:not([type=checkbox]):not([type=hidden])");
  return campo ? campo.value : texto(c);
}

function bloco(t: HTMLTableElement, titulo: string): Bloco | null {
  const cab = [...(t.tHead?.rows[0]?.cells ?? [])];
  // Colunas de ação e de seleção não entram.
  const usar = cab.map((c, i) => [c, i] as const).filter(([c]) => !c.matches(".sem-impressao") && !/^(Ações|)$/.test(texto(c)) || (t.dataset.grafico != null && !texto(c))).map(([, i]) => i);
  const linhas = [...t.querySelectorAll<HTMLTableRowElement>(":scope > tbody > tr:not(.detalhe)")].map((l) => usar.map((i) => (l.cells[i] ? celula(l.cells[i]) : "")));
  return linhas.length ? { titulo, colunas: usar.map((i) => texto(cab[i])), linhas } : null;
}

export function lerTela(main: HTMLElement): Relatorio {
  const visivel = (e: Element) => e.getClientRects().length > 0;
  const titulo = texto(main.querySelector("h1")) || "Relatório";
  const campos = [...main.querySelectorAll<HTMLSelectElement | HTMLInputElement>(".filtros select, .filtros input")].flatMap((c) => {
    if (c instanceof HTMLInputElement && c.type === "checkbox") return c.checked ? [texto(c.closest("label"))] : [];
    const v = c instanceof HTMLSelectElement ? c.selectedOptions[0]?.textContent ?? "" : c.value;
    const nome = texto(c.closest("label")?.firstChild as Element) || c.getAttribute("aria-label") || "";
    return c.value && v ? [`${nome}: ${v}`] : [];
  });
  const resumo: [string, string][] = [...main.querySelectorAll(".indicador, .kpis > .cartao, .resumo-baixa > div")].filter((e) => visivel(e) && !e.closest("dialog, form, .gaveta, .interno.sem-impressao")).map((e) => {
    const p = e.querySelector("dt, .nota, span");
    return [texto(p), texto(e.querySelector("dd, .kpi, b, strong"))] as [string, string];
  }).filter(([a, b]) => a && b);

  // Nas listas (lançamentos, vendas, contas) sai o resumo e a lista filtrada, sem os números dos gráficos.
  const lista = !!main.querySelector("table[data-relatorio]");
  const blocos: (Bloco | null)[] = [];
  for (const e of main.querySelectorAll<HTMLElement>("table, dl:not(.resumo-baixa), .participacao")) {
    if (e.closest("dialog, form, .gaveta")) continue;
    const secao = e.closest("section, .cartao");
    const nome = e.dataset.relatorio || e.dataset.grafico || texto(secao?.querySelector("h2")) || titulo;
    if (e instanceof HTMLTableElement) {
      if (e.dataset.relatorio != null || (e.dataset.grafico != null && !lista)) blocos.push(bloco(e, nome));
      else if (e.dataset.grafico == null && e.dataset.pagina == null && !e.closest(".calendario") && visivel(e) && !secao?.querySelector("table[data-grafico]")) blocos.push(bloco(e, nome));
    } else if (!visivel(e)) continue;
    else if (e.tagName === "DL") blocos.push({ titulo: nome, colunas: ["Item", "Valor"], linhas: [...e.querySelectorAll("dt")].map((d) => [texto(d), texto(d.nextElementSibling)]) });
    else blocos.push({ titulo: nome, colunas: ["Nome", "Detalhes"], linhas: [...e.children].filter((c) => c.tagName === "DIV").map((c) => { const [a, ...r] = [...c.querySelectorAll("p > span")].map(texto); return [a, r.join(" · ")]; }) });
  }
  return { titulo, filtros: campos.join(" · ") || texto(main.querySelector(".cabecalho p")), resumo, blocos: blocos.filter((b): b is Bloco => !!b) };
}

const DIA = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const NUM = /^-?R?\$?\s?-?\d{1,3}(\.\d{3})*(,\d+)?$|^-?\d+(,\d+)?$/;

/** Textos da tela viram números e datas no Excel. */
export function paraPlanilha(r: Relatorio): Planilha {
  const resumo = r.resumo.length ? [{ titulo: "Resumo", colunas: ["Item", "Valor"], linhas: r.resumo.map((x) => [...x]) }] : [];
  const [primeiro, ...resto] = [...resumo, ...r.blocos].map((b) => {
    const formatos: Formato[] = b.colunas.map((nome, i) => {
      const v = b.linhas.map((l) => l[i]).filter((x) => x && x !== "—");
      if (!v.length || /brinco|refer/i.test(nome)) return "texto";
      if (v.every((x) => DIA.test(x))) return "data";
      if (!v.every((x) => NUM.test(x.replace(/ /g, " ")))) return "texto";
      return v.some((x) => x.includes("R$")) ? "reais" : v.some((x) => x.includes(",")) ? "numero" : "inteiro";
    });
    return {
      titulo: b.titulo, colunas: b.colunas, formatos,
      linhas: b.linhas.map((l) => l.map((x, i) => (formatos[i] === "texto" ? x : !x || x === "—" ? null : formatos[i] === "data" ? x.replace(DIA, "$3-$2-$1") : lerNumero(x)))),
    };
  });
  return { ...(primeiro ?? { colunas: ["Sem dados"], linhas: [] }), titulo: r.titulo, nota: r.filtros, mais: resto };
}

export async function pdf(r: Relatorio, emitido: string): Promise<Blob> {
  const [{ jsPDF }, { autoTable }, { LOGO_PNG }] = await Promise.all([import("jspdf"), import("jspdf-autotable"), import("./logo")]);
  const largo = r.blocos.some((b) => b.colunas.length > 6);
  const doc = new jsPDF({ orientation: largo ? "landscape" : "portrait", unit: "mm", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  doc.setFillColor("#2E1419").rect(10, 8, w - 20, 24, "F");
  doc.setFillColor("#A83240").rect(10, 32, w - 20, 1.4, "F");
  doc.addImage(`data:image/png;base64,${LOGO_PNG}`, "PNG", 13, 10, 26, 19.8);
  doc.setTextColor("#FFFFFF").setFontSize(16).text("Matadouro JF", 44, 19);
  doc.setFontSize(9).text(`Grupo JF · Emitido em ${emitido}`, 44, 26);
  doc.setTextColor("#A83240").setFontSize(14).text(r.titulo, 10, 42);
  let y = 46;
  if (r.filtros) {
    const linhas = doc.setTextColor("#555555").setFontSize(9).splitTextToSize(r.filtros, w - 20) as string[];
    doc.text(linhas, 10, y);
    y += linhas.length * 4 + 2;
  }
  const limpo = (s: string) => s.replace(/[  ]/g, " ").replace(/→/g, ">").replace(/✓ ?/g, "");
  const tabela = (titulo: string, colunas: string[], linhas: string[][]) => {
    if (y > doc.internal.pageSize.getHeight() - 30) { doc.addPage(); y = 14; }
    doc.setTextColor("#A83240").setFontSize(11).text(limpo(titulo), 10, y + 4);
    autoTable(doc, {
      head: [colunas.map(limpo)], body: linhas.map((l) => l.map(limpo)), startY: y + 6, margin: { left: 10, right: 10 },
      styles: { fontSize: 8, cellPadding: 1.6 }, headStyles: { fillColor: "#A83240", textColor: "#FFFFFF" }, alternateRowStyles: { fillColor: "#F8F1F2" },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  };
  if (r.resumo.length) tabela("Resumo", ["Item", "Valor"], r.resumo);
  for (const b of r.blocos) tabela(b.titulo, b.colunas, b.linhas);
  return doc.output("blob");
}

/** Resumo curto em texto, para mandar ao WhatsApp cadastrado. */
export const resumoTexto = (r: Relatorio) => [`*Matadouro JF: ${r.titulo}*`, r.filtros,
  ...(r.resumo.length ? r.resumo : r.blocos.slice(0, 1).flatMap((b) => b.linhas.slice(0, 20).map((l) => [l[0], l.slice(1).join(" · ")]))).map(([a, b]) => `${a}: ${b}`)].filter(Boolean).join("\n");
