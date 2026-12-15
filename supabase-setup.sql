-- Ejecuta este archivo en Supabase Dashboard > SQL Editor > New query.
-- La tienda permite lectura pública. Las escrituras quedan restringidas al correo administrador.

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
