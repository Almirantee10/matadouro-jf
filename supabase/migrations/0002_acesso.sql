create function public.registrar_acesso() returns void language sql security definer set search_path = '' as $$
  update public.profiles set ultimo_acesso = now() where id = (select auth.uid()) and ativo
$$;
revoke execute on function public.registrar_acesso() from public, anon;
grant execute on function public.registrar_acesso() to authenticated;
