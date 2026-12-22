-- Tabla para las notificaciones de cobros. Pegar en Supabase > SQL Editor > New query > Run.
-- Guarda, por cada celular que activó los avisos, la "dirección" a la que se le envían.
create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  p256dh text not null,
  auth text not null,
  creado timestamptz not null default now()
);
alter table public.push_subs enable row level security;
drop policy if exists propios on public.push_subs;
create policy propios on public.push_subs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
