-- Server-only secrets for edge functions (used while Edge Function secrets can't be edited).
-- RLS on with no policies: only the service role can read it.
create table if not exists public.app_secrets (name text primary key, value text not null, updated_at timestamptz not null default now());
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;
-- The value is inserted separately, never committed here.
