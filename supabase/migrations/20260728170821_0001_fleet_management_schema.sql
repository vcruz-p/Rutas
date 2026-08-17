/*
# Fleet Management GPS System - Complete Schema

## Overview
Creates the full database schema for a GPS vehicle fleet monitoring system.
Supports two roles: Administrador (full access) and Cliente (sees only their own data).

## New Tables

1. **users_profiles** - Extends auth.users with role information
2. **clientes** - Fleet customers
3. **vehiculos** - Vehicles belonging to clients
4. **rutas** - Planned routes assigned to vehicles
5. **gps_positions** - Real-time GPS positions (Realtime-enabled)
6. **ruta_tracking** - Route progress tracking points
7. **consumo_combustible** - Fuel consumption records per completed route

## Relationships
clientes 1—N vehiculos 1—N rutas 1—N ruta_tracking
clientes 1—N rutas (direct)
rutas 1—1 consumo_combustible

## Security (RLS)
- All tables have RLS enabled.
- Admin users get full CRUD via a helper function.
- Cliente users can only access rows where cliente_id matches their profile.
- Realtime is enabled on gps_positions and ruta_tracking.
*/

-- ============================================================
-- 1. clientes (created first, referenced by others)
-- ============================================================

create table if not exists public.clientes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  empresa text,
  telefono text,
  email text,
  direccion text,
  estado text not null default 'activo' check (estado in ('activo', 'inactivo')),
  created_at timestamptz default now()
);

-- ============================================================
-- 2. users_profiles
-- ============================================================

create table if not exists public.users_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  nombre text,
  role text not null default 'cliente' check (role in ('admin', 'cliente')),
  cliente_id uuid references public.clientes(id) on delete set null,
  created_at timestamptz default now()
);

-- ============================================================
-- 3. vehiculos
-- ============================================================

create table if not exists public.vehiculos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  matricula text not null,
  marca text,
  modelo text,
  ano integer,
  tipo_combustible text default 'gasolina' check (tipo_combustible in ('gasolina', 'diesel', 'gas', 'electrico', 'hibrido')),
  capacidad_tanque numeric default 0,
  km_x_litro numeric default 0,
  precio_combustible_cup numeric default 0,
  precio_combustible_usd numeric default 0,
  gps_id text,
  estado text not null default 'activo' check (estado in ('activo', 'inactivo', 'mantenimiento')),
  created_at timestamptz default now()
);

-- ============================================================
-- 4. rutas
-- ============================================================

create table if not exists public.rutas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  vehiculo_id uuid not null references public.vehiculos(id) on delete cascade,
  nombre text not null,
  origen text,
  destino text,
  distancia_km numeric default 0,
  tiempo_estimado text,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_progreso', 'terminada', 'cancelada')),
  fecha_programada timestamptz,
  fecha_inicio timestamptz,
  fecha_fin timestamptz,
  created_at timestamptz default now()
);

-- ============================================================
-- 5. gps_positions
-- ============================================================

create table if not exists public.gps_positions (
  id uuid primary key default gen_random_uuid(),
  vehiculo_id uuid not null references public.vehiculos(id) on delete cascade,
  latitud double precision not null,
  longitud double precision not null,
  velocidad numeric default 0,
  direccion text,
  timestamp timestamptz default now()
);

-- ============================================================
-- 6. ruta_tracking
-- ============================================================

create table if not exists public.ruta_tracking (
  id uuid primary key default gen_random_uuid(),
  ruta_id uuid not null references public.rutas(id) on delete cascade,
  vehiculo_id uuid not null references public.vehiculos(id) on delete cascade,
  latitud double precision not null,
  longitud double precision not null,
  porcentaje_avance numeric default 0,
  timestamp timestamptz default now()
);

-- ============================================================
-- 7. consumo_combustible
-- ============================================================

create table if not exists public.consumo_combustible (
  id uuid primary key default gen_random_uuid(),
  ruta_id uuid references public.rutas(id) on delete set null,
  vehiculo_id uuid not null references public.vehiculos(id) on delete cascade,
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  litros_consumidos numeric default 0,
  costo_cup numeric default 0,
  costo_usd numeric default 0,
  km_recorridos numeric default 0,
  created_at timestamptz default now()
);

-- ============================================================
-- HELPER FUNCTIONS (after tables exist)
-- ============================================================

create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.users_profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.user_cliente_id()
returns uuid
language sql
security definer
stable
as $$
  select cliente_id from public.users_profiles where id = auth.uid();
$$;

-- ============================================================
-- RLS: Enable + Policies
-- ============================================================

-- users_profiles
alter table public.users_profiles enable row level security;

drop policy if exists "profiles_select_own_or_admin" on public.users_profiles;
create policy "profiles_select_own_or_admin" on public.users_profiles
  for select to authenticated
  using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_insert_admin" on public.users_profiles;
create policy "profiles_insert_admin" on public.users_profiles
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists "profiles_update_own_or_admin" on public.users_profiles;
create policy "profiles_update_own_or_admin" on public.users_profiles
  for update to authenticated
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_delete_admin" on public.users_profiles;
create policy "profiles_delete_admin" on public.users_profiles
  for delete to authenticated
  using (public.is_admin());

-- clientes
alter table public.clientes enable row level security;

drop policy if exists "clientes_select" on public.clientes;
create policy "clientes_select" on public.clientes
  for select to authenticated
  using (public.is_admin() or id = public.user_cliente_id());

drop policy if exists "clientes_insert" on public.clientes;
create policy "clientes_insert" on public.clientes
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists "clientes_update" on public.clientes;
create policy "clientes_update" on public.clientes
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "clientes_delete" on public.clientes;
create policy "clientes_delete" on public.clientes
  for delete to authenticated
  using (public.is_admin());

-- vehiculos
alter table public.vehiculos enable row level security;

drop policy if exists "vehiculos_select" on public.vehiculos;
create policy "vehiculos_select" on public.vehiculos
  for select to authenticated
  using (public.is_admin() or cliente_id = public.user_cliente_id());

drop policy if exists "vehiculos_insert" on public.vehiculos;
create policy "vehiculos_insert" on public.vehiculos
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists "vehiculos_update" on public.vehiculos;
create policy "vehiculos_update" on public.vehiculos
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "vehiculos_delete" on public.vehiculos;
create policy "vehiculos_delete" on public.vehiculos
  for delete to authenticated
  using (public.is_admin());

-- rutas
alter table public.rutas enable row level security;

drop policy if exists "rutas_select" on public.rutas;
create policy "rutas_select" on public.rutas
  for select to authenticated
  using (public.is_admin() or cliente_id = public.user_cliente_id());

drop policy if exists "rutas_insert" on public.rutas;
create policy "rutas_insert" on public.rutas
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists "rutas_update" on public.rutas;
create policy "rutas_update" on public.rutas
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "rutas_delete" on public.rutas;
create policy "rutas_delete" on public.rutas
  for delete to authenticated
  using (public.is_admin());

-- gps_positions
alter table public.gps_positions enable row level security;

drop policy if exists "gps_select" on public.gps_positions;
create policy "gps_select" on public.gps_positions
  for select to authenticated
  using (
    public.is_admin() or
    exists (
      select 1 from public.vehiculos v
      where v.id = gps_positions.vehiculo_id
      and v.cliente_id = public.user_cliente_id()
    )
  );

drop policy if exists "gps_insert" on public.gps_positions;
create policy "gps_insert" on public.gps_positions
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists "gps_update" on public.gps_positions;
create policy "gps_update" on public.gps_positions
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "gps_delete" on public.gps_positions;
create policy "gps_delete" on public.gps_positions
  for delete to authenticated
  using (public.is_admin());

-- ruta_tracking
alter table public.ruta_tracking enable row level security;

drop policy if exists "tracking_select" on public.ruta_tracking;
create policy "tracking_select" on public.ruta_tracking
  for select to authenticated
  using (
    public.is_admin() or
    exists (
      select 1 from public.rutas r
      where r.id = ruta_tracking.ruta_id
      and r.cliente_id = public.user_cliente_id()
    )
  );

drop policy if exists "tracking_insert" on public.ruta_tracking;
create policy "tracking_insert" on public.ruta_tracking
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists "tracking_update" on public.ruta_tracking;
create policy "tracking_update" on public.ruta_tracking
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "tracking_delete" on public.ruta_tracking;
create policy "tracking_delete" on public.ruta_tracking
  for delete to authenticated
  using (public.is_admin());

-- consumo_combustible
alter table public.consumo_combustible enable row level security;

drop policy if exists "consumo_select" on public.consumo_combustible;
create policy "consumo_select" on public.consumo_combustible
  for select to authenticated
  using (public.is_admin() or cliente_id = public.user_cliente_id());

drop policy if exists "consumo_insert" on public.consumo_combustible;
create policy "consumo_insert" on public.consumo_combustible
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists "consumo_update" on public.consumo_combustible;
create policy "consumo_update" on public.consumo_combustible
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "consumo_delete" on public.consumo_combustible;
create policy "consumo_delete" on public.consumo_combustible
  for delete to authenticated
  using (public.is_admin());

-- ============================================================
-- INDEXES
-- ============================================================

create index if not exists idx_vehiculos_cliente_id on public.vehiculos(cliente_id);
create index if not exists idx_rutas_cliente_id on public.rutas(cliente_id);
create index if not exists idx_rutas_vehiculo_id on public.rutas(vehiculo_id);
create index if not exists idx_rutas_estado on public.rutas(estado);
create index if not exists idx_gps_vehiculo_id on public.gps_positions(vehiculo_id);
create index if not exists idx_gps_timestamp on public.gps_positions(timestamp desc);
create index if not exists idx_tracking_ruta_id on public.ruta_tracking(ruta_id);
create index if not exists idx_consumo_cliente_id on public.consumo_combustible(cliente_id);
create index if not exists idx_consumo_vehiculo_id on public.consumo_combustible(vehiculo_id);
create index if not exists idx_users_profiles_cliente_id on public.users_profiles(cliente_id);

-- ============================================================
-- REALTIME
-- ============================================================

alter publication supabase_realtime add table public.gps_positions;
alter publication supabase_realtime add table public.ruta_tracking;
