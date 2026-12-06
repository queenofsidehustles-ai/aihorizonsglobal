-- Ready to film: reel and product-video plans Dream Cast saves so Director Mode can read them from Dream Cast Studio.
create table if not exists public.video_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('reel','product')),
  ref text not null,
  title text not null,
  character_id uuid,
  start_path text,
  packet text not null,
  filmed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, ref)
);
create index if not exists video_plans_user on public.video_plans (user_id, updated_at desc);
alter table public.video_plans enable row level security;
create policy "video_plans: read own" on public.video_plans for select to authenticated
  using (user_id = (select auth.uid()) and public.is_member());
create policy "video_plans: edit own" on public.video_plans for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "video_plans: remove own" on public.video_plans for delete to authenticated
  using (user_id = (select auth.uid()));
-- Plans are written by Dream Cast (the server), so members get no insert policy.

-- Finished videos: the member adds the finished reel to its Ready to film card (stored in my-videos/<uid>/reels/).
alter table public.video_plans add column if not exists video_path text;
