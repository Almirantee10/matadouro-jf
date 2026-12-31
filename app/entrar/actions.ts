"use server";
import { redirect } from "next/navigation";
import { servidor } from "@/lib/supabase";
import { emailDe } from "@/lib/permissoes";
import type { Estado } from "@/components/Formulario";

export async function entrar(_: Estado, f: FormData): Promise<Estado> {
  const sb = await servidor();
  const { error } = await sb.auth.signInWithPassword({ email: emailDe(String(f.get("usuario"))), password: String(f.get("senha")) });
  if (error) return { erro: error.status === 429 ? "Muitas tentativas. Aguarde alguns minutos." : "Usuário ou senha incorretos." };
  const { data: { user } } = await sb.auth.getUser();
  const { data: perfil } = await sb.from("profiles").select("ativo").eq("id", user!.id).maybeSingle();
  if (!perfil?.ativo) {
    await sb.auth.signOut();
    return { erro: "Seu acesso está bloqueado. Fale com o administrador." };
  }
  await sb.rpc("registrar_acesso");
  redirect("/");
}

export async function sair() {
  const sb = await servidor();
  await sb.auth.signOut();
  redirect("/entrar");
}

async function gravarSenha(f: FormData): Promise<Estado> {
  const senha = String(f.get("senha"));
  if (senha.length < 8) return { erro: "A senha precisa ter pelo menos 8 caracteres." };
  if (senha !== f.get("repetir")) return { erro: "As senhas não são iguais." };
  const sb = await servidor();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/entrar");
  const { data, error } = await sb.functions.invoke("admin-usuarios", { body: { acao: "minha_senha", senha } });
  if (error || data?.erro) return { erro: "Não foi possível trocar a senha. Use uma senha diferente da atual." };
  // Trocar a senha encerra a sessão atual; entra de novo com a nova.
  const { error: e2 } = await sb.auth.signInWithPassword({ email: user.email!, password: senha });
  if (e2) redirect("/entrar");
  return {};
}

/** Primeiro acesso: troca a senha provisória. */
export async function trocarSenha(_: Estado, f: FormData): Promise<Estado> {
  const r = await gravarSenha(f);
  if (r.erro) return r;
  redirect("/");
}

/** Troca feita por quem já está usando o sistema: confere a senha atual antes. */
export async function mudarSenha(_: Estado, f: FormData): Promise<Estado> {
  const sb = await servidor();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/entrar");
  const { error } = await sb.auth.signInWithPassword({ email: user.email!, password: String(f.get("atual")) });
  if (error) return { erro: error.status === 429 ? "Muitas tentativas. Aguarde alguns minutos." : "A senha atual está incorreta." };
  const r = await gravarSenha(f);
  return r.erro ? r : { ok: "Senha alterada. Use a nova no próximo acesso." };
}
