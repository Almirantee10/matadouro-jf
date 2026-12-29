-- Etapa 1: usuários, permissões, clientes, abates e histórico.
create schema if not exists app;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9._-]{3,30}$'),
  nome text not null,
  cargo text,
  nivel text not null default 'visualizador' check (nivel in ('administrador','editor','visualizador')),
  ativo boolean not null default true,
  trocar_senha boolean not null default true,
  ve_financeiro boolean not null default false,
  permissoes jsonb not null default '{}'::jsonb,
  ultimo_acesso timestamptz,
  criado_em timestamptz not null default now()
);

create function app.ativo() returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id = (select auth.uid()) and ativo and not trocar_senha)
$$;

create function app.admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id = (select auth.uid()) and ativo and not trocar_senha and nivel = 'administrador')
$$;

create function app.pode(modulo text, acao text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles p where p.id = (select auth.uid()) and p.ativo and not p.trocar_senha
    and (p.nivel = 'administrador' or coalesce((p.permissoes -> modulo ->> acao)::boolean, false)))
$$;

create function app.financeiro() returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id = (select auth.uid()) and ativo and not trocar_senha
    and (nivel = 'administrador' or ve_financeiro))
$$;

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) > 0),
  tipo text,
  telefone text,
  documento text,
  prazo_dias int not null default 0 check (prazo_dias >= 0),
  observacao text,
  criado_em timestamptz not null default now(),
  excluido_em timestamptz
);
create unique index clientes_nome_unico on public.clientes (lower(trim(nome)));

create table public.abates (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  cliente_id uuid not null references public.clientes(id),
  brinco text,
  sexo text check (sexo in ('M','F')),
  parte text not null default 'inteiro' check (parte in ('inteiro','banda')),
  peso_kg numeric(8,2) not null check (peso_kg > 0 and peso_kg < 2000),
  observacao text,
  origem text unique,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  excluido_em timestamptz
);
create index abates_data_idx on public.abates (data);
create index abates_cliente_idx on public.abates (cliente_id);

-- Valores ficam em tabela separada: quem não vê financeiro nem recebe os dados.
create table public.abate_valores (
  abate_id uuid primary key references public.abates(id) on delete cascade,
  unidade text not null default 'arroba' check (unidade in ('arroba','quilo','animal')),
  preco_cliente numeric(12,2) check (preco_cliente >= 0),
  preco_agro numeric(12,2) check (preco_agro >= 0),
  valor numeric(14,2) not null default 0,
  valor_agro numeric(14,2) not null default 0,
  recebido boolean not null default false,
  conta text
);

create function app.calcular_valor() returns trigger language plpgsql security definer set search_path = '' as $$
declare kg numeric;
begin
  select peso_kg into kg from public.abates where id = new.abate_id;
  new.valor_agro := round(coalesce(new.preco_agro,0) * kg / 15, 2);
  new.valor := case
    when new.preco_cliente is null or new.preco_cliente = 0 then new.valor_agro
    when new.unidade = 'arroba' then round(new.preco_cliente * kg / 15, 2)
    when new.unidade = 'quilo' then round(new.preco_cliente * kg, 2)
    else new.preco_cliente end;
  return new;
end $$;
create trigger calcular_valor before insert or update on public.abate_valores for each row execute function app.calcular_valor();

-- Todo abate tem valores: herda o último preço usado para o cliente.
create function app.valores_padrao() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.abate_valores (abate_id, unidade, preco_cliente, preco_agro)
    select new.id, coalesce(u.unidade,'arroba'), u.preco_cliente, u.preco_agro
    from (select 1) x left join lateral (
      select v.unidade, v.preco_cliente, v.preco_agro from public.abates a
      join public.abate_valores v on v.abate_id = a.id
      where a.cliente_id = new.cliente_id and a.id <> new.id and a.excluido_em is null
      order by a.data desc, a.criado_em desc limit 1) u on true;
  elsif new.peso_kg <> old.peso_kg then
    update public.abate_valores set abate_id = abate_id where abate_id = new.id;
  end if;
  return null;
end $$;
create trigger valores_padrao after insert or update on public.abates for each row execute function app.valores_padrao();

-- Excluir e restaurar exigem a permissão de excluir; alterar o resto exige editar.
create function app.conferir_alteracao() returns trigger language plpgsql security definer set search_path = '' as $$
declare modulo text := tg_argv[0];
begin
  if (select auth.uid()) is null then return new; end if;
  if new.excluido_em is distinct from old.excluido_em and not app.pode(modulo,'excluir') then
    raise exception 'Sem permissão para excluir';
  end if;
  if (to_jsonb(new) - 'excluido_em') is distinct from (to_jsonb(old) - 'excluido_em') and not app.pode(modulo,'editar') then
    raise exception 'Sem permissão para editar';
  end if;
  return new;
end $$;
create trigger conferir before update on public.abates for each row execute function app.conferir_alteracao('abates');
create trigger conferir before update on public.clientes for each row execute function app.conferir_alteracao('clientes');

create table public.historico (
  id bigint generated always as identity primary key,
  tabela text not null,
  registro_id uuid not null,
  acao text not null,
  antes jsonb,
  depois jsonb,
  usuario_id uuid,
  em timestamptz not null default now()
);
create index historico_em_idx on public.historico (em desc);

create function app.registrar() returns trigger language plpgsql security definer set search_path = '' as $$
declare a jsonb; d jsonb;
begin
  if tg_op <> 'INSERT' then a := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then d := to_jsonb(new); end if;
  if (a - 'ultimo_acesso') is not distinct from (d - 'ultimo_acesso') then return null; end if;
  insert into public.historico (tabela, registro_id, acao, antes, depois, usuario_id)
  values (tg_table_name, (coalesce(d, a) ->> tg_argv[0])::uuid, lower(tg_op), a, d, (select auth.uid()));
  return null;
end $$;
create trigger historico after insert or update or delete on public.abates for each row execute function app.registrar('id');
create trigger historico after insert or update or delete on public.clientes for each row execute function app.registrar('id');
create trigger historico after update or delete on public.abate_valores for each row execute function app.registrar('abate_id');
create trigger historico after insert or update or delete on public.profiles for each row execute function app.registrar('id');

alter table public.profiles enable row level security;
alter table public.clientes enable row level security;
alter table public.abates enable row level security;
alter table public.abate_valores enable row level security;
alter table public.historico enable row level security;

-- Perfis: cada um lê o seu; só o administrador lê todos. Escrita só pela função admin-usuarios.
create policy ler on public.profiles for select to authenticated using (id = (select auth.uid()) or app.admin());

create policy ler on public.clientes for select to authenticated using (app.pode('clientes','ver') or app.pode('abates','ver') or app.pode('painel','ver'));
create policy criar on public.clientes for insert to authenticated with check (app.pode('clientes','criar'));
create policy alterar on public.clientes for update to authenticated using (app.pode('clientes','editar') or app.pode('clientes','excluir')) with check (true);

create policy ler on public.abates for select to authenticated using (app.pode('abates','ver') or app.pode('painel','ver'));
create policy criar on public.abates for insert to authenticated with check (app.pode('abates','criar'));
create policy alterar on public.abates for update to authenticated using (app.pode('abates','editar') or app.pode('abates','excluir')) with check (true);

create policy ler on public.abate_valores for select to authenticated using (app.financeiro() and (app.pode('abates','ver') or app.pode('painel','ver')));
-- Quem só pode criar ajusta apenas o preço do que está gravando na mesma transação.
create policy alterar on public.abate_valores for update to authenticated using (app.financeiro() and (app.pode('abates','editar')
  or (app.pode('abates','criar') and exists (select 1 from public.abates a where a.id = abate_id and a.criado_por = (select auth.uid()) and a.criado_em = now())))) with check (true);

create policy ler on public.historico for select to authenticated using (app.admin());

grant usage on schema app to authenticated;
revoke execute on all functions in schema app from public;
grant execute on function app.ativo(), app.admin(), app.pode(text,text), app.financeiro() to authenticated;

revoke all on all tables in schema public from anon, authenticated;
grant select on public.profiles, public.historico to authenticated;
grant select, insert, update on public.clientes, public.abates to authenticated;
grant select, update on public.abate_valores to authenticated;

-- Grava um lote de abates e seus preços de uma vez.
create function public.salvar_lote(p_data date, p_cliente uuid, p_itens jsonb, p_unidade text default 'arroba', p_preco numeric default null, p_preco_agro numeric default null)
returns int language plpgsql security invoker set search_path = '' as $$
declare item jsonb; novo uuid; n int := 0;
begin
  for item in select * from jsonb_array_elements(p_itens) loop
    novo := gen_random_uuid();
    insert into public.abates (id, data, cliente_id, brinco, sexo, parte, peso_kg)
    values (novo, p_data, p_cliente, nullif(trim(item->>'brinco'),''), nullif(item->>'sexo',''), coalesce(item->>'parte','inteiro'), (item->>'peso_kg')::numeric);
    if p_preco is not null or p_preco_agro is not null then
      update public.abate_valores set unidade = p_unidade, preco_cliente = p_preco, preco_agro = p_preco_agro where abate_id = novo;
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Importação da planilha: só administrador; linhas já importadas são ignoradas.
create function public.importar_planilha(p_linhas jsonb) returns int language plpgsql security invoker set search_path = '' as $$
declare l jsonb; novo uuid; cli uuid; n int := 0;
begin
  if not app.admin() then raise exception 'Somente o administrador pode importar'; end if;
  for l in select * from jsonb_array_elements(p_linhas) loop
    continue when exists (select 1 from public.abates where origem = l->>'origem');
    select id into cli from public.clientes where lower(trim(nome)) = lower(trim(l->>'cliente'));
    if cli is null then
      insert into public.clientes (nome) values (trim(l->>'cliente')) returning id into cli;
    end if;
    novo := gen_random_uuid();
    insert into public.abates (id, data, cliente_id, brinco, parte, peso_kg, observacao, origem)
    values (novo, (l->>'data')::date, cli, l->>'brinco', l->>'parte', (l->>'peso_kg')::numeric, l->>'observacao', l->>'origem');
    update public.abate_valores set unidade = 'arroba', preco_cliente = (l->>'preco_cliente')::numeric,
      preco_agro = (l->>'preco_agro')::numeric, recebido = (l->>'recebido')::boolean, conta = l->>'conta' where abate_id = novo;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.salvar_lote(date,uuid,jsonb,text,numeric,numeric), public.importar_planilha(jsonb) from public, anon;
grant execute on function public.salvar_lote(date,uuid,jsonb,text,numeric,numeric), public.importar_planilha(jsonb) to authenticated;
