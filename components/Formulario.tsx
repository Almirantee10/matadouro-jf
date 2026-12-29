"use client";
import { startTransition, useActionState, useEffect, useRef } from "react";

export type Estado = { erro?: string; ok?: string };
type Acao = (estado: Estado, dados: FormData) => Promise<Estado>;

/** Formulário com mensagem de erro/sucesso e botão travado enquanto envia. */
export function Formulario({ acao, botao, className = "cartao", limpar = false, children }: {
  acao: Acao; botao: string; className?: string; limpar?: boolean; children: React.ReactNode;
}) {
  const [estado, enviar, enviando] = useActionState(acao, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (limpar && estado.ok) ref.current?.reset(); }, [estado, limpar]);
  return (
    <form ref={ref} className={className} onSubmit={(e) => {
      // Envio manual para o React não apagar o que foi digitado quando há erro.
      e.preventDefault();
      const dados = new FormData(e.currentTarget);
      startTransition(() => enviar(dados));
    }}>
      {children}
      {estado.erro && <p className="erro" role="alert">{estado.erro}</p>}
      {estado.ok && <p className="ok" role="status">{estado.ok}</p>}
      <div><button disabled={enviando}>{enviando ? "Aguarde…" : botao}</button></div>
    </form>
  );
}

export function Confirmar({ acao, texto, pergunta, className = "perigo pequeno" }: {
  acao: () => Promise<void>; texto: string; pergunta: string; className?: string;
}) {
  return (
    <form action={acao} onSubmit={(e) => { if (!confirm(pergunta)) e.preventDefault(); }}>
      <button className={className}>{texto}</button>
    </form>
  );
}
