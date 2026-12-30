import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { assinatura } from "./asaas";
import { bloqueia } from "./assinatura";
import { servidor } from "./supabase";
import { paginaInicial, pode, type Acao, type Modulo, type Perfil } from "./permissoes";

export const perfilAtual = cache(async () => {
  const sb = await servidor();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data } = await sb.from("profiles").select("*").eq("id", user.id).maybeSingle();
  return data as Perfil | null;
});

export async function exigir(modulo?: Modulo, acao: Acao = "ver") {
  const p = await perfilAtual();
  if (!p?.ativo) redirect("/entrar?bloqueado=1");
  if (p.trocar_senha) redirect("/primeiro-acesso");
  if (modulo && !pode(p, modulo, acao)) redirect(paginaInicial(p));
  // Assinatura vencida: o sistema fica só para consulta.
  if (modulo && acao !== "ver" && acao !== "exportar") await exigirAssinatura();
  return p;
}

export async function exigirAssinatura() {
  const a = await assinatura();
  if (a && bloqueia(a.situacao)) redirect("/assinatura");
}

export async function exigirAdmin() {
  const p = await exigir();
  if (p.nivel !== "administrador") redirect(paginaInicial(p));
  return p;
}
