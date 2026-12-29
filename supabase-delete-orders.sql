begin;
alter table public.store_orders enable row level security;
drop policy if exists store_orders_admin_delete on public.store_orders;
create policy store_orders_admin_delete on public.store_orders
  for delete to authenticated
  using ((select public.has_store_admin_access()));
grant delete on public.store_orders to authenticated;
commit;
