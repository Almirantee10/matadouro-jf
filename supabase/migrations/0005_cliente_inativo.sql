-- Cliente inativo: não aparece em lançamento novo, mas continua no histórico e nos relatórios.
alter table public.clientes add column inativo boolean not null default false;
