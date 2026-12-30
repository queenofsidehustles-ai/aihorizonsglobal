-- Dream Cast Studio partner program: partners, clicks, commissions, payouts.
-- Two levels only: a partner, and the sellers that partner recruits.
-- Splits are on what's left after Stripe's fee:
--   no partner              -> owner 100%
--   partner, no recruiter   -> partner 50%, owner 50%
--   partner with recruiter  -> partner 50%, recruiter 25%, owner 25%

create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null,
  code text not null unique check (code ~ '^[a-z0-9][a-z0-9_-]{1,29}$'),
  recruiter_id uuid references public.partners(id),
  status text not null default 'pending' check (status in ('pending','approved','paused','declined')),
  country text,
  social text,
  stripe_account text,
  payouts_enabled boolean not null default false,
  terms_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  approved_at timestamptz
);
create index if not exists partners_recruiter_idx on public.partners(recruiter_id);

create table if not exists public.partner_clicks (
  id bigint generated always as identity primary key,
  partner_id uuid not null references public.partners(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists partner_clicks_partner_idx on public.partner_clicks(partner_id, created_at);

create table if not exists public.partner_payouts (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.partners(id),
  amount_cents integer not null,
  stripe_transfer_id text,
  status text not null default 'sent' check (status in ('sent','failed')),
  error text,
  created_at timestamptz not null default now()
);

create table if not exists public.commissions (
  id uuid primary key default gen_random_uuid(),
  purchase_session text not null references public.purchases(stripe_session_id),
  partner_id uuid references public.partners(id),          -- null = owner (Monica)
  -- 'advance' = part of a sale's share paid early by hand (Zelle); the sale's own line holds the rest.
  role text not null check (role in ('seller','recruiter','owner','clawback','advance')),
  amount_cents integer not null,
  status text not null default 'pending' check (status in ('held','pending','paid','void')),
  payout_id uuid references public.partner_payouts(id),
  created_at timestamptz not null default now(),
  unique nulls not distinct (purchase_session, role, partner_id)
);
create index if not exists commissions_partner_idx on public.commissions(partner_id, status);

alter table public.purchases add column if not exists net_cents integer;
alter table public.purchases add column if not exists partner_id uuid references public.partners(id);

-- Locked down: only the partners edge function (service role) reads and writes these.
alter table public.partners enable row level security;
alter table public.partner_clicks enable row level security;
alter table public.partner_payouts enable row level security;
alter table public.commissions enable row level security;

-- Called by the Stripe webhook once per new sale. Safe to call twice.
create or replace function public.record_commissions(p_session text, p_net integer)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  pur record; p record; r record;
  seller int := 0; rec int := 0; st text;
begin
  select * into pur from purchases where stripe_session_id = p_session;
  if not found then return jsonb_build_object('error','no purchase'); end if;
  if exists (select 1 from commissions where purchase_session = p_session) then
    return jsonb_build_object('ok',true,'note','already recorded');
  end if;
  update purchases set net_cents = p_net where stripe_session_id = p_session;
  if coalesce(p_net,0) <= 0 then return jsonb_build_object('ok',true,'note','free sale'); end if;

  if pur.referrer is not null then
    select * into p from partners where code = lower(pur.referrer);
  end if;

  if p.id is not null and lower(p.email) <> lower(pur.email) then
    st := case when p.status = 'approved' then 'pending' else 'held' end;
    seller := floor(p_net * 0.5);
    insert into commissions(purchase_session, partner_id, role, amount_cents, status)
      values (p_session, p.id, 'seller', seller, st);
    if p.recruiter_id is not null then
      select * into r from partners where id = p.recruiter_id;
      rec := floor(p_net * 0.25);
      insert into commissions(purchase_session, partner_id, role, amount_cents, status)
        values (p_session, r.id, 'recruiter', rec,
                case when r.status = 'approved' then 'pending' else 'held' end);
    end if;
    update purchases set partner_id = p.id where stripe_session_id = p_session;
  end if;

  insert into commissions(purchase_session, partner_id, role, amount_cents, status)
    values (p_session, null, 'owner', p_net - seller - rec, 'paid');
  return jsonb_build_object('ok',true,'partner',p.code,'seller',seller,'recruiter',rec,'owner',p_net-seller-rec);
end $$;

-- Called by the Stripe webhook on a full refund or dispute.
-- Unpaid partner shares are voided. Shares already paid come back as a negative line
-- that is taken out of that partner's next payout.
create or replace function public.reverse_commissions(p_session text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into commissions(purchase_session, partner_id, role, amount_cents, status)
    select p_session, partner_id, 'clawback', -sum(amount_cents), 'pending'
    from commissions where purchase_session = p_session and status = 'paid' and partner_id is not null
    group by partner_id
    having sum(amount_cents) > 0
  on conflict (purchase_session, role, partner_id) do nothing;
  update commissions set status = 'void'
    where purchase_session = p_session and status in ('held','pending') and role <> 'clawback';
  update commissions set status = 'void' where purchase_session = p_session and role = 'owner';
end $$;

revoke all on function public.record_commissions(text, integer) from public, anon, authenticated;
revoke all on function public.reverse_commissions(text) from public, anon, authenticated;

-- Dec 13, 2026: partners must sign the current terms in the portal before their dashboard opens.
alter table public.partners add column if not exists terms_version text;
alter table public.partners add column if not exists terms_signed_name text;
create table if not exists public.partner_terms_log (
  id bigint generated always as identity primary key,
  partner_id uuid not null references public.partners(id) on delete cascade,
  email text not null,
  version text not null,
  signed_name text not null,
  ip text,
  user_agent text,
  accepted_at timestamptz not null default now()
);
alter table public.partner_terms_log enable row level security;

-- Payouts: each sale's share is ready 7 days after the sale. This runs every hour and pays whatever is ready.
create or replace function public.partners_payday() returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform net.http_post(
    url := 'https://npomhoaxigydsxgqziwd.supabase.co/functions/v1/partners',
    headers := jsonb_build_object('content-type','application/json','x-cron-key',(select cron_key from public.hot_private where id=1)),
    body := jsonb_build_object('action','payday'),
    timeout_milliseconds := 120000);
end $$;
revoke all on function public.partners_payday() from public, anon, authenticated;
select cron.schedule('partners-payday', '23 * * * *', $$select public.partners_payday()$$);

-- Dec 30: allow 'advance' lines (partial payments recorded by hand).
alter table public.commissions drop constraint if exists commissions_role_check;
alter table public.commissions add constraint commissions_role_check
  check (role in ('seller','recruiter','owner','clawback','advance'));
