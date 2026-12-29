import { MESES } from "./format";

export const PERIODOS = { hoje: "Hoje", ontem: "Ontem", semana: "Esta semana", mes: "Este mês", mes_anterior: "Mês anterior", ano: "Este ano", personalizado: "Personalizado" } as const;
export type Preset = keyof typeof PERIODOS | "tudo";
export type Intervalo = { de: string; ate: string };
export type Periodo = Intervalo & { preset: Preset; anterior: Intervalo | null };

const data = (iso: string) => new Date(`${iso}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (ano: number, mes: number, dia: number) => new Date(Date.UTC(ano, mes, dia));
export const somarDias = (d: string, n: number) => iso(new Date(data(d).getTime() + n * 86400000));
/** Mesmo dia N meses antes, sem passar do fim do mês. */
const mesesAtras = (d: string, n: number) => {
  const x = data(d), ultimo = utc(x.getUTCFullYear(), x.getUTCMonth() - n + 1, 0).getUTCDate();
  return iso(utc(x.getUTCFullYear(), x.getUTCMonth() - n, Math.min(x.getUTCDate(), ultimo)));
};
const DATA = /^\d{4}-\d{2}-\d{2}$/;

export function periodo(s: { periodo?: string; de?: string; ate?: string }, hoje: string, padrao: Preset): Periodo {
  const p = (s.periodo && (s.periodo in PERIODOS || s.periodo === "tudo") ? s.periodo : padrao) as Preset;
  const de = (d: string, a: string, anterior: Intervalo | null): Periodo => ({ preset: p, de: d, ate: a, anterior });
  const mes = hoje.slice(0, 8) + "01";
  if (p === "hoje" || p === "ontem") {
    const d = p === "hoje" ? hoje : somarDias(hoje, -1);
    return de(d, d, { de: somarDias(d, -1), ate: somarDias(d, -1) });
  }
  if (p === "semana") {
    const segunda = somarDias(hoje, -((data(hoje).getUTCDay() + 6) % 7));
    return de(segunda, hoje, { de: somarDias(segunda, -7), ate: somarDias(hoje, -7) });
  }
  if (p === "mes") return de(mes, hoje, { de: mesesAtras(mes, 1), ate: mesesAtras(hoje, 1) });
  if (p === "mes_anterior") {
    const ini = mesesAtras(mes, 1), antes = mesesAtras(mes, 2);
    return de(ini, somarDias(mes, -1), { de: antes, ate: somarDias(ini, -1) });
  }
  if (p === "personalizado") {
    let d = DATA.test(s.de ?? "") ? s.de! : mes, a = DATA.test(s.ate ?? "") ? s.ate! : hoje;
    if (d > a) [d, a] = [a, d];
    const n = Math.round((data(a).getTime() - data(d).getTime()) / 86400000) + 1;
    return de(d, a, { de: somarDias(d, -n), ate: somarDias(d, -1) });
  }
  if (p === "tudo") return de("0000-01-01", "9999-12-31", null);
  const ano = hoje.slice(0, 4) + "-01-01";
  return de(ano, hoje, { de: mesesAtras(ano, 12), ate: mesesAtras(hoje, 12) });
}

export const dentro = (d: string, i: Intervalo) => d >= i.de && d <= i.ate;

/** Divide o intervalo em dias (até 2 meses) ou em meses, para os gráficos. */
export function baldes(i: Intervalo): (Intervalo & { rotulo: string })[] {
  const dias = Math.round((data(i.ate).getTime() - data(i.de).getTime()) / 86400000) + 1;
  if (dias <= 62) return Array.from({ length: dias }, (_, n) => { const d = somarDias(i.de, n); return { de: d, ate: d, rotulo: `${d.slice(8)}/${d.slice(5, 7)}` }; });
  const lista: (Intervalo & { rotulo: string })[] = [];
  const variosAnos = i.de.slice(0, 4) !== i.ate.slice(0, 4);
  for (let m = i.de.slice(0, 8) + "01"; m <= i.ate && lista.length < 36; m = mesesAtras(m, -1)) {
    const fim = somarDias(mesesAtras(m, -1), -1);
    lista.push({ de: m < i.de ? i.de : m, ate: fim > i.ate ? i.ate : fim, rotulo: MESES[Number(m.slice(5, 7)) - 1] + (variosAnos ? `/${m.slice(2, 4)}` : "") });
  }
  return lista;
}

/** Variação em %. Sem base de comparação devolve null. */
export const variacao = (atual: number, antes: number) => (antes ? ((atual - antes) / Math.abs(antes)) * 100 : null);
