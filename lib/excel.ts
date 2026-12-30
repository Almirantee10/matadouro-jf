import escrever from "write-excel-file/universal-single-thread";
import { LOGO_PNG } from "./logo";

export type Formato = "texto" | "data" | "reais" | "numero" | "inteiro";
export type Planilha = {
  titulo: string; nota?: string; colunas: string[]; formatos?: Formato[];
  /** Datas entram como "AAAA-MM-DD". */
  linhas: (string | number | null | undefined)[][];
  /** Outros blocos na mesma folha, um abaixo do outro. */
  mais?: Omit<Planilha, "mais" | "nota">[];
};

const VINHO = "#A83240", ESCURO = "#2E1419", ZEBRA = "#F8F1F2", LINHA = "#E0D5D7";
const FORMATOS = { reais: '"R$" #,##0.00;-"R$" #,##0.00', numero: "#,##0.00", inteiro: "#,##0" };

/** Monta a planilha com a logo e as cores da empresa. */
export async function excel({ titulo, nota, colunas, formatos = [], linhas, mais = [] }: Planilha): Promise<Blob> {
  const blocos = [{ titulo: "", colunas, formatos, linhas }, ...mais];
  const n = Math.max(2, ...blocos.map((b) => b.colunas.length));
  const faixa = (celula: object) => [{ ...celula, columnSpan: n }, ...Array(n - 1).fill(null)];
  const largura = Array.from({ length: n }, (_, i) => Math.min(48, Math.max(13, ...blocos.map((b) => (i < b.colunas.length
    ? Math.max(b.formatos?.[i] === "reais" ? 17 : 13, b.colunas[i].length + 4, ...b.linhas.map((l) => (typeof l[i] === "string" ? (l[i] as string).length + 3 : 0))) : 0)))));
  const borda = { bottomBorderColor: LINHA, bottomBorderStyle: "thin" as const };

  const celula = (v: string | number | null | undefined, formato: Formato | undefined, fundo?: string) => {
    const base = { ...borda, ...(fundo && { backgroundColor: fundo }) };
    const f = formato ?? (typeof v === "number" ? "numero" : "texto");
    if (v == null || v === "") return { value: "", ...base };
    if (f === "data" && typeof v === "string") return { type: Date, value: new Date(`${v.slice(0, 10)}T00:00:00Z`), format: "dd/mm/yyyy", align: "left" as const, ...base };
    if (typeof v === "number") return { type: Number, value: v, format: FORMATOS[f as keyof typeof FORMATOS] ?? FORMATOS.numero, ...base };
    return { type: String, value: String(v), ...base };
  };

  const dados: unknown[] = [
    faixa({ value: "Matadouro JF  ·  Grupo JF", height: 66, backgroundColor: ESCURO, textColor: "#FFFFFF", fontSize: 17, fontWeight: "bold" as const, alignVertical: "center" as const, align: "right" as const }),
    faixa({ value: titulo, height: 26, textColor: VINHO, fontSize: 14, fontWeight: "bold" as const, alignVertical: "bottom" as const }),
    faixa({ value: `${nota ? `${nota}  ·  ` : ""}Emitido em ${new Date().toLocaleDateString("pt-BR", { timeZone: "America/Maceio" })}`, textColor: "#6B6264" }),
    faixa({ value: "" }),
  ];
  for (const [ordem, b] of blocos.entries()) {
    const f = b.formatos ?? [];
    if (ordem) dados.push([], faixa({ value: b.titulo, fontWeight: "bold", textColor: VINHO }) as never);
    dados.push(b.colunas.map((c, i) => ({ value: c, height: 22, fontWeight: "bold" as const, backgroundColor: VINHO, textColor: "#FFFFFF", alignVertical: "center" as const, align: (f[i] === "reais" || f[i] === "numero" || f[i] === "inteiro" ? "right" : "left") as "right" | "left" })) as never);
    dados.push(...(b.linhas.map((l, k) => b.colunas.map((_, i) => celula(l[i], f[i], k % 2 ? ZEBRA : undefined))) as never[]));
  }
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
