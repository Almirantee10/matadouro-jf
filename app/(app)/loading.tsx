export default function Carregando() {
  return (
    <div className="esqueleto" role="status" aria-label="Carregando">
      <i className="titulo" />
      <div className="grade kpis">{[1, 2, 3, 4].map((n) => <i className="bloco" key={n} />)}</div>
      <i className="grande" />
    </div>
  );
}
