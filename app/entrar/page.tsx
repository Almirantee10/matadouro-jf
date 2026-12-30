import { CampoSenha } from "@/components/CampoSenha";
import { Formulario } from "@/components/Formulario";
import { entrar } from "./actions";

export default async function Entrar({ searchParams }: { searchParams: Promise<{ bloqueado?: string }> }) {
  const { bloqueado } = await searchParams;
  return (
    <main className="entrada">
      <Formulario acao={entrar} botao="Entrar" className="">
        <img src="/logo.webp" alt="Grupo JF" width={340} height={258} />
        <h1>Matadouro JF</h1>
        {bloqueado && <p className="erro">Seu acesso não está liberado. Fale com o administrador.</p>}
        <label>Nome de usuário<input name="usuario" autoComplete="username" autoCapitalize="none" required /></label>
        <label>Senha<CampoSenha name="senha" autoComplete="current-password" required /></label>
        <p className="nota">Esqueceu a senha? Peça uma nova ao administrador.</p>
      </Formulario>
    </main>
  );
}
