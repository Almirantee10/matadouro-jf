import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { numero } from "@/lib/format";

type Props = { nome: string; valor: string; delta?: number | null; bomSeSobe?: boolean; evolucao?: number[]; href?: string; nota?: string; tom?: "ok" | "vencida" | "parcial" | "avencer" };

/** Cartão compacto de indicador, com comparação, minigráfico e link para os registros. */
export function Indicador({ nome, valor, delta, bomSeSobe = true, evolucao, href, nota, tom }: Props) {
  const bom = delta != null && delta !== 0 && delta > 0 === bomSeSobe;
  const max = Math.max(1e-9, ...(evolucao ?? []));
  const corpo = (
    <>
      <span className="nota">{nome}</span>
      <span className="kpi">{valor}</span>
      {delta !== undefined && (delta === null
        ? <span className="delta nota">sem base anterior</span>
        : <span className={`delta ${delta === 0 ? "" : bom ? "bom" : "ruim"}`}>{delta > 0 ? <ArrowUpRight size={14} /> : delta < 0 ? <ArrowDownRight size={14} /> : null}{numero(Math.abs(delta), 1)}% <em>vs. anterior</em></span>)}
      {nota && <span className="delta nota">{nota}</span>}
      {evolucao && evolucao.length > 1 && evolucao.some((v) => v) && (
        <svg className="mini" viewBox={`0 0 ${(evolucao.length - 1) * 10} 24`} preserveAspectRatio="none" aria-hidden>
          <polyline points={evolucao.map((v, i) => `${i * 10},${22 - (Math.max(0, v) / max) * 20}`).join(" ")} />
        </svg>
      )}
    </>
  );
  const classe = `cartao indicador${tom ? ` tom-${tom}` : ""}`;
  return href ? <Link className={classe} href={href} title={`Ver registros: ${nome}`}>{corpo}</Link> : <div className={classe}>{corpo}</div>;
}
