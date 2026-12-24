-- Dramatina the agent (agent.ts): one plan per request. The price is held in credit_ledger under the run's id.
-- A run covers up to 3 look pictures and 2 videos (the video and one free redo). Members only ever read their own.
create table if not exists public.dramatina_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  command text not null,
  plan jsonb not null default '{}'::jsonb,
  status text not null default 'planned', -- planned | paid | done | failed | series | ask
  price integer,
  product_id uuid,
  look_jobs uuid[] not null default '{}',
  video_jobs uuid[] not null default '{}',
  looks integer not null default 0,
  videos integer not null default 0,
  checks jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists dramatina_runs_user on public.dramatina_runs (user_id, created_at desc);
alter table public.dramatina_runs enable row level security;
drop policy if exists "own runs" on public.dramatina_runs;
create policy "own runs" on public.dramatina_runs for select using (auth.uid() = user_id);

alter table public.credit_settings add column if not exists agent_price integer not null default 199;

-- Take one slot of a paid run for a job, or say no. Atomic, so two taps can't make two free videos.
create or replace function public.dramatina_take(p_run uuid, p_user uuid, p_kind text, p_job uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare ok uuid;
begin
  if p_kind = 'video' then
    update dramatina_runs set videos = videos + 1, video_jobs = array_append(video_jobs, p_job), updated_at = now()
      where id = p_run and user_id = p_user and status = 'paid' and videos < 2 returning id into ok;
  else
    update dramatina_runs set looks = looks + 1, look_jobs = array_append(look_jobs, p_job), updated_at = now()
      where id = p_run and user_id = p_user and status = 'paid' and looks < 3 returning id into ok;
  end if;
  return ok is not null;
end $$;

-- The job never started: its slot comes back.
create or replace function public.dramatina_untake(p_run uuid, p_job uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update dramatina_runs set
    videos = case when p_job = any(video_jobs) then videos - 1 else videos end,
    looks = case when p_job = any(look_jobs) then looks - 1 else looks end,
    video_jobs = array_remove(video_jobs, p_job), look_jobs = array_remove(look_jobs, p_job), updated_at = now()
  where id = p_run;
end $$;
revoke all on function public.dramatina_take(uuid, uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.dramatina_untake(uuid, uuid) from public, anon, authenticated;

-- Dec 19, 2026: Dramatina's thinking is counted with the rest of the studio's Claude use.
alter table public.studio_ai_usage drop constraint if exists studio_ai_usage_kind_check;
alter table public.studio_ai_usage add constraint studio_ai_usage_kind_check check (kind = any (array['series','board','agent_plan','agent_check','pv_check']));
