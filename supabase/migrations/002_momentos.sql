-- Nuestro Lugar 002: fechas especiales, recuerdos y álbum.
-- Ejecutar una sola vez en Supabase > SQL Editor. No cambia nada de lo que ya existe.
begin;

create table public.moments(
  id uuid primary key default gen_random_uuid(),
  title text not null,
  happened_on date not null default current_date,
  kind text not null default 'recuerdo' check (kind in ('recuerdo','fecha_especial')),
  notes text,
  photo_path text,
  created_at timestamptz not null default now()
);

alter table public.moments enable row level security;
create policy shared on public.moments for all to authenticated
  using (public.is_member()) with check (public.is_member());
grant select, insert, update, delete on public.moments to authenticated;
revoke all on public.moments from anon;

create trigger hist after insert or update or delete on public.moments
  for each row execute function public.log_history();

commit;
