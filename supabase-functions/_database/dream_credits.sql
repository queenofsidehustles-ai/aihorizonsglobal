-- Dream Cast credits: members buy credit packs from the Studio and create without their own kie.ai key.
-- 1 credit = 1 cent of the member's money. Every job runs on the studio's own kie.ai key (HOST_KIE_KEY).
-- How a job is paid: the credits are HELD from her balance when it starts, then SETTLED from kie.ai's real cost
-- when it finishes (pictures x picture_markup, video x video_markup; never more than what was held), and the rest
-- goes back to her. A job that fails gives the whole hold back.
-- Every move is a row in credit_ledger, so her balance, Monica's money page and the daily report all add up.
-- Safe to run more than once. Only the server (service role) can change balances.

create table if not exists public.credit_settings (
  id int primary key default 1 check (id = 1),
  enabled boolean not null default true,
  picture_markup numeric not null default 2.0 check (picture_markup >= 1),
  video_markup numeric not null default 1.5 check (video_markup >= 1),
  welcome_credits int not null default 200 check (welcome_credits >= 0),
  welcome_on boolean not null default true,
  low_alert_cents int not null default 1500,          -- text Monica when the kie.ai balance minus what members are owed drops under this
  report_email text not null default 'admin@yaamansa.com',
  packs jsonb not null default '[
    {"id":"starter","name":"Starter","price_cents":1000,"credits":1000},
    {"id":"creator","name":"Creator","price_cents":2500,"credits":2750,"tag":"Most popular"},
    {"id":"studio","name":"Studio","price_cents":5000,"credits":6000,"tag":"Best value"}
  ]'::jsonb,
  last_low_alert timestamptz,
  updated_at timestamptz not null default now()
);
insert into public.credit_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.credit_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance int not null default 0 check (balance >= 0),
  welcomed boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.credit_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('purchase','welcome','hold','settle','release','refund','adjust')),
  credits int not null,                -- + added to her balance, - taken from it
  balance_after int,
  job_id uuid,                         -- make_jobs.id or story_jobs.id
  what text,                           -- "Picture", "Clip · 5 sec", "Scene picture" ...
  kie_credits numeric,                 -- settle: what kie.ai really charged (kie.ai credits, 0.5 cent each)
  stripe_session text,
  payment_intent text,
  pack text,
  gross_cents int,                     -- purchase: what she paid
  fee_cents int,                       -- purchase: Stripe's fee
  set_aside_cents int,                 -- purchase: kept for kie.ai, enough for every credit even if all are used on video
  note text,
  created_at timestamptz not null default now()
);
create unique index if not exists credit_ledger_purchase_once on public.credit_ledger (stripe_session) where kind = 'purchase';
create unique index if not exists credit_ledger_job_once on public.credit_ledger (job_id, kind) where kind in ('hold','settle','release');
create index if not exists credit_ledger_user_idx on public.credit_ledger (user_id, created_at desc);
create index if not exists credit_ledger_time_idx on public.credit_ledger (created_at);
create index if not exists credit_ledger_pi_idx on public.credit_ledger (payment_intent);

alter table public.make_jobs add column if not exists paid_with text;
alter table public.story_jobs add column if not exists paid_with text;

alter table public.credit_settings enable row level security;
alter table public.credit_wallets enable row level security;
alter table public.credit_ledger enable row level security;
drop policy if exists "credits: members read settings" on public.credit_settings;
create policy "credits: members read settings" on public.credit_settings for select to authenticated using (public.is_member());
drop policy if exists "credits: host changes settings" on public.credit_settings;
create policy "credits: host changes settings" on public.credit_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "credits: read own wallet" on public.credit_wallets;
create policy "credits: read own wallet" on public.credit_wallets for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
drop policy if exists "credits: read own ledger" on public.credit_ledger;
create policy "credits: read own ledger" on public.credit_ledger for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());

-- Hold credits for one job. Returns her new balance, or -1 when she doesn't have enough (nothing changes then).
create or replace function public.credits_hold(p_user uuid, p_job uuid, p_amount int, p_what text)
returns int language plpgsql security definer set search_path = public as $$
declare b int;
begin
  if p_amount < 1 then return -1; end if;
  if exists (select 1 from credit_ledger where job_id = p_job and kind = 'hold') then
    select balance into b from credit_wallets where user_id = p_user; return coalesce(b, 0);
  end if;
  update credit_wallets set balance = balance - p_amount, updated_at = now()
    where user_id = p_user and balance >= p_amount returning balance into b;
  if b is null then return -1; end if;
  insert into credit_ledger (user_id, kind, credits, balance_after, job_id, what) values (p_user, 'hold', -p_amount, b, p_job, p_what);
  return b;
end $$;

-- A finished job: charge what kie.ai really cost (with the markup), never more than was held. The rest goes back.
-- Returns the credits charged. Runs once per job; repeats do nothing.
create or replace function public.credits_settle(p_job uuid, p_charge int, p_kie numeric)
returns int language plpgsql security definer set search_path = public as $$
declare h record; back int; c int; b int;
begin
  select user_id, -credits as held, what into h from credit_ledger where job_id = p_job and kind = 'hold';
  if h is null then return 0; end if;
  if exists (select 1 from credit_ledger where job_id = p_job and kind in ('settle','release')) then return 0; end if;
  c := greatest(0, least(coalesce(p_charge, h.held), h.held));
  back := h.held - c;
  update credit_wallets set balance = balance + back, updated_at = now() where user_id = h.user_id returning balance into b;
  insert into credit_ledger (user_id, kind, credits, balance_after, job_id, what, kie_credits, note)
    values (h.user_id, 'settle', back, b, p_job, h.what, p_kie, 'Charged ' || c || ' of ' || h.held || ' held');
  return c;
end $$;

-- A job that failed or never started: every held credit goes back.
create or replace function public.credits_release(p_job uuid, p_note text default null)
returns int language plpgsql security definer set search_path = public as $$
declare h record; b int;
begin
  select user_id, -credits as held, what into h from credit_ledger where job_id = p_job and kind = 'hold';
  if h is null then return 0; end if;
  if exists (select 1 from credit_ledger where job_id = p_job and kind in ('settle','release')) then return 0; end if;
  update credit_wallets set balance = balance + h.held, updated_at = now() where user_id = h.user_id returning balance into b;
  insert into credit_ledger (user_id, kind, credits, balance_after, job_id, what, kie_credits, note)
    values (h.user_id, 'release', h.held, b, p_job, h.what, 0, coalesce(p_note, 'It did not work, so every credit came back'));
  return h.held;
end $$;

-- A paid pack (from the Stripe webhook). Safe to repeat: one checkout adds credits once.
create or replace function public.credits_buy(p_user uuid, p_session text, p_pi text, p_pack text, p_credits int, p_gross int, p_fee int, p_set_aside int)
returns int language plpgsql security definer set search_path = public as $$
declare b int;
begin
  if exists (select 1 from credit_ledger where stripe_session = p_session and kind = 'purchase') then
    select balance into b from credit_wallets where user_id = p_user; return coalesce(b, 0);
  end if;
  insert into credit_wallets (user_id) values (p_user) on conflict (user_id) do nothing;
  update credit_wallets set balance = balance + p_credits, updated_at = now() where user_id = p_user returning balance into b;
  insert into credit_ledger (user_id, kind, credits, balance_after, stripe_session, payment_intent, pack, gross_cents, fee_cents, set_aside_cents)
    values (p_user, 'purchase', p_credits, b, p_session, p_pi, p_pack, p_gross, p_fee, p_set_aside);
  return b;
end $$;

-- A refunded or disputed pack: take back what's left of those credits (never below zero).
create or replace function public.credits_refund(p_pi text, p_reason text)
returns int language plpgsql security definer set search_path = public as $$
declare p record; take int; b int;
begin
  select user_id, credits, stripe_session, gross_cents, fee_cents, set_aside_cents into p from credit_ledger where payment_intent = p_pi and kind = 'purchase' limit 1;
  if p is null then return -1; end if;
  if exists (select 1 from credit_ledger where payment_intent = p_pi and kind = 'refund') then return 0; end if;
  select least(balance, p.credits) into take from credit_wallets where user_id = p.user_id for update;
  update credit_wallets set balance = balance - coalesce(take, 0), updated_at = now() where user_id = p.user_id returning balance into b;
  insert into credit_ledger (user_id, kind, credits, balance_after, payment_intent, gross_cents, set_aside_cents, note)
    values (p.user_id, 'refund', -coalesce(take, 0), b, p_pi, -p.gross_cents, -p.set_aside_cents, p_reason);
  return coalesce(take, 0);
end $$;

-- Her wallet, made the first time she looks, with the welcome credits once (when they're switched on).
create or replace function public.credits_wallet(p_user uuid)
returns json language plpgsql security definer set search_path = public as $$
declare s record; w record; b int; gift int := 0;
begin
  select * into s from credit_settings where id = 1;
  insert into credit_wallets (user_id) values (p_user) on conflict (user_id) do nothing;
  select * into w from credit_wallets where user_id = p_user for update;
  if s.enabled and s.welcome_on and not w.welcomed and s.welcome_credits > 0 then
    update credit_wallets set balance = balance + s.welcome_credits, welcomed = true, updated_at = now() where user_id = p_user returning balance into b;
    insert into credit_ledger (user_id, kind, credits, balance_after, note) values (p_user, 'welcome', s.welcome_credits, b, 'Welcome credits');
    gift := s.welcome_credits;
  else b := w.balance; end if;
  return json_build_object('balance', b, 'gift', gift);
end $$;

-- Host only: correct someone's balance by hand (a goodwill top-up, or a fix). Logged like everything else.
create or replace function public.credits_adjust(p_email text, p_credits int, p_note text)
returns int language plpgsql security definer set search_path = public as $$
declare u uuid; b int;
begin
  if not public.is_admin() then raise exception 'host only'; end if;
  select id into u from auth.users where lower(email) = lower(trim(p_email));
  if u is null then raise exception 'no member with that email'; end if;
  insert into credit_wallets (user_id) values (u) on conflict (user_id) do nothing;
  update credit_wallets set balance = greatest(0, balance + p_credits), updated_at = now() where user_id = u returning balance into b;
  insert into credit_ledger (user_id, kind, credits, balance_after, note) values (u, 'adjust', p_credits, b, coalesce(nullif(trim(p_note), ''), 'Changed by Monica'));
  return b;
end $$;

-- The money picture, for the host page and the daily report. p_from/p_to bound the "period" numbers.
create or replace function public.credits_money(p_from timestamptz, p_to timestamptz)
returns json language plpgsql security definer set search_path = public as $$
declare s record; r json;
begin
  if not (public.is_admin() or coalesce(auth.role(), '') = 'service_role') then raise exception 'host only'; end if;
  select * into s from credit_settings where id = 1;
  with per as (
    select * from credit_ledger where created_at >= p_from and created_at < p_to
  ), held as (
    -- kie.ai cost of a settled job is kie_credits x 0.5 cents
    select coalesce(sum(kie_credits) filter (where kind = 'settle'), 0) * 0.5 as kie_cents,
           coalesce(sum(-credits) filter (where kind = 'hold'), 0) - coalesce(sum(credits) filter (where kind in ('settle','release')), 0) as used_credits
    from per
  )
  select json_build_object(
    'from', p_from, 'to', p_to,
    'packs_sold', (select count(*) from per where kind = 'purchase'),
    'gross_cents', (select coalesce(sum(gross_cents), 0) from per where kind in ('purchase','refund')),
    'fee_cents', (select coalesce(sum(fee_cents), 0) from per where kind = 'purchase'),
    'set_aside_cents', (select coalesce(sum(set_aside_cents), 0) from per where kind in ('purchase','refund')),
    'refunds', (select count(*) from per where kind = 'refund'),
    'kie_spent_cents', (select round(kie_cents) from held),
    'credits_used', (select used_credits from held),
    'jobs', (select count(*) from per where kind = 'settle'),
    'failed_jobs', (select count(*) from per where kind = 'release'),
    'welcome_given', (select coalesce(sum(credits), 0) from per where kind = 'welcome'),
    -- all time, as of now
    'credits_owed', (select coalesce(sum(balance), 0) from credit_wallets),
    'credits_held_now', (select coalesce(sum(-h.credits), 0) from credit_ledger h where h.kind = 'hold' and not exists (select 1 from credit_ledger x where x.job_id = h.job_id and x.kind in ('settle','release'))),
    'owed_kie_cents', (select ceil(coalesce(sum(balance), 0) / s.video_markup) from credit_wallets),
    'all_gross_cents', (select coalesce(sum(gross_cents), 0) from credit_ledger where kind in ('purchase','refund')),
    'all_fee_cents', (select coalesce(sum(fee_cents), 0) from credit_ledger where kind = 'purchase'),
    'all_kie_spent_cents', (select round(coalesce(sum(kie_credits), 0) * 0.5) from credit_ledger where kind = 'settle'),
    'members', (select json_agg(m order by m.bought_cents desc, m.used desc) from (
        select w.user_id, u.email, w.balance,
          coalesce((select sum(gross_cents) from credit_ledger l where l.user_id = w.user_id and l.kind in ('purchase','refund')), 0) as bought_cents,
          coalesce((select sum(credits) from credit_ledger l where l.user_id = w.user_id and l.kind in ('purchase','welcome','adjust')), 0) as got,
          coalesce((select sum(-credits) from credit_ledger l where l.user_id = w.user_id and l.kind = 'hold'), 0)
            - coalesce((select sum(credits) from credit_ledger l where l.user_id = w.user_id and l.kind in ('settle','release')), 0) as used
        from credit_wallets w join auth.users u on u.id = w.user_id) m),
    'settings', json_build_object('picture_markup', s.picture_markup, 'video_markup', s.video_markup, 'welcome_credits', s.welcome_credits, 'welcome_on', s.welcome_on, 'enabled', s.enabled, 'low_alert_cents', s.low_alert_cents, 'report_email', s.report_email)
  ) into r;
  return r;
end $$;

revoke all on function public.credits_hold(uuid, uuid, int, text) from public, anon, authenticated;
revoke all on function public.credits_settle(uuid, int, numeric) from public, anon, authenticated;
revoke all on function public.credits_release(uuid, text) from public, anon, authenticated;
revoke all on function public.credits_buy(uuid, text, text, text, int, int, int, int) from public, anon, authenticated;
revoke all on function public.credits_refund(text, text) from public, anon, authenticated;
revoke all on function public.credits_wallet(uuid) from public, anon, authenticated;
revoke all on function public.credits_adjust(text, int, text) from public, anon;
grant execute on function public.credits_adjust(text, int, text) to authenticated;
revoke all on function public.credits_money(timestamptz, timestamptz) from public, anon;
grant execute on function public.credits_money(timestamptz, timestamptz) to authenticated;

-- The webhook's fallback when a pack was bought without opening it from the Studio: who has this email?
create or replace function public.credits_user_by_email(p_email text)
returns uuid language sql security definer set search_path = public as $$
  select id from auth.users where lower(email) = lower(trim(p_email)) limit 1
$$;
revoke all on function public.credits_user_by_email(text) from public, anon, authenticated;

-- One row per day: the 7 a.m. report (credits function, action daily), so the Money page can show past days.
create table if not exists public.credit_reports (
  day date primary key,
  text text not null,
  data jsonb,
  created_at timestamptz not null default now()
);
alter table public.credit_reports enable row level security;
drop policy if exists "credits: host reads reports" on public.credit_reports;
create policy "credits: host reads reports" on public.credit_reports for select to authenticated using (public.is_admin());

-- Every morning at 7:03 New York time (12:03 UTC in winter, 11:03 in summer: both run, the second one only updates the same day).
-- select cron.schedule('credits-daily-a', '3 12 * * *', $$ select net.http_post(url := '<FUNCTIONS URL>/credits', headers := jsonb_build_object('content-type','application/json','x-cron-key',(select cron_key from public.hot_private where id=1)), body := '{"action":"daily"}'::jsonb) $$);

-- Members who bought before credits opened keep the choice of their own kie.ai key. Everyone after pays with credits.
-- own_key_until is set on the day credits open (null = everyone may still use their own key).
alter table public.credit_settings add column if not exists own_key_until timestamptz;
create or replace function public.credits_own_key_ok(p_user uuid)
returns boolean language sql security definer set search_path = public as $$
  select coalesce(
    (select own_key_until is null from credit_settings where id = 1), true)
    or exists (select 1 from member_allowlist a join auth.users u on lower(u.email) = lower(a.email)
               where u.id = p_user and a.added_at < (select own_key_until from credit_settings where id = 1))
$$;
revoke all on function public.credits_own_key_ok(uuid) from public, anon, authenticated;

-- The server (service role) runs all of these.
grant execute on function public.credits_hold(uuid, uuid, int, text), public.credits_settle(uuid, int, numeric), public.credits_release(uuid, text), public.credits_buy(uuid, text, text, text, int, int, int, int), public.credits_refund(text, text), public.credits_wallet(uuid), public.credits_user_by_email(text), public.credits_own_key_ok(uuid), public.credits_money(timestamptz, timestamptz), public.credits_adjust(text, int, text) to service_role;
-- This database doesn't grant new tables automatically: the server gets full use, members read (row rules still apply).
grant select, insert, update, delete on public.credit_settings, public.credit_wallets, public.credit_ledger, public.credit_reports to service_role;
grant usage, select on all sequences in schema public to service_role;
grant select on public.credit_settings, public.credit_wallets, public.credit_ledger, public.credit_reports to authenticated;
grant update on public.credit_settings to authenticated;

-- ---------- One price per character (Dec 18) ----------
-- Creating a character is one charge: the first picture, one free redo (Try again or Change it) and the character sheet.
-- After that, more redos cost the normal picture price. The pack belongs to one character and one engine (or a cheaper one).
alter table public.credit_settings add column if not exists char_prices jsonb not null default '{"budget":10,"gpt":25,"pro":45}'::jsonb;
alter table public.credit_settings add column if not exists char_redos int not null default 1;
alter table public.make_jobs add column if not exists credit_part text;   -- pack | redo | sheet (included) ; null = normal price
alter table public.make_jobs add column if not exists credit_flat int;    -- a fixed price (the character pack), charged instead of the real cost

create table if not exists public.credit_character_packs (
  user_id uuid not null references auth.users(id) on delete cascade,
  character_id uuid not null,
  engine text not null,
  redos_left int not null default 1,
  sheet_left int not null default 1,
  paid_job uuid,
  price int not null,
  created_at timestamptz not null default now(),
  primary key (user_id, character_id)
);
alter table public.credit_character_packs enable row level security;
drop policy if exists "own packs" on public.credit_character_packs;
create policy "own packs" on public.credit_character_packs for select using (auth.uid() = user_id);
grant select on public.credit_character_packs to authenticated;
grant select, insert, update, delete on public.credit_character_packs to service_role;

-- What this job is, for a character-making job: 'pack' (first one, charge the pack), 'redo' or 'sheet' (included, free), or 'normal'.
-- Uses up the included part right here, so two taps at once can't both be free.
create or replace function public.credits_pack_use(p_user uuid, p_char uuid, p_part text, p_engine text, p_job uuid, p_price int, p_redos int)
returns text language plpgsql security definer set search_path = public as $$
declare p record; rk int; prk int; n int;
begin
  rk := case p_engine when 'pro' then 3 when 'gpt' then 2 else 1 end;
  select * into p from credit_character_packs where user_id = p_user and character_id = p_char for update;
  if p is null then
    insert into credit_character_packs (user_id, character_id, engine, redos_left, sheet_left, paid_job, price)
      values (p_user, p_char, coalesce(p_engine,'budget'), greatest(0, p_redos), case when p_part = 'sheet' then 0 else 1 end, p_job, p_price)
      on conflict do nothing;
    get diagnostics n = row_count;
    return case when n = 1 then 'pack' else 'normal' end;
  end if;
  prk := case p.engine when 'pro' then 3 when 'gpt' then 2 else 1 end;
  if rk > prk then return 'normal'; end if;
  if p_part = 'sheet' then
    update credit_character_packs set sheet_left = sheet_left - 1 where user_id = p_user and character_id = p_char and sheet_left > 0;
    get diagnostics n = row_count; return case when n = 1 then 'sheet' else 'normal' end;
  end if;
  update credit_character_packs set redos_left = redos_left - 1 where user_id = p_user and character_id = p_char and redos_left > 0;
  get diagnostics n = row_count; return case when n = 1 then 'redo' else 'normal' end;
end $$;

-- It didn't work: give the included part back (or, for the paid first one, drop the pack so the next tap starts fresh).
create or replace function public.credits_pack_back(p_user uuid, p_char uuid, p_part text, p_job uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_part = 'pack' then delete from credit_character_packs where user_id = p_user and character_id = p_char and paid_job = p_job;
  elsif p_part = 'redo' then update credit_character_packs set redos_left = redos_left + 1 where user_id = p_user and character_id = p_char;
  elsif p_part = 'sheet' then update credit_character_packs set sheet_left = sheet_left + 1 where user_id = p_user and character_id = p_char;
  end if;
end $$;
revoke all on function public.credits_pack_use(uuid, uuid, text, text, uuid, int, int), public.credits_pack_back(uuid, uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.credits_pack_use(uuid, uuid, text, text, uuid, int, int), public.credits_pack_back(uuid, uuid, text, uuid) to service_role;


-- Dec 18: video at 2x after the Veo test (Kie Veo 15c a clip, members 30 credits).
update public.credit_settings set video_markup = 2.0 where id = 1;

-- Dec 18: Tap & Go on Veo runs in three steps on one job (start photo, 8-sec clip, extend to 16 sec).
alter table public.make_jobs add column if not exists stage text;
alter table public.make_jobs add column if not exists stage_data jsonb;
alter table public.make_jobs add column if not exists stage_credits numeric not null default 0;

-- Dec 18: Tap & Go back on Seedance (Veo looked softer); it has its own markup (1.5x = 93 credits at first; raised to 2x = 123 credits on Dec 19).
alter table public.credit_settings add column if not exists ready_markup numeric not null default 1.5;
