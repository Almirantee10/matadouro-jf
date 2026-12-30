import { CampoPeriodo, Filtros } from "@/components/Filtros";
import type { Preset } from "@/lib/periodo";

/** Título da página com os filtros de período e cliente no canto, como no painel impresso. */
export function Cabecalho({ titulo, resumo, per, clientes, cliente }: {
  titulo: string; resumo: string; per?: { preset: Preset; de: string; ate: string; anos?: string[]; disponiveis?: string[] };
  clientes?: { id: string; nome: string }[]; cliente?: string;
}) {
  return (
    <div className="cabecalho">
      <div><h1>{titulo}</h1><p>{resumo}</p></div>
      {(per || clientes) && <Filtros>
        {per && <CampoPeriodo preset={per.preset} de={per.de} ate={per.ate} anos={per.anos} disponiveis={per.disponiveis} />}
        {clientes && <label>Cliente<select name="cliente" defaultValue={cliente ?? ""}><option value="">Todos os clientes</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>}
      </Filtros>}
    </div>
  );
}

export function Cartao({ nome, valor, nota }: { nome: string; valor: string; nota?: string }) {
  return <div className="cartao indicador"><span className="nota">{nome}</span><span className="kpi">{valor}</span>{nota && <span className="nota">{nota}</span>}</div>;
}
