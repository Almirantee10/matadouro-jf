import escrever from "write-excel-file/universal-single-thread";
import { LOGO_PNG } from "./logo";

export type Formato = "texto" | "data" | "reais" | "numero" | "inteiro";
export type Planilha = {
  titulo: string; nota?: string; colunas: string[]; formatos?: Formato[];
  /** Datas entram como "AAAA-MM-DD". */
  linhas: (string | number | null | undefined)[][];
};

const VINHO = "#A83240", ESCURO = "#2E1419", ZEBRA = "#F8F1F2", LINHA = "#E0D5D7";
const FORMATOS = { reais: '"R$" #,##0.00;-"R$" #,##0.00', numero: "#,##0.00", inteiro: "#,##0" };

/** Monta a planilha com a logo e as cores da empresa. */
export async function excel({ titulo, nota, colunas, formatos = [], linhas }: Planilha): Promise<Blob> {
  const n = Math.max(colunas.length, 2);
  const faixa = (celula: object) => [{ ...celula, columnSpan: n }, ...Array(n - 1).fill(null)];
  const largura = colunas.map((c, i) => Math.min(48, Math.max(formatos[i] === "reais" ? 17 : 13, c.length + 4, ...linhas.map((l) => (typeof l[i] === "string" ? (l[i] as string).length + 3 : 0)))));
  if (largura.length < 2) largura.push(20);
  const borda = { bottomBorderColor: LINHA, bottomBorderStyle: "thin" as const };

  const celula = (v: string | number | null | undefined, i: number, fundo?: string) => {
    const base = { ...borda, ...(fundo && { backgroundColor: fundo }) };
    const f = formatos[i] ?? (typeof v === "number" ? "numero" : "texto");
    if (v == null || v === "") return { value: "", ...base };
    if (f === "data" && typeof v === "string") return { type: Date, value: new Date(`${v.slice(0, 10)}T00:00:00Z`), format: "dd/mm/yyyy", align: "left" as const, ...base };
    if (typeof v === "number") return { type: Number, value: v, format: FORMATOS[f as keyof typeof FORMATOS] ?? FORMATOS.numero, ...base };
    return { type: String, value: String(v), ...base };
  };

  const dados = [
    faixa({ value: "Matadouro JF  ·  Grupo JF", height: 66, backgroundColor: ESCURO, textColor: "#FFFFFF", fontSize: 17, fontWeight: "bold" as const, alignVertical: "center" as const, align: "right" as const }),
    faixa({ value: titulo, height: 26, textColor: VINHO, fontSize: 14, fontWeight: "bold" as const, alignVertical: "bottom" as const }),
    faixa({ value: `${nota ? `${nota}  ·  ` : ""}Emitido em ${new Date().toLocaleDateString("pt-BR", { timeZone: "America/Maceio" })}`, textColor: "#6B6264" }),
    faixa({ value: "" }),
    colunas.map((c, i) => ({ value: c, height: 22, fontWeight: "bold" as const, backgroundColor: VINHO, textColor: "#FFFFFF", alignVertical: "center" as const, align: (formatos[i] === "reais" || formatos[i] === "numero" || formatos[i] === "inteiro" ? "right" : "left") as "right" | "left" })),
    ...linhas.map((l, k) => colunas.map((_, i) => celula(l[i], i, k % 2 ? ZEBRA : undefined))),
  ];
  const logo = Uint8Array.from(atob(LOGO_PNG), (c) => c.charCodeAt(0));
  return escrever(dados as never, {
    columns: largura.map((width) => ({ width })), sheet: titulo.replace(/[\\/?*[\]:]/g, " ").slice(0, 31), showGridLines: false,
    orientation: n > 5 ? "landscape" : undefined,
    images: [{ content: new Blob([logo], { type: "image/png" }), contentType: "image/png", width: 104, height: 79, dpi: 96, anchor: { row: 1, column: 1 }, offsetX: 6, offsetY: 4 }],
  }).toBlob();
}

/** No navegador: gera e baixa o arquivo. */
export async function baixarExcel(arquivo: string, planilha: Planilha) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(await excel(planilha));
  a.download = `${arquivo}.xlsx`;
  a.click();
  URL.revokeObjectURL(a.href);
}
