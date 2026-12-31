import Link from "next/link";
import { Cabecalho, Cartao } from "@/components/Cabecalho";
import { Comparativo } from "@/components/Comparativo";
import { Expansivel } from "@/components/Expansivel";
import { Grafico } from "@/components/Grafico";
import { numero, reais } from "@/lib/format";
import { agrupar, CINZA, CORES, DIAS, diaSemana } from "@/lib/graficos";
import { kg, painel, qtd, type Busca } from "@/lib/painel";
import { animais } from "@/lib/planilha";

const PESOS = ["até 175", "175", "200", "225", "250", "275", "300", "325+"];
const POR_PAGINA = 10;
const faixaDe = (p: number) => (p < 175 ? 0 : Math.min(7, Math.floor((p - 175) / 25) + 1));
const serie = (nome: string, v: number[]) => [{ nome, cor: CORES[0], v }];

export default async function Abates({ searchParams }: { searchParams: Promise<Busca> }) {
  const { fin, s, per, abates, clientes, cores, faixas, porFaixa, texto, exportar } = await painel(searchParams);
  const n = animais(abates);
  const dias = new Set(abates.map((a) => a.data)).size;
  const porMes = porFaixa(abates, (a) => a.data, animais);
  const forte = porMes.indexOf(Math.max(0, ...porMes));
  const inteiros = abates.filter((a) => a.parte !== "banda");
  const nomes = new Map(clientes.map((c) => [c.id, c.nome]));
  const rotulos = faixas.map((f) => f.rotulo);
  const todosOrdenados = [...abates].sort((a, b) => b.data.localeCompare(a.data));
  const paginasUlt = Math.max(1, Math.ceil(todosOrdenados.length / POR_PAGINA));
  const pagUlt = Math.min(paginasUlt, Math.max(1, Number(s.ultimosPag) || 1));
  const ultimos = todosOrdenados.slice((pagUlt - 1) * POR_PAGINA, pagUlt * POR_PAGINA);
  const linkUlt = (n2: number) => `?${new URLSearchParams({ ...Object.fromEntries(Object.entries(s).filter(([, v]) => v) as [string, string][]), ultimosPag: String(n2) })}`;
  const porCliente = new Map<string, typeof abates>();
  for (const a of abates) porCliente.set(a.cliente_id, [...(porCliente.get(a.cliente_id) ?? []), a]);
  const clientesComAbate = [...porCliente.entries()]
    .map(([id, lista]) => ({ id, nome: nomes.get(id) ?? "Cliente excluído", lista: [...lista].sort((a, b) => b.data.localeCompare(a.data)) }))
    .sort((a, b) => a.nome.localeCompare(b.nome));

  return (
    <>
      <Cabecalho titulo="Abates" resumo={`Ritmo, peso e registro diário dos animais, ${texto}`} per={per} clientes={clientes} cliente={s.cliente} />
      <div className="numeros">
        <Cartao nome="Dias com abate" valor={numero(dias)} nota={dias ? `${numero(n / dias, 1)} animais por dia` : undefined} />
        <Cartao nome="Mês mais forte" valor={n ? `${rotulos[forte]} · ${qtd(porMes[forte])}` : "—"} nota="animais abatidos" />
        <Cartao nome="Vendas em banda" valor={numero(abates.length - inteiros.length)} nota="meio animal cada" />
        <Cartao nome="Maior carcaça" valor={inteiros.length ? `${numero(Math.max(...inteiros.map((a) => Number(a.peso_kg))))} kg` : "—"} nota="peso individual" />
      </div>
      {per.anos && <>
        <Comparativo titulo="Animais abatidos: comparação entre anos" anos={per.anos} itens={abates} data={(a) => a.data} medida={animais} exportar={exportar} />
        <Comparativo titulo="Carne pesada: comparação entre anos" anos={per.anos} itens={abates} data={(a) => a.data} medida={kg} formato="kg" exportar={exportar} />
      </>}
      <div className="duas">
        <Grafico titulo="Animais abatidos por mês" rotulos={rotulos} series={serie("Animais", porMes)} exportar={exportar} tipos={["barras", "tabela"]} />
        <Grafico titulo="Abates por dia da semana" rotulos={DIAS} series={serie("Animais", agrupar(abates, 7, (a) => diaSemana(a.data)).map(animais))} exportar={exportar} tipos={["barras", "tabela"]} />
        <Grafico titulo="Distribuição de peso" nota="Animais inteiros por faixa de peso, em kg" rotulos={PESOS} series={serie("Animais", agrupar(inteiros, PESOS.length, (a) => faixaDe(Number(a.peso_kg))).map((g) => g.length))} exportar={exportar} tipos={["barras", "tabela"]} />
        <Expansivel titulo="Últimos lançamentos">
          <div className="rolagem"><table>
            <thead><tr><th>Data</th><th>Cliente</th><th>Tipo</th><th className="num">Peso</th>{fin && <><th className="num">@</th><th className="num">Valor</th></>}</tr></thead>
            <tbody>{ultimos.map((a) => {
              const v = a.abate_valores, unit = v?.preco_cliente ?? v?.preco_agro;
              return (
                <tr key={a.id}>
                  <td>{a.data.slice(8, 10)}/{a.data.slice(5, 7)}</td>
                  <td><i className="ponto-cor" style={{ background: cores.get(a.cliente_id) ?? CINZA }} />{nomes.get(a.cliente_id) ?? a.clientes?.nome}</td>
                  <td>{a.parte === "banda" ? "Banda" : "Inteiro"}</td><td className="num">{numero(Number(a.peso_kg))} kg</td>
                  {fin && <><td className="num">{unit == null ? "—" : numero(Number(unit), 2)}</td><td className="num">{reais(Number(v?.valor ?? 0))}</td></>}
                </tr>
              );
            })}</tbody>
          </table></div>
          {paginasUlt > 1 && <div className="acoes">
            {pagUlt > 1 && <Link className="botao claro pequeno" href={linkUlt(pagUlt - 1)}>Anterior</Link>}
            <span className="nota">Página {pagUlt} de {paginasUlt}</span>
            {pagUlt < paginasUlt && <Link className="botao claro pequeno" href={linkUlt(pagUlt + 1)}>Próxima</Link>}
          </div>}
        </Expansivel>
        {clientesComAbate.map((c) => (
          <Expansivel titulo={c.nome} key={c.id}>
            <div className="rolagem"><table>
              <thead><tr><th>Data</th><th>Tipo</th><th className="num">Peso</th>{fin && <><th className="num">@</th><th className="num">Valor</th></>}</tr></thead>
              <tbody>
                {c.lista.map((a) => {
                  const v = a.abate_valores, unit = v?.preco_cliente ?? v?.preco_agro;
                  return (
                    <tr key={a.id}>
                      <td>{a.data.slice(8, 10)}/{a.data.slice(5, 7)}</td>
                      <td>{a.parte === "banda" ? "Banda" : "Inteiro"}</td><td className="num">{numero(Number(a.peso_kg))} kg</td>
                      {fin && <><td className="num">{unit == null ? "—" : numero(Number(unit), 2)}</td><td className="num">{reais(Number(v?.valor ?? 0))}</td></>}
                    </tr>
                  );
                })}
                <tr><td><b>Total</b></td><td /><td className="num"><b>{numero(c.lista.reduce((t, a) => t + Number(a.peso_kg), 0), 1)} kg</b></td>
                  {fin && <><td /><td className="num"><b>{reais(c.lista.reduce((t, a) => t + Number(a.abate_valores?.valor ?? 0), 0))}</b></td></>}</tr>
              </tbody>
            </table></div>
          </Expansivel>
        ))}
      </div>
    </>
  );
}
