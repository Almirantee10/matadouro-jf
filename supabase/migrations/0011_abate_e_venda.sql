-- Lançamento único: os animais e os outros itens da mesma venda são gravados juntos ou nada é gravado.
create function public.salvar_abate_venda(p_data date, p_cliente uuid, p_itens jsonb, p_unidade text, p_preco numeric, p_preco_agro numeric, p_extras jsonb)
returns int language plpgsql security invoker set search_path = '' as $$
declare n int; prazo int;
begin
  n := public.salvar_lote(p_data, p_cliente, p_itens, p_unidade, p_preco, p_preco_agro);
  select coalesce(prazo_dias, 0) into prazo from public.clientes where id = p_cliente;
  perform public.salvar_venda(null, p_cliente, p_data, p_data + coalesce(prazo, 0), null, p_extras);
  return n;
end $$;
revoke execute on function public.salvar_abate_venda(date,uuid,jsonb,text,numeric,numeric,jsonb) from public, anon;
grant execute on function public.salvar_abate_venda(date,uuid,jsonb,text,numeric,numeric,jsonb) to authenticated;
