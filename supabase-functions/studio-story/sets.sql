-- Sets (Dec 2026): each place in a series gets a Set Card and a wide-shot picture, so every scene there shows the same room.
-- Also: Fix my clip keeps the fixes a member picked on the scene card.
-- Run once in the Supabase SQL editor BEFORE deploying this studio-story version.

create table if not exists public.story_sets (
  id uuid primary key default gen_random_uuid(),
  series_id uuid not null references public.story_series(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  place text not null,
  place_key text not null,          -- the place as the scenes write it, lowercased and without (notes), so scenes find their set
  card jsonb not null default '{}'::jsonb,   -- {layout, landmarks[], materials, lighting, props[]}
  card_text text,                   -- the Set Card words that go on every scene picture made in this place
  picture_path text,                -- the wide shot (scene-pictures bucket)
  night_path text,                  -- same room at night
  reverse_path text,                -- the other side of the same room
  updated_at timestamptz not null default now(),
  unique (series_id, place_key)
);
create index if not exists story_sets_user on public.story_sets (user_id);
alter table public.story_sets enable row level security;

drop policy if exists "story_sets: read own" on public.story_sets;
drop policy if exists "story_sets: edit own" on public.story_sets;
drop policy if exists "story_sets: remove own" on public.story_sets;
create policy "story_sets: read own" on public.story_sets for select to authenticated
  using (user_id = (select auth.uid()) and public.is_member());
create policy "story_sets: edit own" on public.story_sets for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "story_sets: remove own" on public.story_sets for delete to authenticated
  using (user_id = (select auth.uid()));
-- Sets are made by the studio-story function (the server), so members get no insert policy.

-- Fix my clip: what the member said went wrong ('face','extra','hands','words','fast','camera'). Used every time this scene is filmed again.
alter table public.story_scenes add column if not exists film_fix text[];
