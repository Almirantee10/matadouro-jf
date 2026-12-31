-- Cadastro de produtos: preço padrão da arroba e dos subprodutos, usado para pré-preencher o lançamento.
create table public.produtos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (trim(nome) <> ''),
  tipo text not null default 'subproduto' check (tipo in ('arroba', 'subproduto')),
  unidade text not null default 'kg' check (unidade in ('arroba', 'kg', '@', 'cabeça', 'L', 'un')),
  preco numeric(12,2) not null default 0 check (preco >= 0),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create unique index produtos_nome on public.produtos (lower(trim(nome)));
alter table public.produtos enable row level security;
revoke all on public.produtos from anon, authenticated;
grant select, insert, update on public.produtos to authenticated;
create policy ler on public.produtos for select to authenticated using (app.financeiro());
create policy criar on public.produtos for insert to authenticated with check (app.financeiro() and app.pode('financeiro', 'criar'));
create policy alterar on public.produtos for update to authenticated using (app.financeiro() and app.pode('financeiro', 'criar')) with check (app.financeiro() and app.pode('financeiro', 'criar'));
create trigger historico after insert or update or delete on public.produtos for each row execute function app.registrar('id');

-- Começa com os produtos já usados no sistema, com preço zerado até o administrador cadastrar.
insert into public.produtos (nome, tipo, unidade) values
  ('Arroba', 'arroba', 'arroba'),
  ('Buchada', 'subproduto', 'kg'),
  ('Carne de dentro', 'subproduto', 'kg'),
  ('Sangria', 'subproduto', 'un'),
  ('Limpeza', 'subproduto', 'un'),
  ('Porco', 'subproduto', 'kg'),
  ('Banha', 'subproduto', 'kg'),
  ('Couro', 'subproduto', 'un');
