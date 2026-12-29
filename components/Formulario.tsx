"use client";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { avisar } from "./Aviso";
import { useNaoSalvo } from "./useNaoSalvo";

export type Estado = { erro?: string; ok?: string; repetido?: boolean };
type Acao = (estado: Estado, dados: FormData) => Promise<Estado>;

/** Formulário com mensagem de erro, aviso de sucesso, botão travado enquanto envia e alerta ao sair sem salvar. */
export function Formulario({ acao, botao, className = "cartao", limpar = false, children }: {
  acao: Acao; botao: string; className?: string; limpar?: boolean; children: React.ReactNode;
}) {
  const [estado, enviar, enviando] = useActionState(acao, {});
  const [mexido, setMexido] = useState(false);
  const ref = useRef<HTMLFormElement>(null);
  useNaoSalvo(mexido && !enviando);
  useEffect(() => {
    if (estado.erro) return setMexido(true);
    if (estado.ok) { avisar(estado.ok); if (limpar) ref.current?.reset(); }
  }, [estado, limpar]);
  return (
    <form ref={ref} className={className} onInput={() => setMexido(true)} onSubmit={(e) => {
      // Envio manual para o React não apagar o que foi digitado quando há erro.
      e.preventDefault();
      const dados = new FormData(e.currentTarget);
      setMexido(false);
      startTransition(() => enviar(dados));
    }}>
      {children}
      {estado.erro && <p className="erro" role="alert">{estado.erro}</p>}
      <div><button disabled={enviando}>{enviando ? "Salvando…" : botao}</button></div>
    </form>
  );
}

export function Confirmar({ acao, texto, pergunta, className = "perigo pequeno" }: {
  acao: () => Promise<void>; texto: React.ReactNode; pergunta: string; className?: string;
}) {
  const [enviando, setEnviando] = useState(false);
  return (
    <form onSubmit={async (e) => {
      e.preventDefault();
      if (!confirm(pergunta)) return;
      setEnviando(true);
      try { await acao(); avisar("Alteração salva."); } catch { avisar("Não foi possível salvar. Tente novamente.", "erro"); }
      setEnviando(false);
    }}>
      <button className={className} disabled={enviando}>{texto}</button>
    </form>
  );
}
