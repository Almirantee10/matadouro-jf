import { CampoSenha } from "@/components/CampoSenha";
import { Formulario } from "@/components/Formulario";
import { exigir } from "@/lib/auth";
import { mudarSenha } from "../../entrar/actions";

export default async function Senha() {
  await exigir();
  return (
    <>
      <h1>Mudar senha</h1>
      <Formulario acao={mudarSenha} botao="Salvar nova senha" limpar>
        <label>Senha atual<CampoSenha name="atual" autoComplete="current-password" required /></label>
        <label>Nova senha (pelo menos 8 caracteres)<CampoSenha name="senha" autoComplete="new-password" minLength={8} required /></label>
        <label>Repita a nova senha<CampoSenha name="repetir" autoComplete="new-password" minLength={8} required /></label>
      </Formulario>
    </>
  );
}
