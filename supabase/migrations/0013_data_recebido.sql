-- Data em que o abate foi recebido. Marcar sem informar usa o dia; desmarcar apaga.
alter table public.abate_valores add column recebido_em date;

create function app.data_recebido() returns trigger language plpgsql set search_path = '' as $$
begin
  if not new.recebido then new.recebido_em := null;
  elsif not old.recebido and new.recebido_em is null then new.recebido_em := (now() at time zone 'America/Maceio')::date;
  end if;
  return new;
end $$;
create trigger data_recebido before update on public.abate_valores for each row execute function app.data_recebido();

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
), pagos as (
  select cliente_id, sum(valor + desconto - juros_multa) as total from public.recebimentos where excluido_em is null group by cliente_id
), fila as (
  select i.*, coalesce(sum(case when i.quitado then 0 else i.valor end)
    over (partition by i.cliente_id order by i.vencimento, i.data, i.id rows between unbounded preceding and 1 preceding), 0) as antes
  from itens i
)
select f.tipo, f.id, f.cliente_id, f.data, f.vencimento, f.descricao, f.valor, f.quitado,
  case when f.quitado then f.valor else least(f.valor, greatest(0, coalesce(p.total,0) - f.antes)) end as pago,
  case when f.quitado then 0 else f.valor - least(f.valor, greatest(0, coalesce(p.total,0) - f.antes)) end as falta,
  f.recebido_em
from fila f left join pagos p using (cliente_id);
