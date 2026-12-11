-- Free taste (Dec 2026): a new member's first 3 pictures run on the studio's own kie.ai key.
-- Run once in the Supabase SQL editor. Then add the HOST_KIE_KEY secret to the studio-make function.
alter table public.make_jobs add column if not exists trial boolean not null default false;
create index if not exists make_jobs_trial on public.make_jobs (user_id) where trial;
