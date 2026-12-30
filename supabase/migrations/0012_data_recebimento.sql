-- Data para recebimento informada no lançamento (vazia: data + prazo do cliente, como antes).
drop function public.salvar_abate_venda(date,uuid,jsonb,text,numeric,numeric,jsonb);
drop function public.salvar_lote(date,uuid,jsonb,text,numeric,numeric);

create function public.salvar_lote(p_data date, p_cliente uuid, p_itens jsonb, p_unidade text default 'arroba', p_preco numeric default null, p_preco_agro numeric default null, p_vencimento date default null)
returns int language plpgsql security invoker set search_path = '' as $$
declare item jsonb; novo uuid; n int := 0;
begin
  for item in select * from jsonb_array_elements(p_itens) loop
    novo := gen_random_uuid();
    insert into public.abates (id, data, cliente_id, brinco, sexo, parte, peso_kg, vencimento)
    values (novo, p_data, p_cliente, nullif(trim(item->>'brinco'),''), nullif(item->>'sexo',''), coalesce(item->>'parte','inteiro'), (item->>'peso_kg')::numeric, p_vencimento);
    if p_preco is not null or p_preco_agro is not null then
      update public.abate_valores set unidade = p_unidade, preco_cliente = p_preco, preco_agro = p_preco_agro where abate_id = novo;
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

create function public.salvar_abate_venda(p_data date, p_cliente uuid, p_itens jsonb, p_unidade text, p_preco numeric, p_preco_agro numeric, p_extras jsonb, p_vencimento date default null)
returns int language plpgsql security invoker set search_path = '' as $$
declare n int; prazo int;
begin
  n := public.salvar_lote(p_data, p_cliente, p_itens, p_unidade, p_preco, p_preco_agro, p_vencimento);
  select coalesce(prazo_dias, 0) into prazo from public.clientes where id = p_cliente;
  perform public.salvar_venda(null, p_cliente, p_data, coalesce(p_vencimento, p_data + coalesce(prazo, 0)), null, p_extras);
  return n;
end $$;

revoke execute on function public.salvar_lote(date,uuid,jsonb,text,numeric,numeric,date), public.salvar_abate_venda(date,uuid,jsonb,text,numeric,numeric,jsonb,date) from public, anon;
grant execute on function public.salvar_lote(date,uuid,jsonb,text,numeric,numeric,date), public.salvar_abate_venda(date,uuid,jsonb,text,numeric,numeric,jsonb,date) to authenticated;
