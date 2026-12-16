-- Base de datos de "Mis préstamos" en Supabase.
-- Pegar completo en Supabase > SQL Editor > New query, y tocar Run.
-- Cada usuario solo puede ver y cambiar sus propios datos (Row Level Security).

create table if not exists public.clientes (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nombre text not null,
  telefono text,
  documento text,
  direccion text,
  notas text,
  creado timestamptz not null default now()
);

create table if not exists public.prestamos (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  cliente text not null references public.clientes(id) on delete cascade,
  capital numeric not null,
  tasa numeric not null default 0,
  modo text not null,
  frecuencia text not null,
  cuotas integer not null,
  inicio date not null,
  "sinDomingo" boolean not null default false,
  notas text,
  creado timestamptz not null default now()
);

create table if not exists public.pagos (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  prestamo text not null references public.prestamos(id) on delete cascade,
  monto numeric not null,
  fecha date not null,
  nota text,
  creado timestamptz not null default now()
);

create table if not exists public.ajustes (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  moneda text not null default 'COP'
);

create index if not exists clientes_user on public.clientes(user_id);
create index if not exists prestamos_user on public.prestamos(user_id);
create index if not exists pagos_user on public.pagos(user_id);

alter table public.clientes enable row level security;
alter table public.prestamos enable row level security;
alter table public.pagos enable row level security;
alter table public.ajustes enable row level security;

drop policy if exists propios on public.clientes;
drop policy if exists propios on public.prestamos;
drop policy if exists propios on public.pagos;
drop policy if exists propios on public.ajustes;
create policy propios on public.clientes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy propios on public.prestamos for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy propios on public.pagos for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy propios on public.ajustes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
