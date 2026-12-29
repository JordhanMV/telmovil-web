begin;
alter table public.products add column if not exists sku text;
with codes as (
 select id, upper(left(id::text,6)) as short_code,
 count(*) over(partition by left(id::text,6)) as copies from public.products
)
update public.products p set sku='TM-' || case when c.copies=1 then short_code else upper(c.id::text) end
from codes c where p.id=c.id and p.sku is null;
alter table public.products alter column sku set default ('TM-' || upper(left(gen_random_uuid()::text, 13))),
 alter column sku set not null;
create unique index if not exists products_sku_unique on public.products (sku);

-- La función usa los permisos y políticas RLS de products.
create or replace function public.import_inventory(rows_json jsonb)
returns integer language plpgsql security invoker set search_path = public, pg_temp as $$
declare r record; total integer := 0;
begin
 if jsonb_array_length(rows_json) not between 1 and 2000 then raise exception 'Cantidad inválida'; end if;
 for r in select * from jsonb_to_recordset(rows_json) as x(
 sku text, name text, category text, price numeric, stock integer, image_url text,
 description text, ram text, storage_capacity text, processor text,
 old_id uuid, old_price numeric, old_stock integer) order by sku
 loop
   if r.sku !~ '^[A-Z0-9][A-Z0-9._-]{0,63}$' or r.price <> round(r.price,2) then
     raise exception 'Código o precio inválido';
   end if;
   if r.old_id is null then
     insert into public.products(sku,name,category,price,stock,image_url,description,ram,storage_capacity,processor)
     values(r.sku,r.name,r.category,r.price,r.stock,coalesce(nullif(r.image_url,''),'./assets/sin-foto.svg'),
       coalesce(r.description,''),coalesce(r.ram,''),coalesce(r.storage_capacity,''),coalesce(r.processor,''));
   else
     update public.products set price=r.price, stock=r.stock
       where id=r.old_id and sku=r.sku and price=r.old_price and stock=r.old_stock;
     if not found then raise exception 'Cambió el inventario de %. Vuelve a revisar el archivo.',r.sku; end if;
   end if;
   total := total+1;
 end loop;
 return total;
end $$;
revoke all on function public.import_inventory(jsonb) from public,anon;
grant execute on function public.import_inventory(jsonb) to authenticated;
commit;
