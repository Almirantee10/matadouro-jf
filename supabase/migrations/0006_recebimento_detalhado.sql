-- Forma de pagamento, desconto e juros/multa. Só acrescenta colunas; os registros antigos ficam com zero.
alter table public.recebimentos
  add column forma text,
  add column desconto numeric(14,2) not null default 0 check (desconto >= 0),
  add column juros_multa numeric(14,2) not null default 0 check (juros_multa >= 0),
  add constraint recebimentos_abatimento check (valor + desconto - juros_multa >= 0);

-- O que abate a dívida é o valor recebido mais o desconto, menos juros e multa.
create or replace view public.titulos with (security_invoker = true) as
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
  select cliente_id, sum(valor + desconto - juros_multa) as total from public.recebimentos where excluido_em is null group by cliente_id
), fila as (
  select i.*, coalesce(sum(case when i.quitado then 0 else i.valor end)
    over (partition by i.cliente_id order by i.vencimento, i.data, i.id rows between unbounded preceding and 1 preceding), 0) as antes
  from itens i
)
select f.tipo, f.id, f.cliente_id, f.data, f.vencimento, f.descricao, f.valor, f.quitado,
  case when f.quitado then f.valor else least(f.valor, greatest(0, coalesce(p.total,0) - f.antes)) end as pago,
  case when f.quitado then 0 else f.valor - least(f.valor, greatest(0, coalesce(p.total,0) - f.antes)) end as falta
from fila f left join pagos p using (cliente_id);
