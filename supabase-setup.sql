-- Ejecuta este archivo en Supabase Dashboard > SQL Editor > New query.
-- La tienda permite lectura pública. Las escrituras quedan restringidas al correo administrador.

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  category text not null,
  price numeric(10, 2) not null check (price > 0),
  stock integer not null check (stock >= 0),
  image_url text not null,
  created_at timestamptz not null default now()
);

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
