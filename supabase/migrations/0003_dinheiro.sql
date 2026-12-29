-- Etapa 2: vendas, recebimentos, crédito, comprovantes.
create table public.vendas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id),
  data date not null,
  vencimento date not null,
  observacao text,
  quitado boolean not null default false,
  origem text unique,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  excluido_em timestamptz
);
create index vendas_cliente_idx on public.vendas (cliente_id);

create table public.venda_itens (
  id uuid primary key default gen_random_uuid(),
  venda_id uuid not null references public.vendas(id) on delete cascade,
  produto text not null check (length(trim(produto)) > 0),
  quantidade numeric(12,3) not null check (quantidade > 0),
  unidade text not null default 'un',
  preco numeric(12,4) not null check (preco >= 0),
  total numeric(14,2) not null check (total >= 0)
);
create index venda_itens_venda_idx on public.venda_itens (venda_id);

create table public.recebimentos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id),
  data date not null,
  valor numeric(14,2) not null check (valor > 0),
  tipo text not null default 'recebimento' check (tipo in ('recebimento','adiantamento')),
  conta text,
  observacao text,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  excluido_em timestamptz
);
create index recebimentos_cliente_idx on public.recebimentos (cliente_id);

create table public.anexos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id),
  nome text not null,
  caminho text not null unique,
  criado_em timestamptz not null default now(),
  criado_por uuid default auth.uid(),
  excluido_em timestamptz
);

-- Contas em aberto: o dinheiro recebido de cada cliente quita primeiro o que vence antes.
-- O que sobra é crédito. Nada é gravado, então editar ou excluir recalcula sozinho.
create view public.titulos with (security_invoker = true) as
with itens as (
  select 'abate'::text as tipo, a.id, a.cliente_id, a.data, a.data + c.prazo_dias as vencimento,
         'Abate'::text as descricao, v.valor, v.recebido as quitado
  from public.abates a
  join public.abate_valores v on v.abate_id = a.id
  join public.clientes c on c.id = a.cliente_id
  where a.excluido_em is null
  union all
  select 'venda', s.id, s.cliente_id, s.data, s.vencimento,
         string_agg(i.produto, ', ' order by i.produto), sum(i.total), s.quitado
  from public.vendas s join public.venda_itens i on i.venda_id = s.id
  where s.excluido_em is null
  group by s.id
), pagos as (
  select cliente_id, sum(valor) as total from public.recebimentos where excluido_em is null group by cliente_id
), fila as (
  select i.*, coalesce(sum(case when i.quitado then 0 else i.valor end)
    over (partition by i.cliente_id order by i.vencimento, i.data, i.id rows between unbounded preceding and 1 preceding), 0) as antes
  from itens i
)
select f.tipo, f.id, f.cliente_id, f.data, f.vencimento, f.descricao, f.valor, f.quitado,
  case when f.quitado then f.valor else least(f.valor, greatest(0, coalesce(p.total,0) - f.antes)) end as pago,
  case when f.quitado then 0 else f.valor - least(f.valor, greatest(0, coalesce(p.total,0) - f.antes)) end as falta
from fila f left join pagos p using (cliente_id);

create trigger conferir before update on public.vendas for each row execute function app.conferir_alteracao('vendas');
create trigger conferir before update on public.recebimentos for each row execute function app.conferir_alteracao('financeiro');
create trigger historico after insert or update or delete on public.vendas for each row execute function app.registrar('id');
create trigger historico after insert or update or delete on public.recebimentos for each row execute function app.registrar('id');
create trigger historico after insert or update or delete on public.anexos for each row execute function app.registrar('id');
create trigger historico after update or delete on public.venda_itens for each row execute function app.registrar('id');

alter table public.vendas enable row level security;
alter table public.venda_itens enable row level security;
alter table public.recebimentos enable row level security;
alter table public.anexos enable row level security;

-- Quem vê valores precisa enxergar todos os lançamentos, senão o saldo sai errado.
alter policy ler on public.clientes using (app.pode('clientes','ver') or app.pode('abates','ver') or app.pode('painel','ver') or app.pode('vendas','ver') or app.pode('financeiro','ver'));
alter policy ler on public.abates using (app.pode('abates','ver') or app.pode('painel','ver') or (app.financeiro() and (app.pode('vendas','ver') or app.pode('financeiro','ver'))));
alter policy ler on public.abate_valores using (app.financeiro() and (app.pode('abates','ver') or app.pode('painel','ver') or app.pode('vendas','ver') or app.pode('financeiro','ver')));

create policy ler on public.vendas for select to authenticated using (app.financeiro());
create policy criar on public.vendas for insert to authenticated with check (app.financeiro() and app.pode('vendas','criar'));
create policy alterar on public.vendas for update to authenticated using (app.financeiro() and (app.pode('vendas','editar') or app.pode('vendas','excluir'))) with check (true);

create function app.pode_itens(venda uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select app.financeiro() and (app.pode('vendas','editar') or (app.pode('vendas','criar') and exists (
    select 1 from public.vendas s where s.id = venda and s.criado_por = (select auth.uid()) and s.criado_em = now())))
$$;
revoke execute on function app.pode_itens(uuid) from public;
grant execute on function app.pode_itens(uuid) to authenticated;
create policy ler on public.venda_itens for select to authenticated using (app.financeiro());
create policy criar on public.venda_itens for insert to authenticated with check (app.pode_itens(venda_id));
create policy apagar on public.venda_itens for delete to authenticated using (app.pode_itens(venda_id));

create policy ler on public.recebimentos for select to authenticated using (app.financeiro());
create policy criar on public.recebimentos for insert to authenticated with check (app.financeiro() and app.pode('financeiro','criar'));
create policy alterar on public.recebimentos for update to authenticated using (app.financeiro() and (app.pode('financeiro','editar') or app.pode('financeiro','excluir'))) with check (true);

create policy ler on public.anexos for select to authenticated using (app.financeiro());
create policy criar on public.anexos for insert to authenticated with check (app.financeiro() and (app.pode('financeiro','criar') or app.pode('vendas','criar')));
create policy alterar on public.anexos for update to authenticated using (app.financeiro() and app.pode('financeiro','excluir')) with check (true);

revoke all on public.vendas, public.venda_itens, public.recebimentos, public.anexos, public.titulos from anon, authenticated;
grant select, insert, update on public.vendas, public.recebimentos, public.anexos to authenticated;
grant select, insert, delete on public.venda_itens to authenticated;
grant select on public.titulos to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('comprovantes', 'comprovantes', false, 10485760, array['application/pdf','image/jpeg','image/png','image/webp','image/heic']);
create policy comprovantes_ler on storage.objects for select to authenticated using (bucket_id = 'comprovantes' and app.financeiro());
create policy comprovantes_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'comprovantes' and app.financeiro() and (app.pode('financeiro','criar') or app.pode('vendas','criar')));

create function public.salvar_venda(p_id uuid, p_cliente uuid, p_data date, p_vencimento date, p_obs text, p_itens jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare v uuid := coalesce(p_id, gen_random_uuid()); n int;
begin
  if jsonb_array_length(p_itens) = 0 then raise exception 'Venda sem itens'; end if;
  if p_id is null then
    insert into public.vendas (id, cliente_id, data, vencimento, observacao) values (v, p_cliente, p_data, p_vencimento, p_obs);
  else
    update public.vendas set cliente_id = p_cliente, data = p_data, vencimento = p_vencimento, observacao = p_obs where id = v and excluido_em is null;
    get diagnostics n = row_count;
    if n = 0 then raise exception 'Venda não encontrada'; end if;
    delete from public.venda_itens where venda_id = v;
  end if;
  insert into public.venda_itens (venda_id, produto, quantidade, unidade, preco, total)
  select v, trim(x->>'produto'), (x->>'quantidade')::numeric, coalesce(nullif(x->>'unidade',''),'un'), (x->>'preco')::numeric,
         round((x->>'quantidade')::numeric * (x->>'preco')::numeric, 2)
  from jsonb_array_elements(p_itens) x;
  return v;
end $$;

create function public.importar_vendas(p_linhas jsonb) returns int language plpgsql security invoker set search_path = '' as $$
declare l jsonb; v uuid; cli uuid; n int := 0;
begin
  if not app.admin() then raise exception 'Somente o administrador pode importar'; end if;
  for l in select * from jsonb_array_elements(p_linhas) loop
    continue when exists (select 1 from public.vendas where origem = l->>'origem');
    select id into cli from public.clientes where lower(trim(nome)) = lower(trim(l->>'cliente'));
    if cli is null then insert into public.clientes (nome) values (trim(l->>'cliente')) returning id into cli; end if;
    v := gen_random_uuid();
    insert into public.vendas (id, cliente_id, data, vencimento, quitado, origem)
    values (v, cli, (l->>'data')::date, (l->>'data')::date, (l->>'quitado')::boolean, l->>'origem');
    insert into public.venda_itens (venda_id, produto, quantidade, unidade, preco, total)
    values (v, l->>'produto', (l->>'quantidade')::numeric, l->>'unidade', (l->>'preco')::numeric, (l->>'total')::numeric);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.salvar_venda(uuid,uuid,date,date,text,jsonb), public.importar_vendas(jsonb) from public, anon;
grant execute on function public.salvar_venda(uuid,uuid,date,date,text,jsonb), public.importar_vendas(jsonb) to authenticated;
