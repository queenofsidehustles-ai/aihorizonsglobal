-- Dream Cast Studio v2, phase 1: pictures made right in the Studio.
-- Each "Make" tap is one job. The studio-make function writes jobs (members only read their own).
-- The member's kie.ai key is never stored here: it stays on her device and is sent with each request.
create table if not exists public.make_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null check (mode in ('try_on','change','sheet','scene')),
  character_id uuid references public.characters(id) on delete cascade,
  shoot_id uuid,
  title text,
  scene text,
  category text,
  changes text,
  source_path text,
  task_id text,
  status text not null default 'working' check (status in ('working','done','failed')),
  result_path text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists make_jobs_user on public.make_jobs (user_id, created_at desc);
alter table public.make_jobs enable row level security;
create policy "make_jobs: read own" on public.make_jobs for select to authenticated
  using (user_id = (select auth.uid()) and public.is_member());
-- No insert/update/delete policies: only the studio-make function (service role) writes jobs.

-- Face lock: the approved close-up of each character, sent with every picture alongside the sheet.
alter table public.characters add column if not exists face_path text;

-- Make it move: picture → short clip, saved with the picture in My creations.
alter table public.make_jobs drop constraint if exists make_jobs_mode_check;
alter table public.make_jobs add constraint make_jobs_mode_check check (mode in ('try_on','change','sheet','scene','move'));
alter table public.shoot_list add column if not exists video_path text;

-- Make it move: picture → short clip, saved with the picture in My creations.
alter table public.make_jobs drop constraint if exists make_jobs_mode_check;
alter table public.make_jobs add constraint make_jobs_mode_check check (mode in ('try_on','change','sheet','scene','move'));
alter table public.shoot_list add column if not exists video_path text;

-- What each picture or clip cost on the member's kie.ai account (shown in My creations).
alter table public.make_jobs add column if not exists credits integer;
