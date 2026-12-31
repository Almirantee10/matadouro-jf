export function EmBreve({ titulo }: { titulo: string }) {
  return (
    <>
      <h1>{titulo}</h1>
      <section className="cartao em-breve">
        <h2>Em breve</h2>
        <p className="nota">Esta área do Grupo JF ainda está sendo preparada.</p>
      </section>
    </>
  );
}
