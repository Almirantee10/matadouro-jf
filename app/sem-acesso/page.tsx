import { sair } from "../entrar/actions";

export default function SemAcesso() {
  return <main className="entrada"><form action={sair}><h1>Sem acesso</h1><p>Seu usuário ainda não tem nenhuma tela liberada. Fale com o administrador.</p><button>Sair</button></form></main>;
}
