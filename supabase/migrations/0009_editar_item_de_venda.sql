-- A planilha edita um item sem regravar os outros da mesma venda.
create policy alterar on public.venda_itens for update to authenticated
  using (app.financeiro() and app.pode('vendas','editar')) with check (app.financeiro() and app.pode('vendas','editar'));
grant update on public.venda_itens to authenticated;
