import { redirect } from "next/navigation";
import { Formulario } from "@/components/Formulario";
import { perfilAtual } from "@/lib/auth";
import { trocarSenha } from "../entrar/actions";

export default async function PrimeiroAcesso() {
  const p = await perfilAtual();
  if (!p?.ativo) redirect("/entrar?bloqueado=1");
  if (!p.trocar_senha) redirect("/");
  return (
    <div className="entrada">
      <Formulario acao={trocarSenha} botao="Salvar e entrar" className="">
        <img src="/logo.png" alt="Grupo JF" />
        <h1>Crie sua senha</h1>
        <p className="nota">Olá, {p.nome}. Troque a senha provisória para continuar.</p>
        <label>Nova senha<input name="senha" type="password" autoComplete="new-password" minLength={8} required /></label>
        <label>Repita a senha<input name="repetir" type="password" autoComplete="new-password" minLength={8} required /></label>
      </Formulario>
    </div>
  );
}
