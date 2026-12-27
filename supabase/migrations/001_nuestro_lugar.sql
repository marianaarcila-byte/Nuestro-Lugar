-- Nuestro Lugar: ejecutar una sola vez en un proyecto Supabase nuevo.
create table members(
  id uuid primary key references auth.users on delete cascade,
  name text not null,
  role text not null unique check (role in ('mariana','felipe'))
);
create function is_member() returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from members where id=auth.uid()) $$;
create function has_role_(r text) returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from members where id=auth.uid() and role=r) $$;

create table preferences(user_id uuid primary key references members default auth.uid(),
  theme text default 'lavanda', custom_color text, anim text default 'suave', motif text default 'none',
  module_order text[], home_widgets text[]);
create table messages(id uuid primary key default gen_random_uuid(), author_id uuid not null default auth.uid() references members,
  body text not null, reply_to uuid references messages, created_at timestamptz default now());

-- private_to: null = compartido; con un usuario = solo esa persona
create table events(id uuid primary key default gen_random_uuid(), private_to uuid references members,
  title text not null, starts_at timestamptz not null, ends_at timestamptz, notes text,
  google_event_id text, google_calendar_id text, synced_by uuid references members,
  unique(synced_by, google_calendar_id, google_event_id));
-- Tokens: solo el servidor (service role)
create table google_accounts(user_id uuid primary key references members, refresh_token_enc text not null, calendar_ids text[]);

create table expenses(id uuid primary key default gen_random_uuid(), title text not null,
  amount bigint not null check(amount>0), paid_by uuid not null references members,
  method text not null check(method in ('50_50','proporcional','porcentaje','valor')),
  category text, spent_on date default current_date, notes text);
create table expense_shares(expense_id uuid references expenses on delete cascade,
  member_id uuid references members, amount bigint not null check(amount>=0), primary key(expense_id,member_id));
create table incomes(id uuid primary key default gen_random_uuid(), member_id uuid references members,
  amount bigint not null check(amount>0), received_on date default current_date, notes text);
create table budgets(id uuid primary key default gen_random_uuid(), category text not null, month date not null,
  amount bigint not null, unique(category,month));
create table debts(id uuid primary key default gen_random_uuid(), debtor_id uuid not null references members,
  creditor_id uuid not null references members, amount bigint not null check(amount>0), reason text,
  check(debtor_id<>creditor_id));
create table debt_payments(id uuid primary key default gen_random_uuid(), debt_id uuid not null references debts on delete cascade,
  amount bigint not null check(amount>0), paid_on date default current_date);

create table tasks(id uuid primary key default gen_random_uuid(), title text not null, assignee_id uuid references members,
  frequency text, status text default 'pendiente', due date, notes text);
create table shopping_items(id uuid primary key default gen_random_uuid(), name text not null, qty text,
  category text, priority text, bought boolean default false, notes text);
create table services(id uuid primary key default gen_random_uuid(), name text not null, kind text, amount bigint,
  due date, assignee_id uuid references members, status text default 'pendiente', notes text);

create table letters(id uuid primary key default gen_random_uuid(), author_id uuid not null default auth.uid() references members,
  title text not null, open_date date not null);
create table letter_bodies(letter_id uuid primary key references letters on delete cascade, body text not null);
create table places(id uuid primary key default gen_random_uuid(), title text not null, kind text, location text,
  budget bigint, status text default 'pendiente', notes text, photo_path text);
create table media(id uuid primary key default gen_random_uuid(), title text not null, kind text, platform text, status text);
create table reviews(media_id uuid references media on delete cascade, author_id uuid default auth.uid() references members,
  rating int check(rating between 1 and 5), body text, primary key(media_id,author_id));
create table songs(id uuid primary key default gen_random_uuid(), title text not null, artist text, url text, notes text);
create table reasons(id uuid primary key default gen_random_uuid(), author_id uuid default auth.uid() references members, body text not null);
create table questions(id uuid primary key default gen_random_uuid(), body text not null unique);
create table question_views(cycle int not null default 1, question_id uuid references questions on delete cascade,
  seen_at timestamptz default now(), primary key(cycle,question_id));

create table goals(id uuid primary key default gen_random_uuid(), owner_id uuid references members,
  private_to uuid references members, title text not null, category text, target bigint, notes text);
create table goal_entries(id uuid primary key default gen_random_uuid(), goal_id uuid not null references goals on delete cascade,
  amount bigint not null, created_at timestamptz default now());

-- Privado de Mariana
create table habits(id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid() references members,
  name text not null, frequency text, notes text);
create table habit_logs(habit_id uuid references habits on delete cascade, owner_id uuid not null default auth.uid() references members,
  day date, status text check(status in ('completado','no_realizado','descanso')), primary key(habit_id,day));
-- Privado de Felipe
create table hw_items(id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid() references members,
  name text not null, ref text, series text, year int, qty int not null default 1 check(qty>=0),
  price bigint, status text default 'en_coleccion', photo_path text, notes text);
create table hw_sales(id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid() references members,
  item_id uuid references hw_items, price bigint not null, sold_on date default current_date, buyer text);
create table hw_hunt(id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid() references members,
  name text not null, ref text, max_price bigint, priority text, status text default 'pendiente', notes text);
create table businesses(id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid() references members,
  title text not null, kind text, cost bigint, est_sale bigint, notes text);

-- La suma de las partes debe ser igual al gasto
create function check_shares() returns trigger language plpgsql as $$
declare eid uuid; total bigint; parts bigint;
begin
  if tg_table_name='expenses' then eid := new.id;
  elsif tg_op='DELETE' then eid := old.expense_id;
  else eid := new.expense_id; end if;
  select amount into total from expenses where id=eid;
  if total is null then return null; end if;
  select coalesce(sum(amount),0) into parts from expense_shares where expense_id=eid;
  if parts<>total then raise exception 'Las partes (%) no suman el total (%)',parts,total; end if;
  return null;
end $$;
create constraint trigger t_exp after insert or update on expenses deferrable initially deferred for each row execute function check_shares();
create constraint trigger t_sh after insert or update or delete on expense_shares deferrable initially deferred for each row execute function check_shares();

-- Crear gasto y reparto en una sola transacción. p_shares: {"uuid": valor}
create function add_expense(p_title text,p_amount bigint,p_paid_by uuid,p_method text,p_category text,p_shares jsonb)
returns uuid language plpgsql as $$
declare eid uuid;
begin
  insert into expenses(title,amount,paid_by,method,category) values(p_title,p_amount,p_paid_by,p_method,p_category) returning id into eid;
  insert into expense_shares select eid, key::uuid, value::bigint from jsonb_each_text(p_shares);
  return eid;
end $$;

-- Un abono no puede superar el saldo
create function check_payment() returns trigger language plpgsql as $$
declare total bigint; paid bigint;
begin
  select amount into total from debts where id=new.debt_id for update;
  select coalesce(sum(amount),0) into paid from debt_payments where debt_id=new.debt_id and id<>new.id;
  if paid+new.amount>total then raise exception 'El abono supera el saldo'; end if;
  return new;
end $$;
create trigger t_pay before insert or update on debt_payments for each row execute function check_payment();
create view debt_balances with (security_invoker=true) as
  select d.*, d.amount-coalesce(sum(p.amount),0) as balance from debts d left join debt_payments p on p.debt_id=d.id group by d.id;

-- "Lo conseguí"
create function got_it(p_hunt uuid) returns void language plpgsql as $$
declare h hw_hunt;
begin
  update hw_hunt set status='comprado' where id=p_hunt and status<>'comprado' returning * into h;
  if h.id is null then raise exception 'No disponible'; end if;
  insert into hw_items(name,ref,price,notes) values(h.name,h.ref,h.max_price,h.notes);
end $$;

-- Historial (respeta la privacidad del registro original)
create table history(id bigint generated always as identity primary key, table_name text, action text,
  actor uuid, visible_to uuid, old jsonb, new jsonb, at timestamptz default now());
create function log_history() returns trigger language plpgsql security definer set search_path=public as $$
declare o jsonb; n jsonb; j jsonb;
begin
  if tg_op<>'INSERT' then o := to_jsonb(old); end if;
  if tg_op<>'DELETE' then n := to_jsonb(new); end if;
  j := coalesce(n,o);
  insert into history(table_name,action,actor,visible_to,old,new) values(tg_table_name,tg_op,auth.uid(),
    case when tg_nargs>0 then (j->>'owner_id')::uuid else coalesce((j->>'private_to')::uuid,(o->>'private_to')::uuid) end, o, n);
  return null;
end $$;

-- RLS
do $$
declare t text;
begin
  foreach t in array array['members','preferences','messages','events','google_accounts','expenses','expense_shares','incomes',
   'budgets','debts','debt_payments','tasks','shopping_items','services','letters','letter_bodies','places','media','reviews',
   'songs','reasons','questions','question_views','goals','goal_entries','habits','habit_logs','hw_items','hw_sales','hw_hunt','businesses','history']
  loop
    execute format('alter table %I enable row level security',t);
  end loop;
  -- Compartido entre los dos
  foreach t in array array['expenses','expense_shares','incomes','budgets','debts','debt_payments','tasks','shopping_items',
   'services','places','media','songs','questions','question_views']
  loop
    execute format('create policy shared on %I for all to authenticated using (is_member()) with check (is_member())',t);
  end loop;
  -- Ambos leen, solo el autor escribe
  foreach t in array array['messages','letters','reviews','reasons']
  loop
    execute format('create policy read_ on %I for select to authenticated using (is_member())',t);
    execute format('create policy write_ on %I for all to authenticated using (author_id=auth.uid()) with check (author_id=auth.uid() and is_member())',t);
  end loop;
  foreach t in array array['habits','habit_logs']
  loop
    execute format('create policy priv on %I for all to authenticated using (owner_id=auth.uid() and has_role_(''mariana'')) with check (owner_id=auth.uid() and has_role_(''mariana''))',t);
  end loop;
  foreach t in array array['hw_items','hw_sales','hw_hunt','businesses']
  loop
    execute format('create policy priv on %I for all to authenticated using (owner_id=auth.uid() and has_role_(''felipe'')) with check (owner_id=auth.uid() and has_role_(''felipe''))',t);
    execute format('create trigger hist after insert or update or delete on %I for each row execute function log_history(''private'')',t);
  end loop;
  foreach t in array array['habits','habit_logs']
  loop execute format('create trigger hist after insert or update or delete on %I for each row execute function log_history(''private'')',t); end loop;
  foreach t in array array['events','expenses','debts','debt_payments','tasks','services','goals']
  loop execute format('create trigger hist after insert or update or delete on %I for each row execute function log_history()',t); end loop;
end $$;

create policy read_ on members for select to authenticated using (is_member());
create policy own on preferences for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid() and is_member());
create policy vis on events for all to authenticated
  using (is_member() and (private_to is null or private_to=auth.uid()))
  with check (is_member() and (private_to is null or private_to=auth.uid()));
create policy vis on goals for all to authenticated
  using (is_member() and (private_to is null or private_to=auth.uid()))
  with check (is_member() and (private_to is null or private_to=auth.uid()));
create policy vis on goal_entries for all to authenticated
  using (exists(select 1 from goals g where g.id=goal_id)) with check (exists(select 1 from goals g where g.id=goal_id));
-- La carta solo se lee si eres el autor o ya llegó la fecha
create policy read_ on letter_bodies for select to authenticated using (is_member() and exists(
  select 1 from letters l where l.id=letter_id and (l.author_id=auth.uid() or l.open_date<=(now() at time zone 'America/Bogota')::date)));
create policy ins on letter_bodies for insert to authenticated with check (exists(select 1 from letters l where l.id=letter_id and l.author_id=auth.uid()));
create policy upd on letter_bodies for update to authenticated using (exists(select 1 from letters l where l.id=letter_id and l.author_id=auth.uid()));
create policy read_ on history for select to authenticated using (is_member() and (visible_to is null or visible_to=auth.uid()));

grant select,insert,update,delete on all tables in schema public to authenticated;
revoke all on google_accounts from anon, authenticated;
revoke insert,update,delete on history, members from anon, authenticated;

-- Fotos: bucket privado. Rutas: shared/archivo o <user_id>/archivo
insert into storage.buckets(id,name,public) values('photos','photos',false);
create policy photos on storage.objects for all to authenticated
  using (bucket_id='photos' and public.is_member() and (storage.foldername(name))[1] in ('shared',auth.uid()::text))
  with check (bucket_id='photos' and public.is_member() and (storage.foldername(name))[1] in ('shared',auth.uid()::text));
