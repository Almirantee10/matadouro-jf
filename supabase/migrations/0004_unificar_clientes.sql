-- Cliente unificado: o cadastro antigo fica excluído e aponta para o que ficou.
-- Assim, uma nova importação com o nome antigo cai no cliente certo.
alter table public.clientes add column unificado_em uuid references public.clientes(id);

create function app.cliente_unificado() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select coalesce((select c.unificado_em from public.clientes c where c.id = new.cliente_id and c.excluido_em is not null), new.cliente_id)
    into new.cliente_id;
  return new;
end $$;

create trigger unificado before insert on public.abates for each row execute function app.cliente_unificado();
create trigger unificado before insert on public.vendas for each row execute function app.cliente_unificado();
create trigger unificado before insert on public.recebimentos for each row execute function app.cliente_unificado();
