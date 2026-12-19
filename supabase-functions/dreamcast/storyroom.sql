-- Story Room in SOS HQ. Run once in the Supabase SQL editor, BEFORE deploying dreamcast v1.4.0.
-- A member's mini series (her tapped choices, then the written plan) and each episode's storyboard scenes.

create table if not exists public.story_series (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  status text not null default 'brief' check (status in ('brief','written')),
  choices jsonb not null default '{}'::jsonb,
  idea text,
  title text,
  logline text,
  story text,
  cast_list jsonb not null default '[]'::jsonb,
  episodes jsonb not null default '[]'::jsonb,
  film_tool text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists story_series_user on public.story_series (user_id, updated_at desc);

create table if not exists public.story_scenes (
  id uuid primary key default gen_random_uuid(),
  series_id uuid not null references public.story_series(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  episode int not null check (episode between 1 and 60),
  n int not null check (n between 1 and 30),
  place text,
  who text,
  line text,
  action text,
  picture_prompt text,
  film_prompt text,
  picture_path text,
  filmed boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (series_id, episode, n)
);
create index if not exists story_scenes_user on public.story_scenes (user_id);

alter table public.story_series enable row level security;
alter table public.story_scenes enable row level security;

create policy "story_series: read own" on public.story_series for select to authenticated
  using (user_id = (select auth.uid()) and public.is_member());
create policy "story_series: add own" on public.story_series for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member());
create policy "story_series: edit own" on public.story_series for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "story_series: remove own" on public.story_series for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "story_scenes: read own" on public.story_scenes for select to authenticated
  using (user_id = (select auth.uid()) and public.is_member());
create policy "story_scenes: edit own" on public.story_scenes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "story_scenes: remove own" on public.story_scenes for delete to authenticated
  using (user_id = (select auth.uid()));
-- Scenes are written by Dream Cast (the server), so members get no insert policy.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('scene-pictures', 'scene-pictures', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "scene pictures: read own" on storage.objects for select to authenticated
  using (bucket_id = 'scene-pictures' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "scene pictures: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'scene-pictures' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Dec 2026: members can add a scene of their own to a storyboard (only in a series they own).
drop policy if exists "story_scenes: add own" on public.story_scenes;
create policy "story_scenes: add own" on public.story_scenes for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_member() and exists (select 1 from public.story_series s where s.id = series_id and s.user_id = (select auth.uid())));
