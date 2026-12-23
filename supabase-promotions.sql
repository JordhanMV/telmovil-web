-- Ejecuta este archivo en Supabase Dashboard > SQL Editor > New query.
-- Tabla para gestionar promociones activas/inactivas de la tienda Telmovil.

create table if not exists public.promotions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (length(trim(code)) > 0),
  description text not null default '',
  type text not null check (type in ('percent', 'fixed')) default 'percent',
  value numeric(10, 2) not null check (value >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.promotions enable row level security;

-- Permite asignar una promoción activa a cada dispositivo.
alter table public.products
  add column if not exists promotion_id uuid references public.promotions(id) on delete set null;

grant select on public.promotions to anon, authenticated;
grant insert, update, delete on public.promotions to authenticated;

drop policy if exists promotions_public_read on public.promotions;
create policy promotions_public_read
  on public.promotions for select
  to anon, authenticated
  using (is_active = true);

drop policy if exists promotions_admin_read on public.promotions;
create policy promotions_admin_read
  on public.promotions for select
  to authenticated
  using ((select public.has_store_admin_access()));

drop policy if exists promotions_admin_insert on public.promotions;
create policy promotions_admin_insert
  on public.promotions for insert
  to authenticated
  with check ((select public.has_store_admin_access()));

drop policy if exists promotions_admin_update on public.promotions;
create policy promotions_admin_update
  on public.promotions for update
  to authenticated
  using ((select public.has_store_admin_access()))
  with check ((select public.has_store_admin_access()));

drop policy if exists promotions_admin_delete on public.promotions;
create policy promotions_admin_delete
  on public.promotions for delete
  to authenticated
  using ((select public.has_store_admin_access()));

-- Actualiza automáticamente updated_at al modificar una promoción.
create or replace function public.set_promotions_updated_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_promotions_updated_at() from public, anon, authenticated;

drop trigger if exists trg_set_promotions_updated_at on public.promotions;
create trigger trg_set_promotions_updated_at
  before update on public.promotions
  for each row
  execute function public.set_promotions_updated_at();

-- Datos de ejemplo (opcional): borra estas filas si no las necesitas.
insert into public.promotions (code, description, type, value, is_active) values
  ('AUDIO20', 'Oferta relampago de audio por fiestas', 'percent', 20, true),
  ('VRDROP', 'Oferta de lanzamiento Vision VR', 'fixed', 50, true),
  ('BUNDLE15', 'Paquete de reloj y telefono', 'percent', 15, false)
on conflict (code) do nothing;

notify pgrst, 'reload schema';

-- Reemplaza el RPC de pedidos para validar y calcular promociones en servidor.
drop function if exists public.create_store_order(text, text, text, text, jsonb);
create or replace function public.create_store_order(
  p_customer_name text, p_customer_id text, p_customer_phone text,
  p_payment_method text, p_items jsonb, p_promo_code text default null
)
returns table (order_id uuid, total numeric, items jsonb)
language plpgsql security definer set search_path = ''
as $$
declare
  v_order_id uuid := gen_random_uuid();
  v_name text := pg_catalog.btrim(coalesce(p_customer_name, ''));
  v_cid text := pg_catalog.btrim(coalesce(p_customer_id, ''));
  v_phone text := pg_catalog.btrim(coalesce(p_customer_phone, ''));
  v_entry jsonb; v_product record; v_product_id uuid; v_qty integer;
  v_line_total numeric(10,2); v_items jsonb := '[]'::jsonb;
  v_total numeric(10,2) := 0; v_discount numeric(10,2) := 0;
  v_promo record; v_seen uuid[] := array[]::uuid[];
begin
  if pg_catalog.length(v_name) not between 2 and 100 then raise exception 'Escribe un nombre completo válido.'; end if;
  if pg_catalog.length(v_cid) not between 6 and 30 then raise exception 'Escribe una cédula de identidad válida.'; end if;
  if pg_catalog.length(v_phone) not between 5 and 30 or pg_catalog.length(pg_catalog.regexp_replace(v_phone, '[^0-9]', '', 'g')) < 5 then raise exception 'Escribe un número de teléfono válido.'; end if;
  if p_payment_method not in ('transfer', 'pickup_cash') then raise exception 'Selecciona una forma de pago válida.'; end if;
  if p_items is null or pg_catalog.jsonb_typeof(p_items) <> 'array' or pg_catalog.jsonb_array_length(p_items) = 0 or pg_catalog.jsonb_array_length(p_items) > 50 then raise exception 'El carrito está vacío o tiene demasiados productos.'; end if;

  for v_entry in select value from pg_catalog.jsonb_array_elements(p_items) loop
    begin v_product_id := (v_entry ->> 'product_id')::uuid; v_qty := (v_entry ->> 'quantity')::integer;
    exception when others then raise exception 'Producto o cantidad inválidos.'; end;
    if v_product_id = any(v_seen) or v_qty is null or v_qty <= 0 or v_qty > 100 then raise exception 'Producto duplicado o cantidad inválida.'; end if;
    v_seen := array_append(v_seen, v_product_id);
    select p.id, p.name, p.price, p.stock, pr.code as promo_code, pr.type as promo_type, pr.value as promo_value
    into v_product from public.products p
    left join public.promotions pr on pr.id = p.promotion_id and pr.is_active = true
    where p.id = v_product_id;
    if not found then raise exception 'Uno de los productos ya no está disponible.'; end if;
    if v_product.stock < v_qty then raise exception 'No hay existencias suficientes de "%".', v_product.name; end if;
    if v_product.promo_code is not null then
      if v_product.promo_type = 'percent' then
        v_line_total := round((greatest(0.01, v_product.price * (1 - v_product.promo_value / 100)) * v_qty)::numeric, 2);
      else
        v_line_total := round((greatest(0.01, v_product.price - v_product.promo_value) * v_qty)::numeric, 2);
      end if;
    else
      v_line_total := round((v_product.price * v_qty)::numeric, 2);
    end if;
    v_total := v_total + v_line_total;
    v_items := v_items || pg_catalog.jsonb_build_array(pg_catalog.jsonb_build_object('product_id', v_product.id::text, 'name', v_product.name, 'quantity', v_qty, 'unit_price', round(v_line_total / v_qty, 2), 'line_total', v_line_total, 'promotion_code', v_product.promo_code));
  end loop;

  if nullif(pg_catalog.btrim(coalesce(p_promo_code, '')), '') is not null then
    select pr.code, pr.type, pr.value into v_promo from public.promotions pr
    where pg_catalog.upper(pr.code) = pg_catalog.upper(pg_catalog.btrim(p_promo_code)) and pr.is_active = true;
    if not found then raise exception 'El código promocional no existe o ya no está activo.'; end if;
    if v_promo.type = 'percent' then v_discount := least(v_total - 0.01, round(v_total * v_promo.value / 100, 2));
    else v_discount := least(v_total - 0.01, v_promo.value); end if;
    v_total := greatest(0, v_total - v_discount);
  end if;
  if v_total <= 0 then raise exception 'El total del pedido debe ser mayor que cero.'; end if;
  insert into public.store_orders (id, customer_name, customer_id, customer_user_id, customer_phone, delivery_address, payment_method, items, total, voucher_path, status, stock_confirmed, voucher_verified)
  values (v_order_id, v_name, v_cid, (select auth.uid()), v_phone, '', p_payment_method, v_items, v_total, null, 'pending_stock', false, false);
  return query select v_order_id, v_total, v_items;
end;
$$;
revoke all on function public.create_store_order(text, text, text, text, jsonb, text) from public;
grant execute on function public.create_store_order(text, text, text, text, jsonb, text) to anon, authenticated;
notify pgrst, 'reload schema';
