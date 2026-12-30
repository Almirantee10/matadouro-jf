export const MODULOS = [
  { id: "painel", nome: "Painel e gráficos", acoes: ["ver", "exportar"] },
  { id: "abates", nome: "Abates", acoes: ["ver", "criar", "editar", "excluir", "exportar"] },
  { id: "clientes", nome: "Clientes", acoes: ["ver", "criar", "editar", "excluir"] },
  { id: "vendas", nome: "Vendas", acoes: ["ver", "criar", "editar", "excluir"] },
  { id: "financeiro", nome: "Contas a receber", acoes: ["ver", "criar", "editar", "excluir", "exportar"] },
] as const;
export const ACOES = ["ver", "criar", "editar", "excluir", "exportar"] as const;

export type Modulo = (typeof MODULOS)[number]["id"];
export type Acao = (typeof ACOES)[number];
export type Permissoes = Partial<Record<Modulo, Partial<Record<Acao, boolean>>>>;
export type Perfil = {
  whatsapp?: string | null;
  id: string; username: string; nome: string; cargo: string | null;
  nivel: "administrador" | "editor" | "visualizador";
  ativo: boolean; trocar_senha: boolean; ve_financeiro: boolean;
  permissoes: Permissoes; ultimo_acesso: string | null;
};

export const pode = (p: Perfil, m: Modulo, a: Acao) => p.nivel === "administrador" || !!p.permissoes?.[m]?.[a];
export const veFinanceiro = (p: Perfil) => p.nivel === "administrador" || p.ve_financeiro;
export const paginaInicial = (p: Perfil) =>
  pode(p, "painel", "ver") ? "/" : pode(p, "abates", "ver") ? "/abates" : pode(p, "abates", "criar") ? "/abates/novo" : pode(p, "clientes", "ver") ? "/clientes" : "/sem-acesso";

export const emailDe = (usuario: string) => `${usuario.trim().toLowerCase()}@matadourojf.local`;
