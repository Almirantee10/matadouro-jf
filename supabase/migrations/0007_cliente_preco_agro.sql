-- Cliente cujo preço da arroba é o da Agro JF: o preço de terceiro não se aplica a ele.
alter table public.clientes add column usa_preco_agro boolean not null default false;

create or replace function app.calcular_valor() returns trigger language plpgsql security definer set search_path = '' as $$
declare kg numeric; agro boolean;
begin
  select a.peso_kg, c.usa_preco_agro into kg, agro from public.abates a join public.clientes c on c.id = a.cliente_id where a.id = new.abate_id;
  if agro then new.preco_cliente := null; new.unidade := 'arroba'; end if;
  new.valor_agro := round(coalesce(new.preco_agro,0) * kg / 15, 2);
  new.valor := case
    when new.preco_cliente is null or new.preco_cliente = 0 then new.valor_agro
    when new.unidade = 'arroba' then round(new.preco_cliente * kg / 15, 2)
    when new.unidade = 'quilo' then round(new.preco_cliente * kg, 2)
    else new.preco_cliente end;
  return new;
end $$;
