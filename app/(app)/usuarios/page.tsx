import Link from "next/link";
import { Formulario } from "@/components/Formulario";
import { exigirAdmin } from "@/lib/auth";
import type { Perfil } from "@/lib/permissoes";
import { servidor } from "@/lib/supabase";
import { salvarUsuario } from "./actions";
import { Acessos } from "./Campos";

export default async function Usuarios({ searchParams }: { searchParams: Promise<{ editar?: string }> }) {
  await exigirAdmin();
  const { editar } = await searchParams;
  const sb = await servidor();
  const { data } = await sb.from("profiles").select("*").order("nome");
  const lista = (data ?? []) as Perfil[];
  const atual = lista.find((u) => u.id === editar);
  const quando = (v: string | null) => (v ? new Date(v).toLocaleString("pt-BR", { timeZone: "America/Araguaina", dateStyle: "short", timeStyle: "short" }) : "Nunca entrou");
  return (
    <>
      <h1>Usuários e permissões</h1>
      <section className="cartao rolagem">
        <table>
          <thead><tr><th>Nome</th><th>Usuário</th><th>Nível</th><th>Cargo</th><th>Último acesso</th><th>Situação</th><th /></tr></thead>
          <tbody>{lista.map((u) => (
            <tr key={u.id}>
              <td>{u.nome}</td><td>{u.username}</td><td>{u.nivel}</td><td>{u.cargo ?? "—"}</td><td>{quando(u.ultimo_acesso)}</td>
              <td><span className={u.ativo && !u.trocar_senha ? "etiqueta" : "etiqueta pendente"}>{!u.ativo ? "Bloqueado" : u.trocar_senha ? "Primeiro acesso" : "Ativo"}</span></td>
              <td><Link className="botao claro pequeno" href={`/usuarios?editar=${u.id}`}>Editar</Link></td>
            </tr>
          ))}</tbody>
        </table>
      </section>
      <Formulario key={atual?.id ?? "novo"} acao={salvarUsuario.bind(null, atual?.id ?? null)} botao={atual ? "Salvar usuário" : "Criar usuário"} limpar={!atual}>
        <h2>{atual ? `Editar ${atual.nome}` : "Novo usuário"}</h2>
        <div className="grade">
          <label>Nome<input name="nome" defaultValue={atual?.nome} required /></label>
          <label>Nome de usuário<input name="username" autoCapitalize="none" autoComplete="off" defaultValue={atual?.username} disabled={!!atual} required={!atual} placeholder="joao.silva" /></label>
          <label>{atual ? "Nova senha provisória (opcional)" : "Senha provisória"}<input name="senha" type="text" autoComplete="off" minLength={8} required={!atual} /></label>
          <label>Cargo<input name="cargo" defaultValue={atual?.cargo ?? ""} /></label>
          {atual && <label className="linha"><input type="checkbox" name="ativo" defaultChecked={atual.ativo} />Acesso liberado</label>}
        </div>
        <Acessos atual={atual} />
        {atual && <Link href="/usuarios">Cancelar</Link>}
      </Formulario>
    </>
  );
}
