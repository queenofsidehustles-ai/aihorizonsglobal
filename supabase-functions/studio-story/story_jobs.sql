-- Story Room recovery: remember every paid job (film, scene picture, set, expression pack) so a closed page never loses one
-- and one scene can never be paid for twice at the same time. Adds only: nothing existing is changed or removed.
-- Run BEFORE deploying studio-story, studio-make and whole-video.
create table if not exists public.story_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  series_id uuid references public.story_series(id) on delete cascade,
  character_id uuid references public.characters(id) on delete cascade,
  kind text not null check (kind in ('film','picture','set','pack')),
  slot text not null,            -- what it is for, e.g. <series>:e1:s2
  episode integer, scene integer,
  engine text,
  task_id text,                  -- kie.ai's number for the job
  -- starting: spot saved, kie.ai not answered yet · unsure: the connection dropped, it may or may not have started
  -- working: kie.ai is making it · made: finished at kie.ai, not saved here yet · done · failed
  status text not null default 'starting' check (status in ('starting','unsure','working','made','done','failed')),
  saved_path text,               -- the file is in our storage, so a retry only has to finish the card
  credits numeric,
  error text,
  claimed_at timestamptz,        -- one save at a time
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Only one unfinished job per scene, even from two tabs.
create unique index if not exists story_jobs_one_open on public.story_jobs (user_id, kind, slot) where status in ('starting','unsure','working','made');
create index if not exists story_jobs_series on public.story_jobs (series_id, episode);
create index if not exists story_jobs_character on public.story_jobs (character_id);
create index if not exists story_jobs_task on public.story_jobs (user_id, task_id);
alter table public.story_jobs enable row level security;
drop policy if exists "story_jobs: read own" on public.story_jobs;
create policy "story_jobs: read own" on public.story_jobs for select to authenticated
  using (user_id = (select auth.uid()) and public.is_member());
revoke all on public.story_jobs from anon, authenticated;
grant select on public.story_jobs to authenticated;
grant all on public.story_jobs to service_role;

-- Pictures and clips made outside the Story Room: "made, not saved yet", and one save at a time.
alter table public.make_jobs add column if not exists made_at timestamptz;
alter table public.make_jobs add column if not exists claimed_at timestamptz;
-- Whole videos: one step at a time, so two ticks can't start the same scene twice.
alter table public.viral_wholes add column if not exists step_at timestamptz;
