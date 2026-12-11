-- Viral Drops: each week, the TikTok videos that did far better than their creator usually does,
-- with a plain-words breakdown (hook, scene by scene, why it worked) written by Gemini.
-- Filled by the viral-refresh function. Members read; only the function (service role) writes.

create table if not exists public.viral_niches (
  slug text primary key,
  label text not null,
  queries text[] not null default '{}',
  make_target text not null default 'story' check (make_target in ('story','drops','products')),
  sort integer not null default 0,
  active boolean not null default true
);

create table if not exists public.viral_videos (
  id bigserial primary key,
  niche text not null references public.viral_niches(slug) on delete cascade,
  rank integer,
  tiktok_id text not null,
  url text,
  caption text,
  author text,
  author_fans bigint,
  views bigint,
  likes bigint,
  comments bigint,
  shares bigint,
  saves bigint,
  outlier numeric,
  duration integer,
  posted_at timestamptz,
  music text,
  cover_path text,
  status text not null default 'picked' check (status in ('picked','ready','done','failed')),
  breakdown jsonb,
  refreshed_at timestamptz not null default now(),
  unique (niche, tiktok_id)
);
create index if not exists viral_videos_niche on public.viral_videos (niche, rank);

-- Server-only: where each picked video's file is waiting for Gemini, and how many tries it took.
create table if not exists public.viral_media (
  video_id bigint primary key references public.viral_videos(id) on delete cascade,
  media_url text,
  attempts integer not null default 0,
  error text
);

create table if not exists public.viral_runs (
  id bigserial primary key,
  run_id text not null,
  niche text,
  kind text not null check (kind in ('scan','download')),
  status text,
  rows integer,
  cost text,
  error text,
  triggered_by text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

alter table public.viral_niches enable row level security;
alter table public.viral_videos enable row level security;
alter table public.viral_media enable row level security;
alter table public.viral_runs enable row level security;
revoke all on public.viral_media from anon, authenticated;
create policy "members read viral niches" on public.viral_niches for select using (public.is_member());
create policy "members read viral videos" on public.viral_videos for select using (public.is_member());
create policy "admin reads viral runs" on public.viral_runs for select using (public.is_admin());

-- Cover pictures are copied here when the list is made (TikTok's own picture links expire after a few days).
insert into storage.buckets (id, name, public) values ('viral-covers', 'viral-covers', true)
  on conflict (id) do nothing;

-- The 8 niches Monica chose (Dec 11 2026). Search words can be changed here any time.
insert into public.viral_niches (slug, label, queries, make_target, sort) values
  ('ai-drama',     '🎬 AI mini dramas',            array['AI mini drama','AI short film','AI drama series'], 'story', 1),
  ('ai-influencer','🤳 AI influencers & avatars',   array['AI influencer','AI avatar video'], 'drops', 2),
  ('shop',         '🛍 TikTok Shop products',       array['tiktok shop finds','tiktokmademebuyit'], 'products', 3),
  ('grwm',         '💄 Get ready with me & beauty', array['get ready with me','makeup tutorial'], 'drops', 4),
  ('luxury',       '✨ Luxury lifestyle',           array['luxury lifestyle','soft life'], 'drops', 5),
  ('faceless',     '🎙 Faceless storytelling',      array['faceless storytelling','storytime reddit'], 'story', 6),
  ('naija-ghana',  '🌍 Nollywood & Ghana drama',    array['Nollywood drama','Ghana skit','Ghanaian movie'], 'story', 7),
  ('faith',        '🙏 Faith & motivation',         array['christian motivation','faith motivation'], 'drops', 8)
on conflict (slug) do nothing;

-- Same pattern as Hot Products: the schedule calls the function with the cron key.
create or replace function public.viral_call(act text) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform net.http_post(
    url := 'https://npomhoaxigydsxgqziwd.supabase.co/functions/v1/viral-refresh',
    headers := jsonb_build_object('content-type','application/json','x-cron-key',(select cron_key from public.hot_private where id=1)),
    body := jsonb_build_object('action', act),
    timeout_milliseconds := 120000);
end $$;
revoke all on function public.viral_call(text) from public, anon, authenticated;

-- Sunday night (10:41 pm Eastern): start the weekly search.
-- Then every 2 minutes until early Monday morning: save results, fetch the winners' videos, write breakdowns (2 at a time).
select cron.schedule('viral-start', '41 3 * * 1', $$select public.viral_call('start')$$);
select cron.schedule('viral-tick', '*/2 4-8 * * 1', $$select public.viral_call('tick')$$);
