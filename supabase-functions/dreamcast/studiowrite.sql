-- Write it here: one row each time the studio writes a series or a storyboard for a member (for daily/monthly limits and cost tracking).
create table if not exists public.studio_ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('series','board')),
  tokens_in int,
  tokens_out int,
  created_at timestamptz not null default now()
);
create index if not exists studio_ai_usage_user_time on public.studio_ai_usage (user_id, created_at desc);
alter table public.studio_ai_usage enable row level security;
create policy "studio ai usage: read own" on public.studio_ai_usage for select to authenticated using (user_id = (select auth.uid()));
