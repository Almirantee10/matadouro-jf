"use client";
export default function Erro({ reset }: { reset: () => void }) {
  return <main><div className="cartao"><h1>Algo deu errado</h1><p>Não foi possível carregar esta tela.</p><div><button onClick={reset}>Tentar de novo</button></div></div></main>;
}
