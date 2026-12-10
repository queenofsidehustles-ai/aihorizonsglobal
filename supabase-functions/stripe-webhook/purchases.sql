-- Dream Cast Studio Stripe account: track which account/side each sale is for,
-- who referred it (for affiliates), and refunds/disputes. Safe to run more than once.
alter table public.purchases add column if not exists payment_intent text;
alter table public.purchases add column if not exists account text;
alter table public.purchases add column if not exists track text;
alter table public.purchases add column if not exists referrer text;
alter table public.purchases add column if not exists promo_code text;
alter table public.purchases add column if not exists revoked_at timestamptz;
alter table public.purchases add column if not exists revoked_reason text;
create index if not exists purchases_payment_intent_idx on public.purchases (payment_intent);
create index if not exists purchases_email_idx on public.purchases (email);
