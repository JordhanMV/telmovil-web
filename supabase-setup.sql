-- Ejecuta este archivo en Supabase Dashboard > SQL Editor > New query.
-- La tienda permite lectura pública y solicitudes de compra; la gestión queda restringida a administradores.

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  category text not null,
  price numeric(10, 2) not null check (price > 0),
  stock integer not null check (stock >= 0),
  image_url text not null,
  description text not null default '',
  ram text not null default '',
  storage_capacity text not null default '',
  processor text not null default '',
  created_at timestamptz not null default now()
);

alter table public.products add column if not exists description text not null default '';
alter table public.products add column if not exists ram text not null default '';
alter table public.products add column if not exists storage_capacity text not null default '';
alter table public.products add column if not exists processor text not null default '';

alter table public.products enable row level security;

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

drop policy if exists products_public_read on public.products;
create policy products_public_read
  on public.products for select
  to anon, authenticated
  using (true);

drop policy if exists products_admin_insert on public.products;
create policy products_admin_insert
  on public.products for insert
  to authenticated
  with check ((select auth.jwt() ->> 'email') = 'vasquezjordhan@gmail.com');

drop policy if exists products_admin_update on public.products;
create policy products_admin_update
  on public.products for update
  to authenticated
  using ((select auth.jwt() ->> 'email') = 'vasquezjordhan@gmail.com')
  with check ((select auth.jwt() ->> 'email') = 'vasquezjordhan@gmail.com');

drop policy if exists products_admin_delete on public.products;
create policy products_admin_delete
  on public.products for delete
  to authenticated
  using ((select auth.jwt() ->> 'email') = 'vasquezjordhan@gmail.com');

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists product_images_admin_insert on storage.objects;
create policy product_images_admin_insert
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'product-images'
    and (select auth.jwt() ->> 'email') = 'vasquezjordhan@gmail.com'
  );

drop policy if exists product_images_admin_update on storage.objects;
create policy product_images_admin_update
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'product-images'
    and (select auth.jwt() ->> 'email') = 'vasquezjordhan@gmail.com'
  )
  with check (
    bucket_id = 'product-images'
    and (select auth.jwt() ->> 'email') = 'vasquezjordhan@gmail.com'
  );

drop policy if exists product_images_admin_delete on storage.objects;
create policy product_images_admin_delete
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'product-images'
    and (select auth.jwt() ->> 'email') = 'vasquezjordhan@gmail.com'
  );

-- Acceso multiusuario: solo la cuenta propietaria puede asignar o retirar accesos.
create table if not exists public.admin_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  granted_by uuid references auth.users(id) on delete set null,
  granted_at timestamptz not null default now()
);

alter table public.admin_access enable row level security;
grant select, insert, update, delete on public.admin_access to authenticated;

drop policy if exists admin_access_owner_read on public.admin_access;
create policy admin_access_owner_read
  on public.admin_access for select
  to authenticated
  using ((select auth.jwt() ->> 'email') = 'vasquezjordhan@gmail.com');

drop policy if exists admin_access_owner_insert on public.admin_access;
create policy admin_access_owner_insert
  on public.admin_access for insert
  to authenticated
  with check ((select auth.jwt() ->> 'email') = 'vasquezjordhan@gmail.com');

drop policy if exists admin_access_owner_update on public.admin_access;
create policy admin_access_owner_update
  on public.admin_access for update
  to authenticated
  using ((select auth.jwt() ->> 'email') = 'vasquezjordhan@gmail.com')
  with check ((select auth.jwt() ->> 'email') = 'vasquezjordhan@gmail.com');

drop policy if exists admin_access_owner_delete on public.admin_access;
create policy admin_access_owner_delete
  on public.admin_access for delete
  to authenticated
  using ((select auth.jwt() ->> 'email') = 'vasquezjordhan@gmail.com');

create or replace function public.has_store_admin_access()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.jwt() ->> 'email') = 'vasquezjordhan@gmail.com'
    or exists (
      select 1
      from public.admin_access
      where user_id = (select auth.uid())
        and lower(email) = lower((select auth.jwt() ->> 'email'))
    );
$$;

revoke all on function public.has_store_admin_access() from public;
grant execute on function public.has_store_admin_access() to authenticated;

-- Los administradores asignados por el propietario pueden administrar productos.
drop policy if exists products_admin_insert on public.products;
create policy products_admin_insert
  on public.products for insert
  to authenticated
  with check ((select public.has_store_admin_access()));

drop policy if exists products_admin_update on public.products;
create policy products_admin_update
  on public.products for update
  to authenticated
  using ((select public.has_store_admin_access()))
  with check ((select public.has_store_admin_access()));

drop policy if exists products_admin_delete on public.products;
create policy products_admin_delete
  on public.products for delete
  to authenticated
  using ((select public.has_store_admin_access()));

drop policy if exists product_images_admin_insert on storage.objects;
create policy product_images_admin_insert
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'product-images'
    and (select public.has_store_admin_access())
  );

drop policy if exists product_images_admin_update on storage.objects;
create policy product_images_admin_update
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'product-images'
    and (select public.has_store_admin_access())
  )
  with check (
    bucket_id = 'product-images'
    and (select public.has_store_admin_access())
  );

drop policy if exists product_images_admin_delete on storage.objects;
create policy product_images_admin_delete
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'product-images'
    and (select public.has_store_admin_access())
  );

-- Registra automáticamente como propietaria la cuenta principal si ya existe.
insert into public.admin_access (user_id, email)
select id, lower(email)
from auth.users
where lower(email) = 'vasquezjordhan@gmail.com'
on conflict (user_id) do update set email = excluded.email;

-- Solicitudes de compra y comprobantes de transferencia.
create table if not exists public.store_orders (
  id uuid primary key,
  customer_name text not null check (length(trim(customer_name)) between 2 and 100),
  customer_id text check (customer_id is null or length(trim(customer_id)) between 6 and 30),
  customer_user_id uuid references auth.users(id) on delete set null,
  customer_phone text not null check (length(trim(customer_phone)) between 5 and 30),
  delivery_address text not null default '' check (length(delivery_address) <= 300),
  payment_method text not null check (payment_method in ('transfer', 'cash_delivery', 'pickup_cash')),
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) > 0),
  total numeric(10, 2) not null check (total > 0),
  voucher_path text,
  status text not null default 'pending_stock'
    check (status in ('pending_stock', 'awaiting_payment', 'payment_review', 'approved', 'rejected')),
  stock_confirmed boolean not null default false,
  voucher_verified boolean not null default false,
  created_at timestamptz not null default now(),
  constraint transfer_requires_voucher check (payment_method <> 'transfer' or voucher_path is not null),
  constraint transfer_voucher_matches_order check (
    payment_method <> 'transfer' or split_part(voucher_path, '/', 1) = id::text
  )
);

-- Agrega la cédula sin borrar pedidos históricos creados antes de pedirla.
alter table public.store_orders add column if not exists customer_id text;
alter table public.store_orders add column if not exists customer_user_id uuid references auth.users(id) on delete set null;
alter table public.store_orders add column if not exists fulfillment_method text;
alter table public.store_orders add column if not exists pickup_branch text;
alter table public.store_orders add column if not exists pickup_branch_confirmed boolean not null default false;
alter table public.store_orders drop constraint if exists store_orders_customer_id_check;
alter table public.store_orders add constraint store_orders_customer_id_check
  check (customer_id is null or length(trim(customer_id)) between 6 and 30);
alter table public.store_orders drop constraint if exists store_orders_fulfillment_check;
alter table public.store_orders add constraint store_orders_fulfillment_check check (
  (fulfillment_method is null and pickup_branch is null and pickup_branch_confirmed = false)
  or (
    fulfillment_method = 'pickup'
    and pickup_branch in ('Plaza España', 'Plaza Nogales', 'Camino Oriente', 'Carretera Sur', 'La Colonia', 'Metrocentro', 'Multicentro')
    and delivery_address = ''
  )
  or (
    fulfillment_method = 'delivery'
    and pickup_branch is null
    and pickup_branch_confirmed = false
    and length(trim(delivery_address)) between 5 and 300
  )
);

-- El pago por transferencia se habilita solo después de confirmar existencias.
alter table public.store_orders alter column status set default 'pending_stock';
alter table public.store_orders drop constraint if exists store_orders_status_check;
alter table public.store_orders drop constraint if exists transfer_requires_voucher;
update public.store_orders
set status = case
  when payment_method = 'transfer' and voucher_path is not null then 'payment_review'
  else 'pending_stock'
end
where status = 'pending_review';
alter table public.store_orders add constraint store_orders_status_check
  check (status in ('pending_stock', 'awaiting_payment', 'payment_review', 'approved', 'rejected'));
alter table public.store_orders add constraint transfer_requires_voucher
  check (
    payment_method <> 'transfer'
    or status in ('pending_stock', 'awaiting_payment', 'rejected')
    or voucher_path is not null
  );

alter table public.store_orders enable row level security;
grant select on public.store_orders to authenticated;
grant insert (id, customer_name, customer_id, customer_user_id, customer_phone, delivery_address, payment_method, items, total, voucher_path)
  on public.store_orders to anon, authenticated;
grant update (stock_confirmed, voucher_verified, status, pickup_branch_confirmed)
  on public.store_orders to authenticated;

drop policy if exists store_orders_customer_insert on public.store_orders;
create policy store_orders_customer_insert
  on public.store_orders for insert
  to anon, authenticated
  with check (
    status = 'pending_stock'
    and customer_id is not null
    and length(trim(customer_id)) between 6 and 30
    and (customer_user_id is null or customer_user_id = (select auth.uid()))
    and stock_confirmed = false
    and voucher_verified = false
    and voucher_path is null
    and fulfillment_method is null
    and pickup_branch is null
    and pickup_branch_confirmed = false
    and delivery_address = ''
    and payment_method in ('transfer', 'pickup_cash')
  );

drop policy if exists store_orders_customer_read on public.store_orders;
create policy store_orders_customer_read
  on public.store_orders for select
  to authenticated
  using (customer_user_id = (select auth.uid()));

drop policy if exists store_orders_admin_read on public.store_orders;
create policy store_orders_admin_read
  on public.store_orders for select
  to authenticated
  using ((select public.has_store_admin_access()));

drop policy if exists store_orders_admin_update on public.store_orders;
create policy store_orders_admin_update
  on public.store_orders for update
  to authenticated
  using ((select public.has_store_admin_access()))
  with check ((select public.has_store_admin_access()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-vouchers', 'payment-vouchers', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists payment_vouchers_customer_upload on storage.objects;
create policy payment_vouchers_customer_upload
  on storage.objects for insert
  to anon, authenticated
  with check (
    bucket_id = 'payment-vouchers'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
  );

drop policy if exists payment_vouchers_admin_read on storage.objects;
create policy payment_vouchers_admin_read
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'payment-vouchers'
    and (select public.has_store_admin_access())
  );

drop policy if exists payment_vouchers_admin_delete on storage.objects;
create policy payment_vouchers_admin_delete
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'payment-vouchers'
    and (select public.has_store_admin_access())
  );

drop function if exists public.get_store_order_status(uuid, text);
create function public.get_store_order_status(
  p_order_id uuid,
  p_customer_phone text
)
returns table (
  order_id uuid,
  order_status text,
  payment_method text,
  stock_confirmed boolean,
  voucher_verified boolean,
  items jsonb,
  total numeric,
  created_at timestamptz,
  delivery_address text,
  fulfillment_method text,
  pickup_branch text,
  pickup_branch_confirmed boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select o.id, o.status, o.payment_method, o.stock_confirmed,
         o.voucher_verified, o.items, o.total, o.created_at,
         o.delivery_address, o.fulfillment_method, o.pickup_branch,
         o.pickup_branch_confirmed
  from public.store_orders as o
  where o.id = p_order_id
    and (
      o.customer_user_id = (select auth.uid())
      or (
        o.customer_user_id is null
        and pg_catalog.regexp_replace(o.customer_phone, '[^0-9]', '', 'g')
            = pg_catalog.regexp_replace(p_customer_phone, '[^0-9]', '', 'g')
      )
    );
$$;

revoke all on function public.get_store_order_status(uuid, text) from public;
grant execute on function public.get_store_order_status(uuid, text) to anon, authenticated;

create or replace function public.set_store_order_fulfillment(
  p_order_id uuid,
  p_customer_phone text,
  p_fulfillment_method text,
  p_pickup_branch text,
  p_delivery_address text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_order_id is null or p_customer_phone is null
     or p_fulfillment_method is null
     or p_fulfillment_method not in ('pickup', 'delivery') then
    return false;
  end if;

  if p_fulfillment_method = 'pickup' and (p_pickup_branch is null or p_pickup_branch not in (
    'Plaza España', 'Plaza Nogales', 'Camino Oriente', 'Carretera Sur',
    'La Colonia', 'Metrocentro', 'Multicentro'
  )) then
    return false;
  end if;

  if p_fulfillment_method = 'delivery'
     and (p_pickup_branch is not null or p_delivery_address is null
       or pg_catalog.length(pg_catalog.btrim(p_delivery_address)) not between 5 and 300) then
    return false;
  end if;

  update public.store_orders as o
  set fulfillment_method = p_fulfillment_method,
      pickup_branch = case when p_fulfillment_method = 'pickup' then p_pickup_branch else null end,
      delivery_address = case when p_fulfillment_method = 'delivery' then pg_catalog.btrim(p_delivery_address) else '' end,
      pickup_branch_confirmed = false
  where o.id = p_order_id
    and o.status = 'approved'
    and (
      o.fulfillment_method is null
      or (o.fulfillment_method = 'pickup' and o.pickup_branch_confirmed = false)
    )
    and (o.payment_method <> 'pickup_cash' or p_fulfillment_method = 'pickup')
    and (
      o.customer_user_id = (select auth.uid())
      or (
        o.customer_user_id is null
        and pg_catalog.regexp_replace(o.customer_phone, '[^0-9]', '', 'g')
            = pg_catalog.regexp_replace(p_customer_phone, '[^0-9]', '', 'g')
      )
    );

  return found;
end;
$$;

revoke all on function public.set_store_order_fulfillment(uuid, text, text, text, text) from public;
grant execute on function public.set_store_order_fulfillment(uuid, text, text, text, text) to anon, authenticated;

create or replace function public.submit_store_order_voucher(
  p_order_id uuid,
  p_customer_phone text,
  p_voucher_path text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_order_id is null or p_customer_phone is null or p_voucher_path is null
     or p_voucher_path !~* (
    '^' || p_order_id::text || '/[0-9a-f-]{36}[.](jpg|png|webp)$'
  ) then
    return false;
  end if;

  update public.store_orders as o
  set voucher_path = p_voucher_path,
      status = 'payment_review'
  where o.id = p_order_id
    and o.payment_method = 'transfer'
    and o.status = 'awaiting_payment'
    and (
      o.customer_user_id = (select auth.uid())
      or (
        o.customer_user_id is null
        and pg_catalog.regexp_replace(o.customer_phone, '[^0-9]', '', 'g')
            = pg_catalog.regexp_replace(p_customer_phone, '[^0-9]', '', 'g')
      )
    )
    and exists (
      select 1
      from storage.objects as f
      where f.bucket_id = 'payment-vouchers'
        and f.name = p_voucher_path
    );

  return found;
end;
$$;

revoke all on function public.submit_store_order_voucher(uuid, text, text) from public;
grant execute on function public.submit_store_order_voucher(uuid, text, text) to anon, authenticated;

notify pgrst, 'reload schema';
