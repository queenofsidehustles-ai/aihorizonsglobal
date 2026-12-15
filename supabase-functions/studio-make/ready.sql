-- Ready-made videos: two more kinds of job. 'outfit' = the character head to toe in one outfit, 'ready' = the finished 15-second video.
alter table public.make_jobs drop constraint if exists make_jobs_mode_check;
alter table public.make_jobs add constraint make_jobs_mode_check check (mode in ('try_on','change','sheet','scene','move','outfit','ready'));
