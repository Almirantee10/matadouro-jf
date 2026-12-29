// Lê as abas mensais da planilha de abates.
export type Celula = unknown;
export type Aba = { sheet: string; data: Celula[][] };
export type Linha = {
  origem: string; data: string; cliente: string; brinco: string | null; parte: "inteiro" | "banda";
  peso_kg: number; preco_agro: number | null; preco_cliente: number | null;
  recebido: boolean; conta: string | null; observacao: string | null;
};

const texto = (v: Celula) => (v === null || v === undefined ? "" : String(v).trim());
const positivo = (v: Celula) => (typeof v === "number" && v > 0 ? Math.round(v * 100) / 100 : null);

export function lerAbas(abas: Aba[]): { linhas: Linha[]; ignoradas: string[] } {
  const linhas: Linha[] = [];
  const ignoradas: string[] = [];

  for (const { sheet, data } of abas) {
    const h = data.findIndex((r) => r.some((c) => texto(c) === "Data") && r.some((c) => texto(c) === "Cliente"));
    if (h < 0) continue;
    const col = data[h].findIndex((c) => texto(c) === "Data");
    const titulos = data[h].slice(col).map((c) => texto(c).toLowerCase());
    // Só as abas de abate têm estas colunas.
    if (!titulos.includes("kg") || !titulos.some((t) => t.startsWith("valor @"))) continue;

    data.slice(h + 1).forEach((linha, i) => {
      const [dia, , cliente, brinco, kg, precoAgro, , precoCliente, , ...resto] = linha.slice(col);
      if (!(dia instanceof Date) || !texto(cliente)) return;
      if (typeof kg !== "number" || kg <= 0) {
        ignoradas.push(`${sheet}, linha ${h + i + 2}: sem peso`);
        return;
      }
      let parte: Linha["parte"] = "inteiro";
      let recebido = false;
      let conta: string | null = null;
      const obs: string[] = [];
      for (const v of resto) {
        const t = texto(v);
        const m = t.toLowerCase();
        if (!t) continue;
        if (m === "banda") parte = "banda";
        else if (v === true || m === "recebido" || m === "true") recebido = true;
        else if (v === false || m === "false" || m === "em aberto") continue;
        else if (/^(bb |dinheiro$|terceiros$)/.test(m)) conta = t;
        else obs.push(t);
      }
      linhas.push({
        origem: `${sheet}:${h + i + 2}`,
        data: dia.toISOString().slice(0, 10),
        cliente: texto(cliente).replace(/\s+/g, " "),
        brinco: texto(brinco) || null,
        parte, peso_kg: Math.round(kg * 100) / 100,
        preco_agro: positivo(precoAgro), preco_cliente: positivo(precoCliente),
        recebido, conta, observacao: obs.join("; ") || null,
      });
    });
  }
  // Entre grafias diferentes do mesmo cliente, vale a mais usada.
  const usos = new Map<string, number>();
  for (const l of linhas) usos.set(l.cliente, (usos.get(l.cliente) ?? 0) + 1);
  const preferida = new Map<string, string>();
  for (const [nome] of [...usos].sort((a, b) => b[1] - a[1])) if (!preferida.has(nome.toLowerCase())) preferida.set(nome.toLowerCase(), nome);
  for (const l of linhas) l.cliente = preferida.get(l.cliente.toLowerCase())!;
  return { linhas, ignoradas };
}

export const animais = (l: { parte: string }[]) => l.reduce((n, a) => n + (a.parte === "banda" ? 0.5 : 1), 0);
