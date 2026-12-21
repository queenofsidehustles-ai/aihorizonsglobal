-- Dec 20, 2026: the Studio can send a Closet / Tap & Go look to ChatGPT (kind 'look').
-- The plugin's save_look puts the finished picture's job id in payload.result_job, and the Studio picks it up by itself.
-- Safe to run more than once. Run on the TEST database first, then LIVE when Monica says "deploy it".
alter table public.studio_requests drop constraint if exists studio_requests_kind_check;
alter table public.studio_requests add constraint studio_requests_kind_check
  check (kind = any (array['product','video_plan','outfit','duo','move','look']));
