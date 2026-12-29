// Cria e altera usuários. A chave de serviço existe só aqui, no Supabase.
import { createClient } from "jsr:@supabase/supabase-js@2";

const DOMINIO = "matadourojf.local";
const json = (body: unknown, status = 200) => Response.json(body, { status });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ erro: "Método não permitido" }, 405);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const token = req.headers.get("Authorization")?.replace("Bearer ", "") ?? "";
  const { data: { user } } = await admin.auth.getUser(token);
  if (!user) return json({ erro: "Entre novamente no sistema" }, 401);
  const { data: eu } = await admin.from("profiles").select("nivel, ativo, trocar_senha").eq("id", user.id).single();
  if (!eu?.ativo) return json({ erro: "Usuário bloqueado" }, 403);

  const b = await req.json().catch(() => ({}));
  const senhaOk = typeof b.senha === "string" && b.senha.length >= 8;

  if (b.acao === "minha_senha") {
    if (!senhaOk) return json({ erro: "A senha precisa ter pelo menos 8 caracteres" }, 400);
    const { error } = await admin.auth.admin.updateUserById(user.id, { password: b.senha });
    if (error) return json({ erro: "Não foi possível trocar a senha. Use uma senha diferente da atual." }, 400);
    await admin.from("profiles").update({ trocar_senha: false }).eq("id", user.id);
    return json({ ok: true });
  }

  if (eu.nivel !== "administrador" || eu.trocar_senha) return json({ erro: "Somente o administrador" }, 403);

  const perfil = {
    nome: String(b.nome ?? "").trim(),
    cargo: String(b.cargo ?? "").trim() || null,
    nivel: b.nivel,
    ativo: b.ativo !== false,
    ve_financeiro: !!b.ve_financeiro,
    permissoes: b.permissoes ?? {},
  };
  if (!perfil.nome) return json({ erro: "Informe o nome" }, 400);

  if (b.acao === "criar") {
    const username = String(b.username ?? "").trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) return json({ erro: "Usuário: 3 a 30 letras minúsculas, números, ponto ou traço" }, 400);
    if (!senhaOk) return json({ erro: "A senha provisória precisa ter pelo menos 8 caracteres" }, 400);
    const { data, error } = await admin.auth.admin.createUser({ email: `${username}@${DOMINIO}`, password: b.senha, email_confirm: true });
    if (error) return json({ erro: "Este nome de usuário já existe" }, 400);
    const { error: e2 } = await admin.from("profiles").insert({ id: data.user.id, username, ...perfil });
    if (e2) {
      await admin.auth.admin.deleteUser(data.user.id);
      return json({ erro: "Não foi possível criar o usuário" }, 400);
    }
    return json({ ok: true });
  }

  if (b.acao === "editar") {
    if (b.id === user.id && (perfil.nivel !== "administrador" || !perfil.ativo)) {
      return json({ erro: "Você não pode tirar o seu próprio acesso de administrador" }, 400);
    }
    if (b.senha) {
      if (!senhaOk) return json({ erro: "A senha provisória precisa ter pelo menos 8 caracteres" }, 400);
      const { error } = await admin.auth.admin.updateUserById(b.id, { password: b.senha });
      if (error) return json({ erro: "Não foi possível redefinir a senha" }, 400);
    }
    const { error } = await admin.from("profiles").update({ ...perfil, ...(b.senha && b.id !== user.id ? { trocar_senha: true } : {}) }).eq("id", b.id);
    if (error) return json({ erro: "Não foi possível salvar" }, 400);
    return json({ ok: true });
  }

  return json({ erro: "Ação desconhecida" }, 400);
});
