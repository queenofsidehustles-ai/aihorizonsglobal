-- Personal Stylist (Dream Cast Studio). Style cards belong to the member. Money tables are touched by the server only.
create table if not exists public.stylist_cards (
  character_id uuid primary key references public.characters(id) on delete cascade,
  user_id uuid not null default auth.uid(),
  styles text[] not null default '{}', coverage smallint not null default 0, colors text not null default '', avoid text not null default '',
  seen jsonb not null default '[]', liked jsonb not null default '[]', updated_at timestamptz not null default now(),
  constraint stylist_cards_size check (cardinality(styles)<=3 and coverage between 0 and 3 and length(colors)<=200 and length(avoid)<=200 and length(seen::text)<=24000 and length(liked::text)<=90000));
alter table public.stylist_cards enable row level security;
drop policy if exists "stylist cards: own" on public.stylist_cards;
create policy "stylist cards: own" on public.stylist_cards for all to authenticated
  using (user_id=(select auth.uid()) and public.is_member())
  with check (user_id=(select auth.uid()) and public.is_member() and exists(select 1 from public.characters c where c.id=character_id and c.user_id=(select auth.uid())));

-- Looks the owner took out of the library, and why.
create table if not exists public.stylist_hidden ( look_id text primary key check (length(look_id)<=40), reason text not null default '' check (length(reason)<=60), created_at timestamptz not null default now());
alter table public.stylist_hidden enable row level security;
drop policy if exists "stylist hidden: members read" on public.stylist_hidden;
create policy "stylist hidden: members read" on public.stylist_hidden for select to authenticated using (public.is_member());
drop policy if exists "stylist hidden: host writes" on public.stylist_hidden;
create policy "stylist hidden: host writes" on public.stylist_hidden for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Owner's switch and limits. Nothing in the code ever raises them.
create table if not exists public.stylist_settings ( id int primary key check (id=1), enabled boolean not null default true,
  day_cap numeric not null default 2 check (day_cap between 0 and 50), month_cap numeric not null default 25 check (month_cap between 0 and 500),
  member_day int not null default 10 check (member_day between 0 and 500), member_month int not null default 60 check (member_month between 0 and 5000), updated_at timestamptz not null default now());
insert into public.stylist_settings(id) values (1) on conflict do nothing;
alter table public.stylist_settings enable row level security;

-- One row per Claude request: the cost is held first, then replaced by the real cost.
create table if not exists public.stylist_log ( id uuid primary key default gen_random_uuid(), user_id uuid not null, status text not null default 'held' check (status in ('held','done','failed')),
  cost numeric not null default 0, model text, tokens_in int, tokens_out int, ms int, tries int not null default 0, note text, created_at timestamptz not null default now());
create index if not exists stylist_log_time on public.stylist_log(created_at);
create index if not exists stylist_log_user on public.stylist_log(user_id, created_at);
alter table public.stylist_log enable row level security;

create table if not exists public.stylist_cache ( key text primary key, looks jsonb not null, created_at timestamptz not null default now());
alter table public.stylist_cache enable row level security;
revoke all on public.stylist_settings, public.stylist_log, public.stylist_cache from anon, authenticated;

-- One at a time, so several taps can't slip past a limit together.
create or replace function public.stylist_hold(p_user uuid, p_cost numeric, p_host boolean) returns jsonb language plpgsql security definer set search_path=public as $$
declare s stylist_settings; d numeric; m numeric; ud int; um int; v uuid; d0 timestamptz := date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York'; m0 timestamptz := date_trunc('month', now() at time zone 'America/New_York') at time zone 'America/New_York';
begin
  perform pg_advisory_xact_lock(771204);
  select * into s from stylist_settings where id=1;
  if not found or not s.enabled then return jsonb_build_object('no','off'); end if;
  select coalesce(sum(cost) filter (where created_at>=d0),0), coalesce(sum(cost),0) into d, m from stylist_log where created_at>=m0;
  if d+p_cost > s.day_cap then return jsonb_build_object('no','day'); end if;
  if m+p_cost > s.month_cap then return jsonb_build_object('no','month'); end if;
  if not p_host then
    select count(*) filter (where created_at>=d0), count(*) into ud, um from stylist_log where user_id=p_user and created_at>=m0 and status<>'failed';
    if ud >= s.member_day then return jsonb_build_object('no','mine_day'); end if;
    if um >= s.member_month then return jsonb_build_object('no','mine_month'); end if;
  end if;
  insert into stylist_log(user_id,cost) values (p_user,p_cost) returning id into v;
  return jsonb_build_object('id',v,'day',d,'month',m,'day_cap',s.day_cap,'month_cap',s.month_cap);
end $$;
revoke all on function public.stylist_hold(uuid,numeric,boolean) from public, anon, authenticated;
grant execute on function public.stylist_hold(uuid,numeric,boolean) to service_role;

-- New tables give nobody access by themselves. The row rules above still decide which rows a member can touch.
grant select, insert, update on public.stylist_cards to authenticated;
grant select, insert, update, delete on public.stylist_hidden to authenticated;
grant select, insert, update, delete on public.stylist_cards, public.stylist_hidden, public.stylist_settings, public.stylist_log, public.stylist_cache to service_role;

-- Complete My Look: a character's usual styling and the finishing touches saved for her.
alter table public.stylist_cards add column if not exists finish jsonb not null default '{}';
alter table public.stylist_cards drop constraint if exists stylist_cards_finish;
alter table public.stylist_cards add constraint stylist_cards_finish check (length(finish::text)<=30000);
