-- Acerto mensal do matadouro com a casa de carne: serviços a receber menos despesas.
create table public.acertos (
  id uuid primary key default gen_random_uuid(),
  mes date not null unique check (extract(day from mes) = 1),
  servicos numeric(14,2) not null check (servicos >= 0),
  despesas numeric(14,2) not null default 0 check (despesas >= 0),
  pago_em date
);
alter table public.acertos enable row level security;
create policy ler on public.acertos for select to authenticated using (app.financeiro() and app.pode('financeiro','ver'));
create policy criar on public.acertos for insert to authenticated with check (app.financeiro() and app.pode('financeiro','criar'));
create policy alterar on public.acertos for update to authenticated using (app.financeiro() and app.pode('financeiro','editar')) with check (app.financeiro() and app.pode('financeiro','editar'));
revoke all on public.acertos from anon, authenticated;
grant select, insert, update on public.acertos to authenticated;
create trigger historico after insert or update or delete on public.acertos for each row execute function app.registrar('id');
