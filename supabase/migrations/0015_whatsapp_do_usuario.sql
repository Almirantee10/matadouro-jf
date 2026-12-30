-- Cada usuário cadastra o próprio WhatsApp, e só o dele.
alter table public.profiles add column whatsapp text check (whatsapp ~ '^[0-9]{10,13}$');

create function public.definir_whatsapp(p_numero text) returns void
language sql security definer set search_path = '' as $$
  update public.profiles set whatsapp = p_numero where id = auth.uid() and ativo;
$$;
revoke all on function public.definir_whatsapp(text) from public, anon;
grant execute on function public.definir_whatsapp(text) to authenticated;
