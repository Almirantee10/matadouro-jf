"use client";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { PERIODOS, type Preset } from "@/lib/periodo";

/** Filtros que valem assim que mudam, sem botão. */
export function Filtros({ children }: { children: React.ReactNode }) {
  const rota = useRouter();
  const atual = usePathname();
  const [carregando, iniciar] = useTransition();
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const aplicar = (form: HTMLFormElement, atraso: number) => {
    clearTimeout(espera.current);
    espera.current = setTimeout(() => {
      const q = new URLSearchParams([...new FormData(form)].filter(([, v]) => v) as [string, string][]);
      iniciar(() => rota.replace(q.size ? `${atual}?${q}` : atual, { scroll: false }));
    }, atraso);
  };
  return (
    <form className="cartao grade filtros sem-impressao" aria-busy={carregando}
      onChange={(e) => aplicar(e.currentTarget, ["text", "date", "number"].includes((e.target as unknown as HTMLInputElement).type) ? 600 : 0)}
      onSubmit={(e) => { e.preventDefault(); aplicar(e.currentTarget, 0); }}>
      {children}
    </form>
  );
}

export function CampoPeriodo({ preset, de, ate, comTudo, anos, disponiveis }: { preset: Preset; de?: string; ate?: string; comTudo?: boolean; anos?: string[]; disponiveis?: string[] }) {
  const [p, setP] = useState<Preset>(preset);
  return (
    <>
      <label>Período<select name="periodo" value={p} onChange={(e) => setP(e.target.value as Preset)}>
        {(comTudo || disponiveis) && <option value="tudo">Todos os anos</option>}
        {disponiveis && <option value="anos">Escolher anos</option>}
        {Object.entries(PERIODOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
      </select></label>
      {p === "personalizado" && <>
        <label>De<input type="date" name="de" defaultValue={de} /></label>
        <label>Até<input type="date" name="ate" defaultValue={ate} /></label>
      </>}
      {p === "anos" && <fieldset className="anos"><legend>Anos para comparar</legend>{disponiveis?.map((a) => <label className="linha" key={a}><input type="checkbox" name="anos" value={a} defaultChecked={anos ? anos.includes(a) : true} />{a}</label>)}</fieldset>}
    </>
  );
}
