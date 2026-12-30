export const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const numero = (v: number, casas = 0) => v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
export const data = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
export const hoje = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Araguaina" }).format(new Date());
export const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
/** Aceita "1.234,5", "234,5" e "234.5". */
export const lerNumero = (s: unknown) => {
  const t = String(s ?? "").replace(/R\$|\s/g, "");
  if (!t) return null;
  // Sem vírgula, "1.500" e "12.000.000" são milhares; "234.5" continua sendo decimal.
  const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : /^[1-9]\d{0,2}(\.\d{3})+$/.test(t) ? t.replace(/\./g, "") : t);
  return Number.isFinite(n) ? n : null;
};
