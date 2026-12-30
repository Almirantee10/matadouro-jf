-- Contas de recebimento cadastradas (na baixa, só se escolhe) e pagamento apontado para um movimento.
create table public.contas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (trim(nome) <> ''),
  ativa boolean not null default true,
  criado_em timestamptz not null default now()
);
create unique index contas_nome on public.contas (lower(trim(nome)));
alter table public.contas enable row level security;
revoke all on public.contas from anon, authenticated;
grant select, insert, update on public.contas to authenticated;
create policy ler on public.contas for select to authenticated using (app.financeiro());
create policy criar on public.contas for insert to authenticated with check (app.financeiro() and app.pode('financeiro','criar'));
create policy alterar on public.contas for update to authenticated using (app.financeiro() and app.pode('financeiro','criar')) with check (app.financeiro() and app.pode('financeiro','criar'));
create trigger historico after insert or update or delete on public.contas for each row execute function app.registrar('id');

-- As contas já usadas nos lançamentos entram no cadastro.
insert into public.contas (nome)
select min(trim(conta)) from (select conta from public.abate_valores union all select conta from public.recebimentos) x
where trim(coalesce(conta,'')) <> '' group by lower(trim(conta));

-- Quanto do recebimento foi para cada lançamento escolhido: {"id do título": valor}.
alter table public.recebimentos add column alvo jsonb;

create or replace view public.titulos with (security_invoker = true) as
with itens as (
  select 'abate'::text as tipo, a.id, a.cliente_id, a.data, coalesce(a.vencimento, a.data + c.prazo_dias) as vencimento,
         'Abate'::text as descricao, v.valor, v.recebido as quitado, v.recebido_em
  from public.abates a
  join public.abate_valores v on v.abate_id = a.id
  join public.clientes c on c.id = a.cliente_id
  where a.excluido_em is null
  union all
  select 'venda', s.id, s.cliente_id, s.data, s.vencimento,
         string_agg(i.produto, ', ' order by i.produto), sum(i.total), s.quitado, null::date
  from public.vendas s join public.venda_itens i on i.venda_id = s.id
  where s.excluido_em is null
  group by s.id
), direto as (
  select t.k::uuid as id, sum(t.v::numeric) as valor
  from public.recebimentos r cross join lateral jsonb_each_text(r.alvo) t(k, v)
  where r.excluido_em is null group by 1
), alocado as (
  -- O que foi pago direto em um movimento nunca passa do valor dele: a sobra volta para a fila.
  select i.*, case when i.quitado then 0 else least(i.valor, greatest(0, coalesce(d.valor, 0))) end as direto
  from itens i left join direto d on d.id = i.id
), usados as (
  select cliente_id, sum(direto) as total from alocado group by 1
), pagos as (
  select cliente_id, sum(valor + desconto - juros_multa) as total from public.recebimentos where excluido_em is null group by cliente_id
), fila as (
  select i.*, coalesce(sum(case when i.quitado then 0 else i.valor - i.direto end)
    over (partition by i.cliente_id order by i.vencimento, i.data, i.id rows between unbounded preceding and 1 preceding), 0) as antes
  from alocado i
)
select f.tipo, f.id, f.cliente_id, f.data, f.vencimento, f.descricao, f.valor, f.quitado,
  case when f.quitado then f.valor else f.direto + least(f.valor - f.direto, greatest(0, coalesce(p.total,0) - coalesce(u.total,0) - f.antes)) end as pago,
  case when f.quitado then 0 else f.valor - f.direto - least(f.valor - f.direto, greatest(0, coalesce(p.total,0) - coalesce(u.total,0) - f.antes)) end as falta,
  f.recebido_em
from fila f left join pagos p using (cliente_id) left join usados u using (cliente_id);
